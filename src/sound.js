import { span, threshold } from './layout.js'
// Preload the musical cue. The audio graph starts on a user gesture.
let ctx,
  master,
  signal,
  requested = false
let chimeTimer,
  suspendTimer,
  gamePaused = false,
  resumeCue = false
export function pauseSound() {
  gamePaused = true
  resumeCue = !!arrival && !arrival.paused && !arrival.ended
  arrival?.pause()
  clearTimeout(chimeTimer)
  if (ctx && requested) ctx.suspend().catch(() => {})
}
export function resumeSound() {
  gamePaused = false
  if (requested) mix().catch(() => {})
  if (resumeCue && requested) arrival.play().catch(() => {})
  resumeCue = false
}
const ears = { x: 0, z: 4, yaw: 0 }
const stations = [
  [-4.7, -1.2],
  [4.7, -1.2],
  [-3.3, 3.9],
  [3.3, 3.9],
  [-0.98, -1.48],
  [0.98, -1.48],
]

function gain(level, destination) {
  const out = ctx.createGain()
  out.gain.value = level
  out.connect(destination)
  return out
}

function filter(source, type, frequency, q) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  source.connect(node)
  return node
}

function oscillator(hz, amount, destination) {
  const wave = ctx.createOscillator()
  wave.frequency.value = hz
  wave.connect(gain(amount, destination))
  wave.start()
  return wave
}

// Detuned drive harmonics are audible on headphones and small speakers.
// Each emitter breathes on a different cycle, without modulating the listener.
let cabin, airflow, arrival
export function prepareArrival() {
  arrival = new Audio()
  arrival.id = 'arrivalCue'
  document.body.appendChild(arrival)
  arrival.preload = 'auto'
  arrival.src = './arrival.m4a'
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !arrival.paused) stopArrival()
  })
}
export function playArrival() {
  if (!arrival) return
  arrival.currentTime = 0
  arrival.play().catch(() => {})
}
export function stopArrival() {
  arrival?.pause()
}

