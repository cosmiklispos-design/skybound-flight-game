// Keyboard + mouse steering. Arrows / A,D bank and turn, Up/Down pitch,
// W/S throttle, mouse position nudges the stick, C camera, P pause, R restart.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys, mouseX: 0, mouseY: 0, mouseActive: false,
    pressed: new Set(),
    axis() {
      let roll = 0, pitch = 0, throttle = 0;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (keys.has('arrowup')) pitch += 1;
      if (keys.has('arrowdown')) pitch -= 1;
      if (keys.has('w') || keys.has('shift')) throttle += 1;
      if (keys.has('s') || keys.has('control')) throttle -= 1;
      if (input.mouseActive) {
        roll += input.mouseX * 0.85;
        pitch += -input.mouseY * 0.75;
      }
      const c = (v) => Math.max(-1, Math.min(1, v));
      return { roll: c(roll), pitch: c(pitch), throttle };
    },
    take(code) {
      if (!input.pressed.has(code)) return false;
      input.pressed.delete(code);
      return true;
    },
  };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressed.add(k);
    keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointermove', (e) => {
    input.mouseX = (e.clientX / innerWidth) * 2 - 1;
    input.mouseY = (e.clientY / innerHeight) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerdown', () => input.pressed.add('pointer'));
  return input;
}
