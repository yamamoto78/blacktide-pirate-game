// Blacktide — A Pirate's Fortune: helm and guns.
// One file, one job: keyboard and mouse — what the player pressed, where
// the mouse is, and which broadside that means. No game logic lives here.

/** A fresh input state, bound to a canvas and the window. */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false },
    pressed: new Set(), // keys pressed since the last consume
    canvas,
  };
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** True while a key is held down. */
export function keyDown(input, code) {
  return input.keys.has(code);
}

/** True once for a key pressed since the last call; consumes it. */
export function keyPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** True once for a mouse click since the last call; consumes it. */
export function mouseClicked(input) {
  if (!input.mouse.clicked) return false;
  input.mouse.clicked = false;
  return true;
}

/** Forget every key pressed since the last frame (call once per frame). */
export function endFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
