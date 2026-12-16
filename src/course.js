import { runout, coastSeconds } from './inertia.js'

// Seconds from engagement. The one-shot and the window share this origin.
// Sound and light arrive together. The seat load peaks a fraction later.
export const aligned = 12,
  impulse = aligned + 1.6,
  pullStart = impulse - 1.55,
  mixStart = impulse - 2.36,
  cruise = impulse + 1.02,
  exitHit = mixStart + 6.82,
  drop = exitHit - 0.72,
  reveal = exitHit + 0.1,
  duration = exitHit + coastSeconds + 0.18
export const systems = [
  { name: 'Sol', body: 'Earth', id: 'SOL  /  III', color: '#75bdff' },
  { name: 'Asterion', body: 'Ring giant', id: 'AST  /  V', color: '#f6bb84' },
  { name: 'Neris', body: 'Ice moon', id: 'NER  /  II', color: '#75e5e1', nebula: true },
  { name: 'Vesper', body: 'Twin suns', id: 'VES  /  IV', color: '#ef927a' },
  { name: 'Umbra', body: 'Black hole', id: 'UMB  /  I', color: '#e6ae85' },
  { name: 'Lyra', body: 'Spiral arm', id: 'LYR  /  VII', color: '#b199ff', nebula: true },
  { name: 'Caelum', body: 'Pulsar', id: 'CAE  /  IX', color: '#57cffa' },
  { name: 'Kharon', body: 'Hostile orbit', id: 'KHR  /  V', color: '#ff785b', hostile: true },
]

// Relative chart coordinates. Preserve the same travel time in either
// direction and keep the turn, the ignition and the final approach intact.
const chart = [[0, 0], [1, 0], [-1, 2], [2, -2], [-4, -4], [5, 2], [-3, 4], [2, 1]]
export function transitDelay(from, to) {
  const [x, y] = chart[from], [a, b] = chart[to]
  return Math.max(0, Math.round((Math.hypot(a - x, b - y) - 1) * 4) / 4)
}
export function ease(a, b, t) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
// Departure courses relative to the local orbital tangent. Even the
// shallowest turn clears the largest planet across the entire pane.
const courses = [107, 96, -104, 115, -111, 99, -108, 112]
function sweep(x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  return x * x * x * (10 + x * (6 * x - 15))
}
// Spend 40% of the slew building up angular speed, coast through the
// middle, then brake for the same length. Integrating the same velocity
// curve keeps the stars, heading and inertial response in phase.
const ramp = 0.4
function speed(x) {
  return ease(0, ramp, Math.min(x, 1 - x)) / (1 - ramp)
}
function arc(x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x > 0.5) return 1 - arc(1 - x)
  if (x >= ramp) return (x - 0.5 * ramp) / (1 - ramp)
  const u = x / ramp
  return (ramp * u * u * u * (1 - 0.5 * u)) / (1 - ramp)
}
const helm = (t) => arc(t / aligned)
const rate = (t) => speed(t / aligned) / aligned

// A cancellation shuts off thrust immediately but cannot stop a rotating
// ship. Integrate the remaining angular speed to rest, then turn back.
function reversal(stop) {
  const initial = helm(stop)
  const v = rate(stop)
  const coast = v ? Math.min(0.5 + 12 * v, (1.85 * Math.max(0, 1 - initial)) / v) : 0
  const maxAngle = initial + 0.5 * v * coast
  const delay = Math.max(coast, stop >= impulse ? 0.75 : 0.24)
  const time = Math.max(2.1, aligned * Math.sqrt(maxAngle))
  return { initial, v, coast, maxAngle, delay, time }
}
export function recovery(stop) {
  const { delay, time } = reversal(stop)
  return delay + time
}
function courseAt(t, stop, back) {
  if (!back || t < stop) return helm(t)
  const { initial, v, coast, maxAngle, delay, time } = back
  const dt = t - stop
  if (dt >= coast) return maxAngle * (1 - arc((dt - delay) / time))
  const x = dt / coast
  return initial + v * dt * (1 - x * x * (1 - 0.5 * x))
}
function rateAt(t, stop, back) {
  if (!back || t < stop) return rate(t)
  const { v, coast, maxAngle, delay, time } = back
  const dt = t - stop
  if (dt < coast) return v * (1 - ease(0, coast, dt))
  return (-maxAngle * speed((dt - delay) / time)) / time
}
// The destination sky has its own local origin. Keep the actual heading
// across that coordinate change and use it as the start of the next leg.
export const bearing = (initial, target, heading, arrival) =>
  (initial + 360 + (arrival ? courses[target] : Math.round((heading * 180) / Math.PI))) % 360

