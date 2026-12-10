// Boot: read ?seed= (and ?shot= for the screenshot scenes), build the
// pass, paint it, and turn keypresses into turns. No loop, no timers:
// a roguelike waits for its player. Nothing here touches the network.

import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 100000);

let world = createWorld(seed);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function paint() {
  renderer.draw(world);
  const s = world.state;
  status.textContent = `Seed ${s.seed}, region ${world.region()} of 9, HP ${s.player.hp}, ${s.log[s.log.length - 1] || ''}`;
}

if (shot) {
  stageShot(world, shot);
  paint();
  paint(); // twice, so a screenshot never catches a half-painted frame
  window.__shotReady = true;
} else {
  paint();
  createInput((action) => {
    const s = world.state;
    if (action.type === 'move') world.move(action.dx, action.dy);
    else if (action.type === 'choice') world.resolveEncounter(action.choice);
    else if (action.type === 'rest') world.rest();
    else if (action.type === 'drop') world.dropLast();
    else if (action.type === 'herb') world.useHerb();
    else if (action.type === 'new-seed' && (s.phase === 'won' || s.phase === 'dead')) {
      world = createWorld(String(Math.floor(Math.random() * 900000) + 100000));
    } else if (action.type === 'retry' && (s.phase === 'won' || s.phase === 'dead')) {
      world = createWorld(seed);
    }
    paint();
  });
  window.addEventListener('resize', paint);
}
