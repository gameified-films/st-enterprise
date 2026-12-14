const rad = Math.PI / 180
export const coastSeconds = 3.65
export const settleSeconds = 7.2

// Sample once per flight. The sky is already banked when the flash clears.
export function arrivalRoll(random = Math.random) {
  return (random() < 0.5 ? -1 : 1) * (10 + 5 * random()) * rad
}
function smooth(x) {
  x = Math.max(0, Math.min(1, x))
  return x * x * (3 - 2 * x)
}

// Each long swell has a quiet interval at both ends. Sampling by time keeps
// the roll smooth at low frame rates and through a pause or an orbit change.
export function orbitRoll(t, seed) {
  const period = 32
  const cycle = Math.floor(t / period)
  const random = (k) => {
    const n = Math.sin(cycle * 73.71 + seed * 371.19 + k) * 43758.5453
    return n - Math.floor(n)
  }
  const start = 2 + 5 * random(0)
  const length = 16 + 8 * random(1)
  const u = (t - cycle * period - start) / length
  const pulse = u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 2 : 0
  const peak = (random(2) < 0.5 ? -1 : 1) * (3.3 + 2.7 * random(3))
  return rad * (peak * pulse + 0.47 * Math.sin(0.301 * t - 0.78) + 0.20 * Math.sin(0.479 * t + 0.5))
}

function rollAt(t, seed, roll, lag) {
  const normal = orbitRoll(t - lag, seed)
  const seconds = roll.seconds - lag
  const weight = smooth((seconds + 0.7) / 0.7) * (1 - smooth((seconds - 0.18) / (settleSeconds - 0.18)))
  return normal + (roll.angle - normal) * weight
}

function attitude(t, v) {
  v.x = 0.0063 * Math.sin(0.229 * t) + 0.0022 * Math.sin(0.371 * t + 1.1)
  v.y = 0.0041 * Math.sin(0.337 * t + 2.3) + 0.0021 * Math.sin(0.497 * t - 0.67)
}
export function drift(t, sky, observer, seed, roll) {
  attitude(t, sky)
  sky.z = rollAt(t, seed, roll, 0)
  attitude(t - 0.86, observer)
  observer.x *= -0.24
  observer.y *= -0.38
  // The passenger moves with the deck. Only the delayed lean reaches the eye.
  observer.z = -0.155 * rollAt(t, seed, roll, 0.46)
}

// The integral of cubic velocity drives the apparent growth of the planet.
export function runout(seconds) {
  const u = Math.min(1, Math.max(0, 1 - seconds / coastSeconds))
  const speed = u * u * u
  return { speed, distance: speed * u }
}