// A sharp acceleration loads the seat, then the suspension settles through
// neutral. Evaluate analytically so dropped frames cannot accumulate drift.
function recoil(t) {
  if (t <= 0 || t >= 1.36) return 0
  return 1.65 * Math.sin(10.8 * t) * Math.exp(-3.75 * t) * (1 - ease(0.85, 1.36, t))
}
export function flightFrame(current, target, t, reduced, abort = null, extra = transitDelay(current, target)) {
  const exitHit = mixStart + 6.82 + extra
  const drop = exitHit - 0.72
  const reveal = exitHit + 0.1
  const stopping = abort !== null
  const elapsed = stopping ? Math.min(t, abort) : t
  const sinceAbort = stopping ? Math.max(0, t - abort) : 0
  const back = stopping ? reversal(abort) : null
  // Cancel the pre-flash with the sound instead of holding a bright pane.
  const cut = stopping && abort < impulse ? ease(impulse - 0.24, impulse, abort) : 0
  const visibility = 1 - ease(0, 0.71 - 0.61 * cut, sinceAbort)
  const arrival = !stopping && t >= drop
  const system = arrival ? target : current
  const turn = courses[target]
  const heading = arrival ? 0 : ((turn * Math.PI) / 180) * courseAt(t, abort, back)
  // The deck follows angular velocity. A short lag in the seat loads the
  // outside of the turn first and eases the other way during braking.
  const gain = turn / (105 * rate(aligned / 2))
  const velocity = rateAt(t, abort, back)
  const lag = rateAt(t - 0.6, abort, back)
  const stopTime = back ? back.delay + back.time : 0
  const settle = back ? 1 - ease(stopTime - 0.48, stopTime, sinceAbort) : 1
  const bank = gain * (velocity * 0.32 + lag * 0.68) * settle
  const lateral = Math.tanh(gain * (velocity - lag) * 5.7) * settle
  // Abort coasts forward without crossing an unscheduled pressure front.
  const coast = Math.min(0.68, sinceAbort)
  const motion = elapsed + (elapsed >= impulse ? coast * (1 - (0.5 * coast) / 0.68) : 0)
  const damp = 1 - ease(0, 0.38, sinceAbort)
  const launch = elapsed >= impulse ? recoil(t - impulse) : 0
  const brake = arrival ? recoil(t - exitHit) : 0
  const load = (launch - 0.64 * brake) * damp
  const rumble =
    (Math.sin(42 * t) + 0.55 * Math.sin(78 * t)) *
    (0.62 * ease(impulse - 0.63, impulse, elapsed) * (1 - ease(impulse, impulse + 0.76, elapsed)) +
      0.48 * ease(drop, exitHit, elapsed) * (1 - ease(exitHit, exitHit + 0.42, elapsed))) *
    damp
  const field =
    visibility *
    (reduced
      ? ease(impulse - 0.27, impulse + 0.4, elapsed) * (1 - ease(exitHit - 0.4, exitHit + 0.4, elapsed))
      : ease(impulse, impulse + 0.28, elapsed) * (1 - ease(exitHit - 0.12, reveal, elapsed)))
  const pulse = (at) => Math.exp(-Math.abs(t - at) * (t < at ? 52 : 10))
  const light =
    ((stopping && abort < impulse ? 0 : pulse(impulse)) + (arrival ? 0.58 * pulse(exitHit) : 0)) * damp
  const charge =
    ease(impulse - 1.67, impulse - 0.13, elapsed) * (1 - ease(impulse, impulse + 0.36, elapsed)) * visibility
  const frame =
    ease(impulse - 0.035, impulse + 0.41, elapsed) *
    (1 - ease(exitHit - 0.04, exitHit + 0.88, elapsed)) *
    visibility
  // Tension is already at its peak when the pressure front hits. The
  // deck snaps back, overshoots slightly and relaxes. An aborted charge
  // releases only the strain already present when the order was given.
  const tension = sweep((elapsed - pullStart) / 1.44) * (1 - sweep((elapsed - impulse + 0.025) / 0.165))
  const compression =
    sweep((elapsed - exitHit + 0.065) / 0.27) * (1 - sweep((elapsed - exitHit - 0.205) / 0.78))
  const stretch = (tension - 0.105 * launch * (1 - ease(0.5, 0.88, t - impulse)) - 0.23 * compression) * damp
  const phase = stopping
    ? 'Disengaging'
    : t < aligned
      ? 'Aligning'
      : t < impulse
        ? 'Charging'
        : t < cruise
          ? 'Accelerating'
          : t < drop
            ? 'At warp'
            : t < reveal
              ? 'Decelerating'
              : 'Arriving'
  return {
    system,
    heading,
    visibility,
    driveTime: motion - mixStart,
    extra,
    bank: reduced ? 0 : bank,
    lateral: reduced ? 0 : lateral,
    stretch: reduced ? 0 : stretch,
    load: reduced ? 0 : load,
    rumble: reduced ? 0 : rumble,
    phase,
    field,
    charge,
    light: reduced ? 0 : light,
    zoom: reduced ? 0 : frame,
    motion,
    approach: arrival && !reduced ? runout(t - exitHit) : null,
    reduced,
    t,
    arrival,
  }
}
