// Keyboard and mouse into one input record: WASD/arrows to walk, Shift to run or gallop, E held to stack a
// cairn, F to mount or whistle for Burr, M for the map, Tab to change task, mouse drag (or pointer lock) to look.

export function makeInput(target) {
  const keys = new Set();
  const input = { fwd: 0, side: 0, run: false, hold: false, camYaw: 0, lookX: 0, lookY: 0, zoom: 0, pressed: {}, ui: {} };
  let dragging = false, lockable = false;
  const PRESS = { KeyF: 'mount', Tab: 'track', KeyM: 'map', Escape: 'close', Enter: 'start', Space: 'start' };
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!keys.has(e.code) && PRESS[e.code]) { input.pressed[PRESS[e.code]] = true; input.ui[PRESS[e.code]] = true; }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  target.addEventListener('mousedown', (e) => { dragging = true; input.ui.start = true; if (lockable && e.button === 0 && target.requestPointerLock) target.requestPointerLock(); });
  addEventListener('mouseup', () => { dragging = false; });
  addEventListener('mousemove', (e) => { if (dragging || document.pointerLockElement === target) { input.lookX += e.movementX; input.lookY += e.movementY; } });
  target.addEventListener('wheel', (e) => { input.zoom = Math.max(-3, Math.min(14, input.zoom + e.deltaY * 0.01)); }, { passive: true });
  input.poll = () => {
    const k = (c) => keys.has(c);
    input.fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    input.side = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    input.run = k('ShiftLeft') || k('ShiftRight');
    input.hold = k('KeyE');
  };
  input.endFrame = () => { input.lookX = 0; input.lookY = 0; input.ui = {}; };
  /** Forget presses and held looks: called on every change of screen so a key from the map never fires in play. */
  input.clear = () => { input.pressed = {}; input.ui = {}; input.lookX = 0; input.lookY = 0; };
  /** Only play grabs the pointer; the title and the map leave the mouse free. */
  input.lock = (on) => { lockable = on; if (!on && document.pointerLockElement === target) document.exitPointerLock(); };
  return input;
}
