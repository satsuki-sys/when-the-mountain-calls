// The mountain itself: generation, turns, encounters, gear gating,
// the changed return pass, and how a run ends. No drawing, no browser:
// the renderer reads this state, the keyboard pokes it, and a headless
// test can play a whole run through the same functions a player uses.

import { CARRY_LIMIT, FOES, GEAR, GEAR_ORDER, MAP, PLAYER, QUESTS, REGION_ENDS, REGION_MIDDLE, WEATHER } from './config.js';
import { createRandom } from './random.js';

export const TILE = {
  rock: '#', pine: 'T', scree: '^', water: '~', bridge: '=', ice: '%',
  dark: ':', grass: ',', path: '.', snow: '*', camp: 'c', cairn: 'o',
  exit: '>', shrine: '+', avalanche: 'A', tracks: 'v',
};
const SOLID = new Set([TILE.rock, TILE.pine, TILE.avalanche]);

export function regionOf(x, y) {
  const col = Math.min(2, Math.floor(x / MAP.regionW));
  const rowFromBottom = 2 - Math.min(2, Math.floor(y / MAP.regionH));
  return rowFromBottom * 3 + col + 1; // 1 bottom-left .. 9 top-right
}
export function regionOrigin(region) {
  const col = (region - 1) % 3;
  const rowFromBottom = Math.floor((region - 1) / 3);
  return { x: col * MAP.regionW, y: (2 - rowFromBottom) * MAP.regionH };
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const quest = QUESTS[rng.int(0, QUESTS.length - 1)];
  const middle = rng.shuffled(REGION_MIDDLE);
  const regionNames = [REGION_ENDS.first, ...middle, REGION_ENDS.last];

  // --- terrain -------------------------------------------------------
  const grid = [];
  for (let y = 0; y < MAP.height; y += 1) {
    const row = [];
    for (let x = 0; x < MAP.width; x += 1) {
      const edge = x === 0 || y === 0 || x === MAP.width - 1 || y === MAP.height - 1;
      const divider = x % MAP.regionW === 0 || y % MAP.regionH === 0;
      row.push(edge || divider ? TILE.rock : (rng.chance(0.16) ? TILE.grass : TILE.path));
    }
    grid.push(row);
  }
  // Two gates in every divider segment: one can avalanche shut on the
  // way back and the pass is still crossable, by the longer road.
  const gates = [];
  function openGate(x, y) { grid[y][x] = TILE.path; gates.push({ x, y }); }
  for (let seg = 0; seg < 3; seg += 1) {
    for (const gx of [MAP.regionW, MAP.regionW * 2]) {
      const base = seg * MAP.regionH;
      openGate(gx, base + rng.int(2, 3));
      openGate(gx, base + rng.int(5, 6));
    }
    for (const gy of [MAP.regionH, MAP.regionH * 2]) {
      const base = seg * MAP.regionW;
      openGate(base + rng.int(3, 6), gy);
      openGate(base + rng.int(9, 12), gy);
    }
  }
  // Region flavour: each middle region leans on one kind of ground,
  // and that ground is exactly what one piece of gear answers.
  const flavourByName = { 'Pine Stair': TILE.pine, 'Scree Shelf': TILE.scree, 'Meltwater Ford': TILE.water,
    'Lantern Dark': TILE.dark, 'Goat Ledge': TILE.scree, 'Old Cairn Field': TILE.cairn, 'Glacier Tongue': TILE.ice };
  const flavour = regionNames.map((name) => flavourByName[name] || null);
  for (let region = 2; region <= 8; region += 1) {
    const o = regionOrigin(region);
    const tile = flavour[region - 1];
    for (let i = 0; i < 26; i += 1) {
      const x = o.x + rng.int(1, MAP.regionW - 2);
      const y = o.y + rng.int(1, MAP.regionH - 2);
      if (grid[y][x] === TILE.path || grid[y][x] === TILE.grass) grid[y][x] = tile;
    }
    if (tile === TILE.water) { // a ford band with one plank bridge
      const bx = o.x + rng.int(4, 11);
      for (let y = o.y + 1; y < o.y + MAP.regionH - 1; y += 1) grid[y][bx] = TILE.water;
      grid[o.y + 4][bx] = TILE.bridge;
    }
    if (tile === TILE.scree) { // a scree band: cross it geared, or bleed
      const bx = o.x + rng.int(5, 10);
      for (let y = o.y + 1; y < o.y + MAP.regionH - 1; y += 1) {
        if (y !== o.y + 1 && y !== o.y + MAP.regionH - 2) grid[y][bx] = TILE.scree;
      }
    }
  }
  for (let i = 0; i < 40; i += 1) { // scattered pines and boulders
    const x = rng.int(1, MAP.width - 2); const y = rng.int(1, MAP.height - 2);
    if (grid[y][x] === TILE.path && regionOf(x, y) !== 1 && rng.chance(0.7)) grid[y][x] = TILE.pine;
  }
  const start = { x: 2, y: MAP.height - 3 };
  const shrine = { x: MAP.width - 4, y: 3 };
  grid[start.y][start.x - 1] = TILE.exit;
  grid[shrine.y][shrine.x] = TILE.shrine;
  grid[MAP.height - 4][6] = TILE.camp;
  grid[13][24] = TILE.camp;
  for (const [x, y] of [[start.x, start.y], [shrine.x - 1, shrine.y], [shrine.x, shrine.y + 1]]) grid[y][x] = TILE.path;

  // --- gear, foes, rations ------------------------------------------
  const gearOnGround = GEAR_ORDER.map((id, i) => {
    const o = regionOrigin(2 + i); // one tool per region, R2..R7
    let x = o.x + 3 + rng.int(0, 9); let y = o.y + 2 + rng.int(0, 4);
    if (SOLID.has(grid[y][x])) { x = o.x + 8; y = o.y + 4; grid[y][x] = TILE.path; }
    return { id, x, y, taken: false };
  });
  const foeKinds = ['wolf', 'goat', 'bandit', 'wraith', 'wolf', 'bandit', 'wraith', 'wolf', 'goat', 'bandit'];
  const foes = foeKinds.map((kind, i) => {
    const o = regionOrigin(2 + (i % 7));
    let x = o.x + rng.int(3, 13); let y = o.y + rng.int(2, 6);
    if (SOLID.has(grid[y][x])) { x = o.x + 8; y = o.y + 4; grid[y][x] = TILE.path; }
    return { kind, x, y, hp: FOES[kind].hp, alive: true, fled: false, busy: 0, home: regionOf(x, y) };
  });
  const rations = [3, 5, 7].map((region) => {
    const o = regionOrigin(region);
    return { x: o.x + rng.int(3, 12), y: o.y + rng.int(2, 6), taken: false };
  });

  const state = {
    seed: String(seed), quest, regionNames, grid, gates, start, shrine,
    player: { x: start.x, y: start.y, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, rations: PLAYER.startRations },
    pack: [], // [{id, charges}] at most CARRY_LIMIT: choosing is the game
    gearOnGround, foes, rations,
    turn: 0, weather: 0, phase: 'climb', // climb -> return -> won | dead
    encounter: null, // {foe, choke:boolean} while a choice is open
    log: [`Quest: ${quest.title}. ${quest.clue}`],
    stats: { fights: 0, gearUsed: 0, baits: 0, chokes: 0, hurt: 0 },
    returnChanges: [],
  };

  const at = (x, y) => (x < 0 || y < 0 || x >= MAP.width || y >= MAP.height ? TILE.rock : grid[y][x]);
  const has = (id) => state.pack.find((g) => g.id === id && g.charges > 0);
  function say(line) { state.log.push(line); if (state.log.length > 6) state.log.shift(); }
  function hurt(n, why) {
    state.player.hp -= n; state.stats.hurt += n;
    say(`${why} -${n} HP (${Math.max(0, state.player.hp)}/${state.player.maxHp}).`);
    if (state.player.hp <= 0) { state.phase = 'dead'; say('The mountain keeps you. Run over.'); }
  }
  function spendGear(id) {
    const g = has(id); if (!g) return false;
    g.charges -= 1; state.stats.gearUsed += 1;
    if (g.charges <= 0) { state.pack = state.pack.filter((p) => p !== g); say(`${GEAR[id].name} is spent and left behind.`); }
    return true;
  }
  function advanceWeather() {
    const before = state.weather;
    state.weather = Math.min(WEATHER.length - 1, Math.floor(state.turn / 55) + (state.phase === 'return' ? 1 : 0));
    if (state.weather > before) say(`Weather turns: ${WEATHER[state.weather]}.`);
  }

  // The pass changes behind you. Called once, the moment the quest is
  // settled: avalanche, flood, snowfall, fresh tracks and new wolves.
  function changeThePass() {
    state.phase = 'return';
    const west = gates.filter((g) => g.x === MAP.regionW * 2 && g.y < MAP.regionH);
    if (west.length) { const g = west[0]; grid[g.y][g.x] = TILE.avalanche; }
    let flooded = 0;
    for (let y = 1; y < MAP.height - 1; y += 1) {
      for (let x = 1; x < MAP.width - 1; x += 1) {
        if (grid[y][x] === TILE.bridge) { grid[y][x] = TILE.water; flooded += 1; }
        else if ((grid[y][x] === TILE.grass || grid[y][x] === TILE.path) && rng.chance(0.13)) grid[y][x] = TILE.snow;
      }
    }
    for (let i = 0; i < 14; i += 1) { // wolf tracks across the low pass
      const x = rng.int(2, 30); const y = rng.int(10, MAP.height - 3);
      if (grid[y][x] === TILE.path || grid[y][x] === TILE.snow) grid[y][x] = TILE.tracks;
    }
    for (const region of [6, 4]) {
      const o = regionOrigin(region);
      foes.push({ kind: 'wolf', x: o.x + 8, y: o.y + 4, hp: FOES.wolf.hp, alive: true, fled: false, busy: 0, home: region });
      grid[o.y + 4][o.x + 8] = TILE.path;
    }
    state.returnChanges = [
      'AVALANCHE: the west gate out of R9 is buried (A). Take the south road.',
      `FLOOD: meltwater took the plank bridge${flooded ? '' : 's'} (= is gone, ~ is wide). Rope or bleed.`,
      'SNOWFALL: the low pass is white (*) and slow; fresh wolf tracks (v) cross it.',
      'NEW WOLVES hunt R6 and R4 on your way down.',
    ];
    say(quest.done);
    for (const line of state.returnChanges) say(line);
  }

  function settleQuest() {
    if (state.phase !== 'climb') return;
    // The right tool settles it cleanly; bare hands pay in blood.
    // Either way it settles: gear shapes the price, never soft-locks.
    if (has(quest.counter)) {
      spendGear(quest.counter);
      say(`${GEAR[quest.counter].name} answers ${quest.object}. Clean work, no blood.`);
    } else {
      hurt(4, `Bare hands on ${quest.object} (a ${GEAR[quest.counter].name} would have answered it).`);
      if (state.phase === 'dead') return;
    }
    changeThePass();
  }

  function foeAt(x, y) { return foes.find((f) => f.alive && f.x === x && f.y === y); }
  function openEncounter(foe) {
    state.encounter = { foe, choke: false };
    say(`A ${FOES[foe.kind].name} blocks the way! Choose: 1 strike, 2 gear, 3 choke, 4 bait.`);
  }

  // What each encounter choice costs, computed before the player picks
  // so the card can print the trade-off in plain numbers.
  function encounterOptions() {
    const enc = state.encounter; if (!enc) return [];
    const foe = enc.foe; const def = FOES[foe.kind];
    const counter = has(def.fears) || (foe.kind === 'wraith' && has('ward'));
    const counterId = counter ? counter.id : def.fears;
    const bite = enc.choke ? Math.ceil(def.bite / 2) : def.bite;
    return [
      { key: '1', name: 'STRIKE', cost: `deal ${PLAYER.strikeMin}-${PLAYER.strikeMax}, take ${bite} HP`,
        note: foe.hp <= PLAYER.strikeMin ? 'It falls before it bites.' : 'Fast, and paid in blood.' },
      { key: '2', name: counter ? `USE ${GEAR[counterId].name.toUpperCase()}` : `USE GEAR (need ${GEAR[def.fears].name})`,
        cost: counter ? `spend 1 ${GEAR[counterId].name} charge (${counter.charges} left), take 0 HP` : 'not in your pack',
        note: counter ? 'It flees. Gear saved your skin; the slot stays yours.' : 'The clean answer is a tool you left behind.' },
      { key: '3', name: 'HOLD THE CHOKEPOINT', cost: `step back, take ${Math.ceil(def.bite / 2)} HP, +1 turn of weather`,
        note: 'Its bite halves here; your next strike hits +2.' },
      { key: '4', name: 'BAIT & SLIP PAST', cost: state.player.rations > 0 ? `lose 1 ration (${state.player.rations} left), take 0 HP` : 'no rations left',
        note: 'You pass. It stays alive behind you, on the return road.' },
    ];
  }

  function resolveEncounter(choice) {
    const enc = state.encounter; if (!enc || state.phase === 'dead' || state.phase === 'won') return false;
    const foe = enc.foe; const def = FOES[foe.kind];
    state.turn += 1;
    if (choice === 1) {
      const dmg = rng.int(PLAYER.strikeMin, PLAYER.strikeMax) + (enc.choke ? 2 : 0);
      foe.hp -= dmg; state.stats.fights += 1;
      say(`You strike the ${def.name} for ${dmg} (its HP ${Math.max(0, foe.hp)}/${def.hp}).`);
      if (foe.hp <= 0) { foe.alive = false; state.encounter = null; say(`The ${def.name} is down. The way is open.`); }
      else hurt(enc.choke ? Math.ceil(def.bite / 2) : def.bite, `The ${def.name} bites back.`);
    } else if (choice === 2) {
      const counter = has(def.fears) || (foe.kind === 'wraith' && has('ward'));
      if (!counter) { say(`No ${GEAR[def.fears].name} in your pack. Pick another way.`); return false; }
      spendGear(counter.id); foe.alive = false; foe.fled = true; state.encounter = null;
      say(`${GEAR[counter.id].name}: ${def.bait}. The ${def.name} flees. 0 HP lost.`);
    } else if (choice === 3) {
      if (enc.choke) { say('Already holding the narrow ground. Strike, gear, or bait.'); return false; }
      enc.choke = true; state.stats.chokes += 1;
      // Step back toward the trailhead if that tile is free.
      const back = { x: state.player.x + (foe.x > state.player.x ? -1 : 1), y: state.player.y };
      if (!SOLID.has(at(back.x, back.y)) && !foeAt(back.x, back.y)) { state.player.x = back.x; }
      say(`You give ground to the narrow place. Its bite halves; your next strike +2. Weather ticks.`);
      hurt(Math.ceil(def.bite / 2), `It lunges as you fall back.`);
    } else if (choice === 4) {
      if (state.player.rations <= 0) { say('No ration to bait with. Pick another way.'); return false; }
      state.player.rations -= 1; state.stats.baits += 1; state.encounter = null; foe.busy = 5; // busy eating: no instant re-trigger
      say(`You toss a ration wide (${def.bait}). You slip past; it lives behind you.`);
      // Slip one tile past the foe if free, else stay put but unblocked.
      const past = { x: foe.x + Math.sign(foe.x - state.player.x), y: foe.y };
      if (!SOLID.has(at(past.x, past.y)) && !foeAt(past.x, past.y)) { state.player.x = past.x; state.player.y = past.y; }
    } else return false;
    advanceWeather();
    return true;
  }

  function groundHazard(x, y) {
    const tile = at(x, y);
    if (tile === TILE.scree) {
      if (has('rope') || has('pitons')) { if (rng.chance(0.34)) spendGear(has('pitons') ? 'pitons' : 'rope'); say('Scree holds under your gear.'); }
      else hurt(1, 'Scree slides under bare boots.');
    } else if (tile === TILE.water) {
      if (has('rope')) { if (rng.chance(0.34)) spendGear('rope'); say('Rope across the ford: dry and safe.'); }
      else hurt(2, 'Meltwater knocks you down.');
    } else if (tile === TILE.ice) {
      if (has('pitons')) say('Pitons bite the glacier ice.');
      else if (rng.chance(0.6)) hurt(1, 'Ice throws you hard.');
    } else if (tile === TILE.snow && state.phase === 'return' && rng.chance(0.25)) {
      say('Deep snow: this step cost you the turn, and the cold is patient.');
      state.turn += 1;
    }
  }

  function pickUp(x, y) {
    const g = gearOnGround.find((item) => !item.taken && item.x === x && item.y === y);
    if (g) {
      if (state.pack.length >= CARRY_LIMIT) {
        say(`Pack full (${CARRY_LIMIT}/${CARRY_LIMIT}): ${GEAR[g.id].name} (${GEAR[g.id].use}) stays. Q drops your last tool to swap.`);
      } else {
        g.taken = true;
        state.pack.push({ id: g.id, charges: GEAR[g.id].charges });
        say(`Took ${GEAR[g.id].name} [${state.pack.length}/${CARRY_LIMIT}] - ${GEAR[g.id].use}.`);
      }
    }
    const r = rations.find((item) => !item.taken && item.x === x && item.y === y);
    if (r) { r.taken = true; state.player.rations += 1; say(`Found a ration (${state.player.rations} carried). Bait, or dinner.`); }
  }

  function moveFoes() {
    for (const foe of foes) {
      if (!foe.alive || (state.encounter && state.encounter.foe === foe)) continue;
      if (foe.busy > 0) { foe.busy -= 1; continue; }
      const dist = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
      if (dist > 5 || dist === 0) continue;
      if (dist === 1) { openEncounter(foe); return; }
      const dx = Math.sign(state.player.x - foe.x); const dy = Math.sign(state.player.y - foe.y);
      const tries = Math.abs(state.player.x - foe.x) > Math.abs(state.player.y - foe.y)
        ? [[foe.x + dx, foe.y], [foe.x, foe.y + dy]] : [[foe.x, foe.y + dy], [foe.x + dx, foe.y]];
      for (const [nx, ny] of tries) {
        if (!SOLID.has(at(nx, ny)) && !foeAt(nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
          foe.x = nx; foe.y = ny; break;
        }
      }
      if (Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y) === 1) { openEncounter(foe); return; }
    }
  }

  function move(dx, dy) {
    if (state.phase === 'dead' || state.phase === 'won' || state.encounter) return false;
    const nx = state.player.x + dx; const ny = state.player.y + dy;
    const foe = foeAt(nx, ny);
    if (foe) { openEncounter(foe); return true; }
    if (SOLID.has(at(nx, ny))) { say(at(nx, ny) === TILE.avalanche ? 'Avalanche debris. This gate is gone; go around.' : 'Rock and pine say no.'); return false; }
    state.player.x = nx; state.player.y = ny; state.turn += 1;
    groundHazard(nx, ny);
    if (state.phase === 'dead') return true;
    pickUp(nx, ny);
    if (nx === shrine.x && ny === shrine.y && state.phase === 'climb') settleQuest();
    if (at(nx, ny) === TILE.exit && state.phase === 'return') {
      state.phase = 'won';
      say('You step out of the pass, quest settled, alive. The mountain lets go.');
      return true;
    }
    if (at(nx, ny) === TILE.camp) say('Campfire c: press . to rest (+8 HP, weather advances).');
    advanceWeather();
    moveFoes();
    return true;
  }

  function rest() {
    if (state.encounter || state.phase === 'dead' || state.phase === 'won') return false;
    state.turn += 4;
    if (at(state.player.x, state.player.y) === TILE.camp) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
      say(`You rest by the fire. HP ${state.player.hp}/${state.player.maxHp}; weather advances.`);
    } else say('You catch your breath. Weather does not wait.');
    advanceWeather(); moveFoes();
    return true;
  }

  function dropLast() {
    const g = state.pack.pop();
    if (!g) { say('Pack is empty; nothing to drop.'); return false; }
    gearOnGround.push({ id: g.id, x: state.player.x, y: state.player.y, taken: false });
    say(`Dropped ${GEAR[g.id].name} here. Step back on it to take it again.`);
    return true;
  }

  function useHerb() {
    if (!has('herb')) { say('No herb in your pack.'); return false; }
    spendGear('herb');
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
    say(`Herb tea: HP ${state.player.hp}/${state.player.maxHp}.`);
    state.turn += 1; advanceWeather();
    return true;
  }

  return {
    state, move, rest, dropLast, useHerb, resolveEncounter, encounterOptions,
    region: () => regionOf(state.player.x, state.player.y),
    has,
    // Staging hooks for the screenshot scenes: they move the same
    // state a player moves, through the same rules where it matters.
    stage: { settleQuest, openEncounter, foeAt, say },
  };
}
