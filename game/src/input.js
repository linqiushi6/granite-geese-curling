// Keyboard and mouse: aim with the mouse, weight on the wheel, turn on
// Q/E, deliver and sweep on space (or the mouse button held down).

export function attachInput(canvas, handlers) {
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (event) => handlers.onAim(toCanvas(event)));
  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    handlers.onPress(toCanvas(event));
  });
  window.addEventListener('mouseup', () => handlers.onRelease());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.onWeight(event.deltaY > 0 ? -1 : 1);
  }, { passive: false });

  const held = new Set();
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    if (!held.has(key)) handlers.onKey(key);
    held.add(key);
    handlers.onHeld(held);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.key.toLowerCase());
    handlers.onHeld(held);
  });
  window.addEventListener('blur', () => { held.clear(); handlers.onHeld(held); });
}
