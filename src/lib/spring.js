// Spring in Apple's terms: response (seconds) and damping ratio (1 = no overshoot).
// Starts from the current value and velocity, so it can be interrupted and re-targeted.
const reduce = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function spring({ from, to, velocity = 0, response = 0.4, damping = 1, onUpdate, onDone }) {
  let x = from, v = velocity, raf = 0, last = performance.now(), done = false
  const k = (2 * Math.PI / response) ** 2, c = (4 * Math.PI * damping) / response
  const stop = () => { done = true; cancelAnimationFrame(raf) }
  if (reduce()) { onUpdate(to); onDone?.(); return { stop } }
  const step = (now) => {
    if (done) return
    const dt = Math.min(0.032, (now - last) / 1000); last = now
    for (let i = 0; i < 4; i++) { const h = dt / 4; v += (-k * (x - to) - c * v) * h; x += v * h }
    onUpdate(x)
    if (Math.abs(v) < 1 && Math.abs(x - to) < 0.4) { done = true; onUpdate(to); onDone?.(); return }
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return { stop }
}
