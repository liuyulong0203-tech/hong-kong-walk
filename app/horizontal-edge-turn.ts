/** An unlocked mouse runs out of screen coordinates. At either edge, keep
 * feeding horizontal motion at a time-based rate until the pointer returns. */
export function createHorizontalEdgeTurn(
  canvas: HTMLCanvasElement,
  active: () => boolean,
  turn: (dx: number) => void,
) {
  let speed = 0;
  let frame: number | undefined;
  let previousTime = 0;

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    speed = 0;
  }

  function step(now: number) {
    frame = undefined;
    if (!active() || document.hidden || document.pointerLockElement) {
      stop();
      return;
    }
    const elapsed = Math.max(0, Math.min(now - previousTime, 100));
    previousTime = now;
    turn(speed * elapsed / 1000);
    frame = requestAnimationFrame(step);
  }

  function update(clientX: number) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width) { stop(); return; }
    const band = Math.min(40, bounds.width * 0.05);
    const localX = clientX - bounds.left;
    const fromLeft = Math.max(0, 1 - localX / band);
    const fromRight = Math.max(0, 1 - (bounds.width - localX) / band);
    const intensity = Math.min(1, Math.max(fromLeft, fromRight));
    if (intensity === 0) { stop(); return; }
    speed = (fromLeft > fromRight ? -800 : 800) * intensity * intensity;
    if (frame === undefined) {
      previousTime = performance.now();
      frame = requestAnimationFrame(step);
    }
  }

  return { update, stop };
}
