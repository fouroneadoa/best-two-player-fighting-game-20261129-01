// Keyboard and mouse: P1 on A/D/W/S + F/G/H/J, P2 on arrows + Numpad 1/2/3/0,
// Enter/Space/click to confirm, P/Esc to pause. Edge-triggered actions (jab, kick,
// sweep, special, jump) fire once per press; held keys (move, block, dash) stay live.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MODE_VS = 4;
export const ACTION_MODE_CPU = 8;
export const ACTION_REMATCH = 16;
export const ACTION_QUIT = 32;

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'jab', KeyG: 'kick', KeyH: 'sweep', KeyJ: 'special',
  ShiftLeft: 'dash',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  Numpad1: 'jab', Numpad2: 'kick', Numpad3: 'sweep', Numpad0: 'special',
  ShiftRight: 'dash',
};
const EDGE = new Set(['jab', 'kick', 'sweep', 'special', 'jump']);

export function createInput(canvas) {
  const held1 = new Set();
  const held2 = new Set();
  const pressed1 = new Set();
  const pressed2 = new Set();
  let actions = 0;
  const listeners = [];

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'Enter' || code === 'Space') { actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if (code === 'KeyP' || code === 'Escape') { actions |= ACTION_PAUSE; return; }
    if (code === 'Digit1') { actions |= ACTION_MODE_VS; return; }
    if (code === 'Digit2') { actions |= ACTION_MODE_CPU; return; }
    if (code === 'KeyR') { actions |= ACTION_REMATCH; return; }
    if (code === 'KeyQ') { actions |= ACTION_QUIT; return; }
    const p1 = P1_KEYS[code];
    const p2 = P2_KEYS[code];
    if (p1) { held1.add(p1); if (EDGE.has(p1)) pressed1.add(p1); event.preventDefault(); }
    if (p2) { held2.add(p2); if (EDGE.has(p2)) pressed2.add(p2); event.preventDefault(); }
  }
  function onKeyUp(event) {
    const p1 = P1_KEYS[event.code];
    const p2 = P2_KEYS[event.code];
    if (p1) held1.delete(p1);
    if (p2) held2.delete(p2);
  }
  function onPointer(event) {
    actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  listeners.push(['keydown', onKeyDown], ['keyup', onKeyUp]);

  function read(held, pressed) {
    const input = {
      left: held.has('left'), right: held.has('right'),
      jump: held.has('jump') || pressed.has('jump'),
      block: held.has('block'), dash: held.has('dash'),
      jab: pressed.has('jab'), kick: pressed.has('kick'),
      sweep: pressed.has('sweep'), special: pressed.has('special'),
      jumpAtk: pressed.has('kick'),
    };
    pressed.clear();
    return input;
  }

  return {
    playerInput(player) { return player === 1 ? read(held1, pressed1) : read(held2, pressed2); },
    takeActions() { const a = actions; actions = 0; return a; },
  };
}
