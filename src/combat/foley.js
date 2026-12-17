// Small mono source recordings synthesized locally. Each layer is a physical
// gesture (striker, gas jet, stretched plate, pressure wave), with room and
// travel applied at playback. No samples or impulse responses are fetched.
const rate = 32000
const tau = Math.PI * 2
const { sin, exp } = Math
const cache = new WeakMap()
const duration = {
  battery: 0.52,
  breech: 0.48,
  tube: 1.32,
  ion: 1.93,
  plasma: 1.4,
  pass: 0.78,
  cell: 1.22,
  shear: 1.53,
  crush: 2.3,
  splinter: 0.66,
  conduit: 1.39,
  arc: 0.75,
  field: 1.64,
  turbine: 1.71,
  shroud: 2.12,
  compressor: 0.88,
  klaxon: 1.48,
  switch: 0.24,
}
function build(ctx, name, version) {
  let seed = 1345 + name.charCodeAt(0) * 3727 + version * 47683
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration[name]), rate)
  const out = buffer.getChannelData(0)
  // Short exponential sweeps are phase integrated. Modulate their sidebands
  // independently from the fundamental so the pressure remains pitched.
  function sweep(delay, level, start, finish, glide, decay, attack = 0.003, fm = 0, ratio = 1.87) {
    const n = Math.round(delay * rate)
    const slide = exp(-1 / (rate * glide)),
      drop = exp(-1 / (rate * decay)),
      rise = exp(-1 / (rate * attack))
    let bend = 1,
      fade = 1,
      a = 1,
      angle = rand() * tau
    for (let i = n; i < out.length && fade > 0.001; i++) {
      angle += (tau / rate) * (finish + (start - finish) * bend)
      out[i] += level * fade * (1 - a) * sin(angle + fm * (0.21 + 0.79 * bend) * sin(angle * ratio))
      a *= rise
      fade *= drop
      bend *= slide
    }
  }
  // A band of turbulent noise whose width closes with the pressure.
  function jet(delay, level, high, low, fall, decay, attack = 0.002, flutter = 0) {
    const start = Math.round(delay * rate)
    const slide = exp(-1 / (rate * fall)),
      drop = exp(-1 / (rate * decay)),
      rise = exp(-1 / (rate * attack))
    let fast = 0,
      slow = 0,
      bend = 1,
      fade = 1,
      a = 1,
      grain = 0
    for (let i = start; i < out.length && fade > 0.001; i++) {
      const noise = rand() * 2 - 1
      const f = low + (high - low) * bend
      const k = f / (f + rate / tau)
      fast += k * (noise - fast)
      slow += k * 0.19 * (fast - slow)
      grain += 0.011 * (noise - grain)
      out[i] += (((fast - slow) * level) / Math.sqrt(k)) * fade * (1 - a) * (1 + flutter * grain)
      a *= rise
      fade *= drop
      bend *= slide
    }
  }
  // Damped, inharmonic modes of one flexing metal panel.
  function plate(d, amp, hz, decay, bend = 0.97) {
    const modes = [1, 1.58, 2.77, 4.23, 6.83, 9.97]
    for (const m of modes) {
      const f = m * hz * (0.965 + 0.07 * rand())
      sweep(
        d + rand() * 0.003,
        amp / Math.sqrt(m),
        f,
        f * bend,
        0.051,
        (decay * (0.7 + 0.65 * rand())) / Math.sqrt(m),
        0.0014,
        0.26,
        2.12,
      )
    }
  }
  const tune = 0.91 + rand() * 0.18
  switch (name) {
    case 'battery': {
      // Hot, irregular discharge, with a downward formant that bounces off
      // a second, rising harmonic. Leave a gap before the next bank opens.
      jet(0, 0.93, 11700, 2200, 0.012, 0.024, 0.0005, 7)
      sweep(0.002, 0.54, 318, 56, 0.021, 0.109, 0.0015, 1.2, 0.58)
      sweep(0.021, 0.66, 105, 49, 0.05, 0.12, 0.011)
      const pitch = tune * [2660, 2250, 3130][version]
      const glide = [0.042, 0.064, 0.037][version]
      sweep(0.009, 0.57, pitch, 385, glide, 0.082, 0.002, 0.91, 0.782)
      sweep(0.022, 0.57, pitch * 0.72, 313, glide * 0.83, 0.098, 0.008, 0.55, 1.43)
      sweep(0.042, 0.39, 356, 1075, 0.061, 0.077, 0.011, 0.45)
      // A second resonant track curls up, then drops away from the listener.
      const start = (0.036 * rate) | 0
      let phi = 0
      for (let i = start; i < out.length; i++) {
        const t = (i - start) / rate
        const hz =
          307 + 1280 * exp(-t * 12) + [648, 820, 1032][version] * sin(t * (65 + version * 6)) * exp(-t * 8)
        phi += (tau * hz) / rate
        out[i] += 1.32 * (1 - exp(-t * 120)) * exp(-t * 9.8) * sin(phi + 0.42 * sin(phi * 0.436))
      }
      jet(0.015, 0.67, 4900, 225, 0.07, 0.098, 0.005, 8)
      plate(0.017, 0.14, 737, 0.062, 0.64)
      break
    }
    case 'breech':
      plate(0, 0.72, 286 * tune, 0.064, 0.82)
      jet(0, 1.1, 12800, 728, 0.013, 0.036, 0.0006, 10)
      jet(0.047, 0.63, 9330, 1374, 0.023, 0.046)
      sweep(0.044, 0.76, 422, 88, 0.013, 0.056, 0.001, 1.31)
      plate(0.058, 0.31, 191, 0.12, 0.91)
      break
    case 'tube':
      jet(0.003, 1.11, 6200, 152, 0.066, 0.28, 0.008, 10)
      plate(0.01, 0.34, 136, 0.31, 0.58)
      sweep(0.037, 1.22, 211, 39, 0.058, 0.37, 0.018)
      sweep(0.052, 0.71, 108, 34, 0.16, 0.21, 0.02, 0.74)
      sweep(0.062, 0.52, 325, 1105, 0.19, 0.21, 0.052, 1.4, 0.635)
      jet(0.097, 0.73, 1550, 131, 0.116, 0.22, 0.022, 6)
      break
    case 'ion':
      jet(0.01, 0.69, 380, 2150, 0.44, 0.74, 0.31, 6)
      for (const f of [58, 89, 123, 291]) sweep(0.005, 0.38, f, f * 3.92, 0.92, 1.24, 0.37, 1.14, 1.502)
      break
    case 'plasma':
      jet(0, 1.09, 546, 3054, 0.61, 1.07, 0.18, 10)
      jet(0.57, 0.93, 1050, 6420, 0.48, 0.56, 0.27, 8)
      sweep(0, 0.37, 149, 342, 0.51, 0.86, 0.161, 2.15, 0.49)
      sweep(0.02, 0.29, 633 * tune, 1053, 0.69, 0.86, 0.15, 1.73, 0.31)
      sweep(0.015, 0.39, 63, 118, 0.68, 0.87, 0.18)
      for (let i = 0; i < 7; i++)
        sweep(0.24 + 0.102 * i, 0.21, 335 + rand() * 1275, 152 + rand() * 196, 0.16, 0.111, 0.036, 0.64)
      break
    case 'pass':
      jet(0, 1.29, 5800, 310, 0.16, 0.145, 0.012, 9)
      sweep(0.003, 0.57, 1960, 157, 0.135, 0.12, 0.01, 1.17, 0.67)
      sweep(0, 0.81, 321, 39, 0.098, 0.18, 0.007)
      break
    case 'cell':
      jet(0, 1.35, 9800, 532, 0.036, 0.125, 0.001, 5)
      sweep(0.012, 0.92, 175, 52, 0.036, 0.175, 0.007)
      for (const m of [1, 1.34, 2.41, 3.63]) {
        const f = m * 279 * tune
        sweep(0.005 * m, 0.42 / Math.sqrt(m), f * 2.52, f, 0.044, 0.24, 0.003, 1.42, 0.71)
      }
      jet(0.068, 0.92, 162, 645, 0.11, 0.17, 0.014)
      break
    case 'shear':
      // The initial shearing edge precedes the slow pressure front.
      jet(0, 1.45, 12800, 148, 0.033, 0.24, 0.0006, 11)
      jet(0.032, 1, 2306, 202, 0.15, 0.25, 0.004, 10)
      plate(0.006, 0.48, 206 * tune, 0.19, 0.46)
      sweep(0.006, 0.44, 1009, 168, 0.153, 0.133, 0.006, 2.56, 0.48)
      for (let i = 0; i < 8; i++) jet(0.06 + rand() * 0.41, 0.62, 9000, 575, 0.021, 0.05, 0.001, 7)
      break
    case 'crush':
      jet(0, 1.32, 942, 66, 0.134, 0.43, 0.013, 9)
      sweep(0.003, 1.17, 108, 38 * tune, 0.064, 0.43, 0.012, 0.28)
      sweep(0.036, 0.7, 78, 32, 0.21, 0.5, 0.026, 0.22)
      jet(0.133, 1.28, 221, 47, 0.16, 0.48, 0.04, 5)
      sweep(0.21, 0.58, 83, 43, 0.29, 0.31, 0.047, 0.78)
      break
    case 'splinter':
      for (let i = 0; i < 6; i++) {
        const d = 0.008 + i * 0.051 * rand()
        jet(d, 0.74, 10600, 2102, 0.004, 0.012, 0.0004, 7)
        plate(d, 0.23, 236 + 349 * rand(), 0.109, 0.89)
      }
      break
    case 'conduit':
      plate(0.003, 0.42, 77 * tune, 0.31, 0.84)
      jet(0.028, 0.9, 385, 178, 0.16, 0.31, 0.014, 11)
      sweep(0.024, 0.92, 92, 53, 0.23, 0.3, 0.039, 1.31, 1.492)
      for (let i = 0; i < 8; i++) {
        const d = 0.062 + i * (0.038 + rand() * 0.041)
        jet(d, 0.5, 3600, 319, 0.018, 0.043, 0.001, 6)
        plate(d, 0.16, 82 + 178 * rand(), 0.107, 0.86)
      }
      break
    case 'arc':
      for (let i = 0; i < 15; i++) {
        const d = rand() ** 2 * 0.44
        jet(d, 0.68, 11000, 1837, 0.004, 0.012, 0.0003, 8)
        sweep(d, 0.32, 1429 * tune, 96, 0.018, 0.018, 0.0003, 3.35, 0.72)
      }
      break
    case 'field':
    case 'shroud': {
      const down = name === 'shroud'
      for (const f of [104, 155, 242, 493]) {
        sweep(0, 0.31, down ? f * 2.63 : f * 0.51, down ? f * 0.28 : f * 1.69, 0.53, 0.64, 0.095, 1.66, 0.711)
      }
      jet(0, 1.12, down ? 2450 : 272, down ? 185 : 2187, 0.31, 0.59, 0.131, 5)
      break
    }
    case 'turbine':
      jet(0, 0.87, 137, 532, 0.27, 0.43, 0.1, 5)
      for (const f of [52, 77, 107]) sweep(0.01, 0.54, f, f * 1.68, 0.22, 0.51, 0.097, 0.86, 1.98)
      break
    case 'compressor':
      jet(0.001, 1.34, 2307, 481, 0.077, 0.155, 0.015, 7)
      plate(0.006, 0.18, 146, 0.166, 0.78)
      break
    case 'klaxon':
      // One mechanical warning swell, with beating partials.
      for (const f of [137, 141, 275, 413]) sweep(0.005, 0.29, f * 0.68, f, 0.109, 0.39, 0.11, 0.55, 1.97)
      jet(0.001, 0.32, 586, 143, 0.19, 0.32, 0.02)
      break
    case 'switch':
      jet(0.001, 0.95, 4530, 748, 0.008, 0.022, 0.001)
      plate(0.011, 0.26, 182 * tune, 0.058, 0.72)
  }
  // Mild transient saturation at source, independent of playback gain.
  let energy = 0
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(1.05 * out[i]) * Math.min(1, i / 12, (out.length - 1 - i) / 1000)
    energy += out[i] * out[i]
  }
  const norm = Math.min(1, 0.28 / Math.sqrt(energy / out.length))
  for (let i = 0; i < out.length; i++) out[i] *= norm
  return buffer
}

export function sample(ctx, name, version = 0) {
  let bank = cache.get(ctx)
  if (!bank) cache.set(ctx, (bank = new Map()))
  const key = name + version
  if (!bank.has(key)) bank.set(key, build(ctx, name, version))
  return bank.get(key)
}

// Generate in small slices during the approach. A direct jump or a late
// unmute can always synthesize a missing sound synchronously.
export function warmFoley(ctx) {
  if (!ctx || cache.get(ctx)?.warming) return
  sample(ctx, 'switch')
  cache.get(ctx).warming = true
  const queue = []
  for (const name of Object.keys(duration)) {
    for (let v = 0; v < 3; v++) queue.push([name, v])
  }
  const next = () => {
    if (!queue.length || ctx.state === 'closed') return
    sample(ctx, ...queue.shift())
    setTimeout(next, 65)
  }
  next()
}
