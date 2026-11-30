// Ember Isle — keyboard and mouse input.
// Tracks held keys, single presses (edge-triggered), and the mouse in
// both screen and world coordinates. The game loop asks this module
// what happened since the last frame; presses are consumed once read.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, wx: 0, wy: 0, down: false, clicked: false, cx: 0, cy: 0 };
  let camera = { x: 0, y: 0 };

  const keyName = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return k === ' ' ? 'space' : k;
  };

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) || k === 'space') {
      e.preventDefault();
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  const updateMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.cx = mouse.x;
    mouse.cy = mouse.y;
    mouse.wx = mouse.x + camera.x;
    mouse.wy = mouse.y + camera.y;
  };
  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (e) => {
    updateMouse(e);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    // The camera the mouse's world position is computed against.
    setCamera(cam) { camera = cam; },
    isDown(k) { return keys.has(k); },
    // True once per physical press; consumed on read.
    wasPressed(k) {
      if (pressed.has(k)) { pressed.delete(k); return true; }
      return false;
    },
    // True once per click; consumed on read.
    wasClicked() {
      if (mouse.clicked) { mouse.clicked = false; return true; }
      return false;
    },
    get mouse() { return mouse; },
    // Movement vector from WASD / arrows, normalised.
    moveVector() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
      return { dx, dy };
    },
    // Clear edge-triggered state (called once per frame after the game
    // has read it, so a press is never processed twice).
    endFrame() { pressed.clear(); mouse.clicked = false; },
  };
}
