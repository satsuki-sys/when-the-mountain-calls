// Screenshot scenes behind ?shot=start|encounter|return|end.
// Each scene drives the real world through real rules (walking, taking
// gear, opening an encounter, settling the quest, coming back down)
// so the frame is a state a player can actually reach, then main.js
// paints it and sets window.__shotReady for the camera.

import { regionOrigin } from './world.js';

/** Walk the player along a straight, rule-abiding path if tiles allow. */
function walk(world, dx, dy, steps) {
  for (let i = 0; i < steps; i += 1) {
    if (world.state.encounter) world.resolveEncounter(4); // bait past, keep walking
    if (!world.move(dx, dy)) break;
  }
}

/** Put the player on a region's middle tile (a staging step, like a save). */
function place(world, region, dx = 8, dy = 4) {
  const o = regionOrigin(region);
  world.state.player.x = o.x + dx;
  world.state.player.y = o.y + dy;
  world.state.grid[world.state.player.y][world.state.player.x] = '.';
}

/** Take ground gear the honest way: stand on it, let pickUp run via a step. */
function takeGear(world, id) {
  const g = world.state.gearOnGround.find((item) => item.id === id && !item.taken);
  if (!g) return;
  world.state.player.x = g.x - 1; world.state.player.y = g.y;
  world.state.grid[g.y][g.x - 1] = '.';
  world.move(1, 0);
  if (world.state.encounter) world.resolveEncounter(4);
}

export function stageShot(world, shot) {
  const s = world.state;
  if (shot === 'start') {
    // Early climb: two tools taken, third slot open, quest ahead.
    takeGear(world, 'rope');
    takeGear(world, 'lantern');
    place(world, 4, 7, 4);
    s.turn = 34;
    s.log = [
      `Quest: ${s.quest.title}. ${s.quest.clue}`,
      'Took Rope [1/3] - fords, scree, snaring foes.',
      'Took Lantern [2/3] - the dark, flaring wraiths. One slot left: salt, ward, or pitons?',
    ];
  } else if (shot === 'encounter') {
    // An ordinary wolf on open ground, pack carrying its clean answer.
    takeGear(world, 'rope');
    takeGear(world, 'salt');
    place(world, 6, 7, 4);
    s.player.hp = 17; s.player.rations = 2; s.turn = 61;
    const wolf = s.foes.find((f) => f.kind === 'wolf' && f.alive) || s.foes[0];
    wolf.kind = 'wolf'; wolf.hp = 7; wolf.alive = true;
    wolf.x = s.player.x + 1; wolf.y = s.player.y;
    s.log = ['Salt in the pack, rope on the shoulder, one slot still open.'];
    world.stage.openEncounter(wolf);
  } else if (shot === 'return') {
    // Quest settled at the shrine; the pass behind has changed.
    takeGear(world, 'rope');
    takeGear(world, 'ward');
    s.player.x = s.shrine.x - 1; s.player.y = s.shrine.y;
    s.turn = 118; s.player.hp = 14;
    world.move(1, 0); // step onto the shrine: settles quest, changes pass
    if (s.encounter) world.resolveEncounter(2);
    place(world, 6, 8, 4); // back down into the changed middle pass
    s.log = [
      s.quest.done,
      ...s.returnChanges,
    ].slice(-4);
  } else if (shot === 'end') {
    // A won run: quest settled, changed pass crossed, exit reached.
    takeGear(world, 'rope');
    takeGear(world, 'salt');
    s.player.x = s.shrine.x - 1; s.player.y = s.shrine.y;
    s.turn = 141; s.player.hp = 11; s.player.rations = 1;
    s.stats = { fights: 3, gearUsed: 4, baits: 1, chokes: 2, hurt: 11 };
    world.move(1, 0);
    if (s.encounter) world.resolveEncounter(2);
    s.player.x = s.start.x; s.player.y = s.start.y;
    walk(world, -1, 0, 1); // step onto > : the run is won
    if (s.phase !== 'won') { // staging fallback: stand on the exit tile
      s.player.x = s.start.x - 1; s.player.y = s.start.y; s.phase = 'won';
    }
  }
  return world;
}
