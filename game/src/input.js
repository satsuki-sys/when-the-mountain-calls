// Keyboard turns: one keypress, one turn. Arrows, WASD and hjkl all
// move; 1-4 answer an encounter card; . rests, Q drops a tool to swap
// at a full pack, U drinks herb tea, R / Enter restart a finished run.

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
};

export function createInput(onAction) {
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (MOVES[code]) { const [dx, dy] = MOVES[code]; onAction({ type: 'move', dx, dy }); }
    else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) {
      onAction({ type: 'choice', choice: Number(code.slice(-1)) });
    } else if (code === 'Period' || code === 'Space') onAction({ type: 'rest' });
    else if (code === 'KeyQ') onAction({ type: 'drop' });
    else if (code === 'KeyU') onAction({ type: 'herb' });
    else if (code === 'KeyR') onAction({ type: 'new-seed' });
    else if (code === 'Enter') onAction({ type: 'retry' });
    else return;
    event.preventDefault();
  });
}