function machinery() {
  cabin = gain(1, master)
  const drive = gain(0.9, master)
  const filterSweep = ctx.createBiquadFilter()
  filterSweep.type = 'lowpass'
  filterSweep.frequency.value = 470
  filterSweep.Q.value = 1.1
  filterSweep.connect(drive)
  oscillator(0.048, 130, filterSweep.frequency)
  function voice(hz, amplitude, side, drift, rate, bus) {
    const pan = ctx.createStereoPanner()
    pan.pan.value = side
    pan.connect(bus)
    const level = gain(amplitude, pan)
    const tone = oscillator(hz, 1, level)
    oscillator(rate, drift, tone.frequency)
    oscillator(rate * 0.63, amplitude * 0.32, level.gain)
    return tone
  }
  voice(48.99, 0.036, 0, 0.14, 0.097, filterSweep)
  voice(73.46, 0.018, -0.31, 0.18, 0.069, filterSweep)
  voice(97.97, 0.018, 0.29, 0.22, 0.108, filterSweep)
  voice(98.29, 0.008, -0.36, 0.18, 0.059, filterSweep)
  const engine = voice(146.93, 0.009, 0.09, 0.47, 0.08, filterSweep)
  oscillator(48.99, 11, engine.frequency)
  voice(196.2, 0.0042, -0.48, 0.39, 0.127, filterSweep)
  // Quiet high, glassy partials moving across the room.
  for (const [i, hz] of [293.63, 392.34, 587.2, 881.18].entries()) {
    const air = gain(0.52, cabin)
    oscillator(0.029 + i * 0.006, 0.455, air.gain)
    const v = voice(
      hz,
      0.0048 / (1 + i * 0.51),
      i % 2 ? 0.62 : -0.62,
      0.57 + i * 0.26,
      0.116 + i * 0.019,
      air,
    )
    oscillator(0.32 + i * 0.092, 1.1, v.frequency)
  }
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 4.7), ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  airflow = buffer
  const air = ctx.createBufferSource()
  air.buffer = buffer
  air.loop = true
  const body = filter(air, 'highpass', 37, -3)
  filter(body, 'lowpass', 112, -3).connect(gain(0.235, master))
  const shimmer = filter(air, 'bandpass', 460, 15)
  shimmer.connect(gain(0.022, cabin))
  oscillator(0.073, 127, shimmer.frequency)
  air.start()
}
export function doorSound() {
  if (!ctx || !requested) return
  const now = ctx.currentTime
  const seal = ctx.createBufferSource()
  seal.buffer = airflow
  const filterNode = filter(seal, 'bandpass', 1750, 1.4)
  filterNode.frequency.exponentialRampToValueAtTime(290, now + 1.23)
  const env = gain(0, master)
  env.gain.setValueAtTime(0, now)
  env.gain.linearRampToValueAtTime(0.15, now + 0.22)
  env.gain.exponentialRampToValueAtTime(0.044, now + 0.96)
  env.gain.linearRampToValueAtTime(0, now + 1.25)
  filterNode.connect(env)
  seal.start(now, 0, 1.26)
  for (const [offset, start, end, amp, duration] of [
    [0, 832, 988, 0.035, 0.115],
    [0.12, 1200, 1320, 0.025, 0.13],
    [0.18, 118, 62, 0.046, 1.07],
    [1.18, 96, 42, 0.064, 0.17],
  ]) {
    const at = now + offset,
      tone = ctx.createOscillator()
    const g = gain(0, master)
    tone.frequency.setValueAtTime(start, at)
    tone.frequency.exponentialRampToValueAtTime(end, at + duration)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(amp, at + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    tone.connect(g)
    tone.start(at)
    tone.stop(at + duration)
  }
}

function positionSignal(immediate) {
  const dx = signal.x - ears.x,
    dz = signal.z - ears.z
  const distance = Math.hypot(dx, dz, 1)
  const right = dx * Math.cos(ears.yaw) - dz * Math.sin(ears.yaw)
  const pan = (0.89 * right) / distance
  const level = 1 / (1 + 0.15 * distance)
  if (immediate) {
    signal.pan.pan.value = pan
    signal.level.gain.value = level
  } else {
    signal.pan.pan.setTargetAtTime(pan, ctx.currentTime, 0.05)
    signal.level.gain.setTargetAtTime(level, ctx.currentTime, 0.05)
  }
}

let cabinTarget
export function audioPosition(camera, aperture = 1) {
  if (!requested || document.hidden) return
  const target = camera.position.z > threshold ? 0.16 + 0.84 * aperture : 1
  if (cabin && target !== cabinTarget) {
    cabin.gain.setTargetAtTime(target, ctx.currentTime, 0.28)
    cabinTarget = target
  }
  if (ears.x === camera.position.x && ears.z === camera.position.z && ears.yaw === camera.rotation.y) return
  ears.x = camera.position.x
  ears.z = camera.position.z
  ears.yaw = camera.rotation.y
  if (signal) positionSignal(false)
}

function chime() {
  if (!requested || document.hidden) return
  const [x, z] = stations[Math.floor(Math.random() * stations.length)].map((v) => v * span)
  const pan = ctx.createStereoPanner()
  const level = gain(0, master)
  pan.connect(level)
  signal = { x, z, pan, level }
  positionSignal(true)
  const pitch = [587.33, 659.26, 783.99, 987.77][Math.floor(Math.random() * 4)]
  const start = ctx.currentTime + 0.015
  let pending = 0
  function pulse(hz, offset, volume) {
    pending++
    const at = start + offset
    const wave = ctx.createOscillator()
    wave.frequency.setValueAtTime(hz * 1.048, at)
    wave.frequency.exponentialRampToValueAtTime(hz, at + 0.024)
    const envelope = gain(0, pan)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(volume, at + 0.007)
    envelope.gain.exponentialRampToValueAtTime(0.00001, at + 0.18)
    wave.connect(envelope)
    wave.start(at)
    wave.stop(at + 0.19)
    wave.onended = () => {
      if (--pending === 0) {
        pan.disconnect()
        level.disconnect()
        if (signal?.pan === pan) signal = null
      }
    }
  }
  pulse(pitch, 0, 0.025)
  pulse(pitch * 2.01, 0.002, 0.005)
  if (Math.random() < 0.65) pulse(pitch * 1.33, 0.122, 0.014)
  chimeTimer = setTimeout(chime, 6400 + Math.random() * 11800)
}

async function mix() {
  clearTimeout(chimeTimer)
  clearTimeout(suspendTimer)
  if (!ctx) return false
  if (gamePaused) return requested
  if (!requested || document.hidden) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.065)
    suspendTimer = setTimeout(() => {
      if (!requested || document.hidden) ctx.suspend().catch(() => {})
    }, 460)
    return false
  }
  await ctx.resume()
  if (gamePaused) return requested
  if (ctx.state !== 'running' || !requested || document.hidden) return false
  master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.19)
  clearTimeout(chimeTimer)
  chimeTimer = setTimeout(chime, 4100 + Math.random() * 3600)
  return true
}

export async function setAmbience(enabled) {
  requested = Boolean(enabled)
  if (!requested) {
    gamePaused = resumeCue = false
    stopArrival()
  }
  try {
    if (requested && !ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      ctx = new Context()
      master = gain(0, ctx.destination)
      machinery()
      document.addEventListener('visibilitychange', () => mix().catch(() => {}))
    }
    return await mix()
  } catch {
    requested = false
    return false
  }
}
