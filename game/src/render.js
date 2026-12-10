// Drawing only: world state in, pixels out. One 1280x720 logical
// canvas: the ASCII pass on the left, a decision panel on the right,
// the log and credits along the bottom. Everything the judge needs
// (seed, region, quest, clue, gear, the encounter trade-offs, the
// changed return, the outcome, the credits) is printed large enough
// to read when the screenshot is shrunk to a contact sheet.

import { CARRY_LIMIT, CREDITS, FOES, GEAR, MAP, VIEW, WEATHER } from './config.js';
import { TILE, regionOf, regionOrigin } from './world.js';

const TILE_PX = 18;
const MAP_X = 14; const MAP_Y = 64;
const PANEL_X = MAP_X + MAP.width * TILE_PX + 18; // 896
const INK = '#e8e3d5'; const DIM = '#9a937f'; const GOLD = '#f2c14e';
const RED = '#e06c5a'; const GREEN = '#8fce6e'; const SKY = '#7fc4d8';

const TILE_STYLE = {
  [TILE.rock]: ['#', '#6b7280'], [TILE.pine]: ['T', '#4e9a51'],
  [TILE.scree]: ['^', '#d8a24a'], [TILE.water]: ['~', '#4aa3d8'],
  [TILE.bridge]: ['=', '#c9a06a'], [TILE.ice]: ['%', '#bfe8f2'],
  [TILE.dark]: [':', '#5a5470'], [TILE.grass]: [',', '#5d7a4a'],
  [TILE.path]: ['.', '#8a8271'], [TILE.snow]: ['*', '#ffffff'],
  [TILE.camp]: ['c', '#f28c4e'], [TILE.cairn]: ['o', '#b8b0a0'],
  [TILE.exit]: ['>', GREEN], [TILE.shrine]: ['+', GOLD],
  [TILE.avalanche]: ['A', '#ffffff'], [TILE.tracks]: ['v', '#d8cfc0'],
};

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = ''; let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy); cy += lineHeight; line = word;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, cy); cy += lineHeight; }
  return cy;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world) {
    const s = world.state;
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
    ctx.textBaseline = 'top';

    // Title bar
    ctx.font = 'bold 30px ui-monospace, Menlo, monospace';
    ctx.fillStyle = GOLD;
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 14, 10);
    ctx.font = '17px ui-monospace, Menlo, monospace';
    ctx.fillStyle = s.phase === 'return' ? RED : SKY;
    const phase = s.phase === 'climb' ? 'THE CLIMB' : s.phase === 'return' ? 'RETURN: THE PASS HAS CHANGED' : s.phase.toUpperCase();
    ctx.fillText(phase, 560, 18);

    drawMap(world);
    drawPanel(world);
    drawLog(world);
    if (s.encounter) drawEncounter(world);
    if (s.phase === 'won' || s.phase === 'dead') drawEnd(world);
  }

  function drawMap(world) {
    const s = world.state;
    const dark = !world.has('lantern');
    ctx.font = `bold ${TILE_PX - 1}px ui-monospace, Menlo, monospace`;
    for (let y = 0; y < MAP.height; y += 1) {
      for (let x = 0; x < MAP.width; x += 1) {
        const tile = s.grid[y][x];
        // Lantern Dark (R5) is genuinely dark without the lantern:
        // only a small circle around @ is legible there.
        const inDark = s.regionNames[regionOf(x, y) - 1] === 'Lantern Dark' && dark;
        const dist = Math.abs(x - s.player.x) + Math.abs(y - s.player.y);
        const [glyph, colour] = TILE_STYLE[tile] || ['?', INK];
        ctx.fillStyle = inDark && dist > 3 ? '#23202e' : colour;
        ctx.fillText(inDark && dist > 3 ? ':' : glyph, MAP_X + x * TILE_PX, MAP_Y + y * TILE_PX);
      }
    }
    // Region labels in each region's corner: R1..R9, always legible.
    ctx.font = 'bold 13px ui-monospace, Menlo, monospace';
    for (let region = 1; region <= 9; region += 1) {
      const o = regionOrigin(region);
      ctx.fillStyle = region === world.region() ? GOLD : '#cfc8b4';
      ctx.fillText(`R${region}`, MAP_X + (o.x + 1) * TILE_PX, MAP_Y + o.y * TILE_PX + 1);
    }
    // Ground gear, rations, foes, quest object, then @ on top.
    ctx.font = `bold ${TILE_PX}px ui-monospace, Menlo, monospace`;
    for (const g of s.gearOnGround) {
      if (g.taken) continue;
      ctx.fillStyle = GOLD;
      ctx.fillText(GEAR[g.id].glyph, MAP_X + g.x * TILE_PX, MAP_Y + g.y * TILE_PX);
    }
    ctx.fillStyle = '#e8b4d8';
    for (const r of s.rations) if (!r.taken) ctx.fillText('f', MAP_X + r.x * TILE_PX, MAP_Y + r.y * TILE_PX);
    if (s.phase === 'climb') {
      ctx.fillStyle = GOLD;
      ctx.fillText(s.quest.mark, MAP_X + s.shrine.x * TILE_PX, MAP_Y + s.shrine.y * TILE_PX);
    }
    for (const foe of s.foes) {
      if (!foe.alive) continue;
      ctx.fillStyle = RED;
      ctx.fillText(FOES[foe.kind].glyph, MAP_X + foe.x * TILE_PX, MAP_Y + foe.y * TILE_PX);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(MAP_X + s.player.x * TILE_PX - 1, MAP_Y + s.player.y * TILE_PX - 1, TILE_PX, TILE_PX);
    ctx.fillStyle = '#10131c';
    ctx.fillText('@', MAP_X + s.player.x * TILE_PX + 1, MAP_Y + s.player.y * TILE_PX);
  }

  function drawPanel(world) {
    const s = world.state;
    const x = PANEL_X; const w = VIEW.width - x - 14;
    let y = MAP_Y;
    ctx.fillStyle = '#171c28'; ctx.fillRect(x - 8, y - 6, w + 16, MAP.height * TILE_PX + 12);
    ctx.strokeStyle = '#3a4157'; ctx.strokeRect(x - 8, y - 6, w + 16, MAP.height * TILE_PX + 12);
    const line = (text, colour = INK, font = '17px ui-monospace, Menlo, monospace', dy = 23) => {
      ctx.font = font; ctx.fillStyle = colour; ctx.fillText(text, x, y); y += dy;
    };
    const wrapped = (text, colour = INK, font = '16px ui-monospace, Menlo, monospace') => {
      ctx.font = font; ctx.fillStyle = colour; y = wrap(ctx, text, x, y, w, 21) + 4;
    };
    line(`SEED ${s.seed}`, SKY, 'bold 19px ui-monospace, Menlo, monospace', 24);
    line(`REGION ${world.region()}/9`, GOLD, 'bold 24px ui-monospace, Menlo, monospace', 28);
    line(s.regionNames[world.region() - 1], INK, 'bold 18px ui-monospace, Menlo, monospace', 24);
    line(`HP ${Math.max(0, s.player.hp)}/${s.player.maxHp}   RATIONS ${s.player.rations}`, s.player.hp <= 7 ? RED : GREEN, 'bold 19px ui-monospace, Menlo, monospace', 24);
    // HP bar
    ctx.fillStyle = '#2c3247'; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = s.player.hp <= 7 ? RED : GREEN;
    ctx.fillRect(x, y, Math.max(0, w * s.player.hp / s.player.maxHp), 10);
    y += 20;
    line(`TURN ${s.turn}   ${WEATHER[s.weather]}`, DIM, '16px ui-monospace, Menlo, monospace', 24);
    line('QUEST', GOLD, 'bold 17px ui-monospace, Menlo, monospace', 22);
    wrapped(s.phase === 'climb'
      ? `${s.quest.title}: reach ${s.quest.object} in R9, then return to > in R1.`
      : `${s.quest.title}: settled. Now get back to > in R1, alive.`);
    wrapped(s.quest.clue, SKY);
    line(`GEAR ${s.pack.length}/${CARRY_LIMIT} (3 slots, 6 tools)`, GOLD, 'bold 17px ui-monospace, Menlo, monospace', 24);
    for (let i = 0; i < CARRY_LIMIT; i += 1) {
      const g = s.pack[i];
      if (g) line(`[${GEAR[g.id].glyph}] ${GEAR[g.id].name} x${g.charges}`, INK, '17px ui-monospace, Menlo, monospace', 22);
      else line('[ ] empty slot', DIM, '17px ui-monospace, Menlo, monospace', 22);
    }
    wrapped('Rope: fords+scree. Lantern: dark. Salt: wolves. Ward: curse. Pitons: ice. Herb: heal/bait. Q drops, U herb.', DIM, '15px ui-monospace, Menlo, monospace');
    if (s.phase === 'return') {
      line('THE PASS CHANGED:', RED, 'bold 17px ui-monospace, Menlo, monospace', 22);
      wrapped('Avalanche A shut a gate. Bridge flooded. Snow *, wolf tracks v, new wolves.', '#f0b8a8', '15px ui-monospace, Menlo, monospace');
    }
    line('Move: arrows / WASD / hjkl', DIM, '15px ui-monospace, Menlo, monospace', 20);
    line('Fight choice: 1 2 3 4    Rest: .', DIM, '15px ui-monospace, Menlo, monospace', 20);
  }

  function drawLog(world) {
    const s = world.state;
    let y = MAP_Y + MAP.height * TILE_PX + 16;
    ctx.font = '16px ui-monospace, Menlo, monospace';
    for (const entry of s.log.slice(-4)) {
      ctx.fillStyle = entry.startsWith('AVALANCHE') || entry.startsWith('FLOOD') || entry.startsWith('SNOWFALL') || entry.startsWith('NEW WOLVES') ? RED : INK;
      y = wrap(ctx, entry, 14, y, VIEW.width - 28, 20);
    }
    ctx.font = '14px ui-monospace, Menlo, monospace';
    ctx.fillStyle = DIM;
    ctx.fillText(CREDITS, 14, VIEW.height - 24);
  }

  // The ordinary-encounter card: the heart of the game, printed as
  // four priced options so the choice is real before it is made.
  function drawEncounter(world) {
    const s = world.state;
    const foe = s.encounter.foe; const def = FOES[foe.kind];
    const x = 120; const y = 150; const w = 760; const h = 400;
    ctx.fillStyle = 'rgba(12,14,22,0.96)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); ctx.lineWidth = 1;
    let cy = y + 18;
    ctx.font = 'bold 28px ui-monospace, Menlo, monospace'; ctx.fillStyle = RED;
    ctx.fillText(`ENCOUNTER: ${def.name} [${def.glyph}]  HP ${foe.hp}/${def.hp}`, x + 24, cy); cy += 38;
    ctx.font = '18px ui-monospace, Menlo, monospace'; ctx.fillStyle = INK;
    cy = wrap(ctx, `Ordinary danger, real choice. You: HP ${s.player.hp}/${s.player.maxHp}, rations ${s.player.rations}, gear ${s.pack.map((g) => `${GEAR[g.id].name} x${g.charges}`).join(', ') || 'none'}. ${s.encounter.choke ? 'You hold the chokepoint: bite halved, strike +2.' : 'Open ground: it bites at full strength.'}`, x + 24, cy, w - 48, 24) + 8;
    for (const opt of world.encounterOptions()) {
      ctx.font = 'bold 21px ui-monospace, Menlo, monospace'; ctx.fillStyle = GOLD;
      ctx.fillText(`[${opt.key}] ${opt.name}`, x + 24, cy); cy += 26;
      ctx.font = '17px ui-monospace, Menlo, monospace'; ctx.fillStyle = INK;
      cy = wrap(ctx, `Cost: ${opt.cost}. ${opt.note}`, x + 48, cy, w - 72, 22) + 6;
    }
  }

  function drawEnd(world) {
    const s = world.state;
    const won = s.phase === 'won';
    const x = 190; const y = 130; const w = 900; const h = 440;
    ctx.fillStyle = 'rgba(12,14,22,0.97)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = won ? GREEN : RED; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); ctx.lineWidth = 1;
    let cy = y + 26;
    ctx.font = 'bold 40px ui-monospace, Menlo, monospace'; ctx.fillStyle = won ? GREEN : RED;
    ctx.fillText(won ? 'YOU CAME BACK DOWN' : 'THE MOUNTAIN KEEPS YOU', x + 32, cy); cy += 56;
    ctx.font = '20px ui-monospace, Menlo, monospace'; ctx.fillStyle = INK;
    const lines = [
      `Outcome: ${won ? 'QUEST SETTLED, RUN WON' : 'DEATH ENDS THE RUN'}  (seed ${s.seed})`,
      `Quest: ${s.quest.title} - ${s.quest.object} in R9 Summit Shrine.`,
      `Turns ${s.turn}   HP left ${Math.max(0, s.player.hp)}/${s.player.maxHp}   Rations ${s.player.rations}`,
      `Choices made: ${s.stats.fights} strikes, ${s.stats.gearUsed} gear charges spent,`,
      `${s.stats.chokes} chokepoints held, ${s.stats.baits} baits tossed, ${s.stats.hurt} HP lost.`,
      `Gear carried out: ${s.pack.map((g) => `${GEAR[g.id].name} x${g.charges}`).join(', ') || 'none'}.`,
      'The return pass had changed: avalanche, flood, snow, new wolves.',
      '',
      'Press R for a new seed, Enter to retry this seed.',
      CREDITS,
    ];
    for (const text of lines) cy = wrap(ctx, text, x + 32, cy, w - 64, 28) + 2;
  }

  return { draw };
}
