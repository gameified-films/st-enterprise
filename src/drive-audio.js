// Both the live game and offline tests play these same pre-rendered buffers.
import { mixStart, impulse, duration } from './course.js'

export function airBuffer(ctx, seed = 6321) {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * 5.21), ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const data = buffer.getChannelData(i)
    for (let j = 0; j < data.length; j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      data[j] = seed / 2147483648 - 1
    }
  }
  return buffer
}
function gain(ctx, dest, value) {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(dest)
  return node
}

// Events are relative to the drive clock. A user can unmute halfway through
// without hearing a second launch attack or starting the pitch ramp again.
function envelope(param, points, origin, now, exponential = false) {
  const elapsed = now - origin
  let [time, level] = points[0]
  for (const [end, value] of points.slice(1)) {
    if (end > elapsed) {
      if (time < elapsed) {
        const u = (elapsed - time) / (end - time)
        level = exponential ? level * (value / level) ** u : level + (value - level) * u
        time = elapsed
      }
      param.setValueAtTime(level, Math.max(now, origin + time))
      if (exponential) param.exponentialRampToValueAtTime(value, origin + end)
      else param.linearRampToValueAtTime(value, origin + end)
    }
    time = end
    level = value
  }
}

// Each event has an isolated output fader. One shared short early-reflection
// path lends weight to small transients without blurring the centered impact.
export function instrument(ctx, dest, air, start, offset = 0) {
  const bus = gain(ctx, dest, 1)
  const origin = start - offset
  const sources = []
  // Ease in only when joining a flight already in progress.
  if (offset > 0) {
    bus.gain.setValueAtTime(0, start)
    bus.gain.linearRampToValueAtTime(1, start + 0.063)
  }
  let early
  function excite({
    at,
    duration: len,
    level,
    amp,
    pitch,
    pan = 0,
    wave = 'sine',
    filter = 'bandpass',
    q = 1,
    drift,
    room = 0,
    noiseOffset = 0.17,
  }) {
    const when = Math.max(start, origin + at),
      end = origin + at + len
    if (end <= when) return
    const env = gain(ctx, bus, 0)
    const clock = origin + at
    envelope(
      env.gain,
      amp.map(([u, v]) => [u * len, v * level]),
      clock,
      when,
    )
    const p = ctx.createStereoPanner()
    if (Array.isArray(pan))
      envelope(
        p.pan,
        pan.map(([u, v]) => [u * len, v]),
        clock,
        when,
      )
    else p.pan.value = pan
    p.connect(env)
    if (room) {
      if (!early) {
        early = ctx.createGain()
        for (const [lag, side, amt] of [
          [0.027, -0.76, 0.36],
          [0.049, 0.83, 0.26],
          [0.091, -0.22, 0.13],
          [0.146, 0.48, 0.08],
        ]) {
          const delay = ctx.createDelay(0.2)
          delay.delayTime.value = lag
          const bounce = ctx.createStereoPanner()
          bounce.pan.value = side
          early
            .connect(delay)
            .connect(bounce)
            .connect(gain(ctx, bus, amt))
        }
      }
      env.connect(gain(ctx, early, room))
    }
    let src, pitchParam
    if (wave === 'air') {
      src = ctx.createBufferSource()
      src.buffer = air
      src.loop = true
      const band = ctx.createBiquadFilter()
      band.type = filter
      band.Q.value = q
      src.connect(band).connect(p)
      pitchParam = band.frequency
    } else {
      src = ctx.createOscillator()
      src.type = wave
      src.connect(p)
      pitchParam = src.frequency
    }
    envelope(
      pitchParam,
      pitch.map(([u, v]) => [u * len, v]),
      clock,
      when,
      true,
    )
    if (drift) {
      const lfo = ctx.createOscillator()
      lfo.frequency.value = drift[0]
      lfo.connect(gain(ctx, pitchParam, drift[1]))
      lfo.start(when)
      lfo.stop(end)
      sources.push(lfo)
    }
    if (wave === 'air') src.start(when, (noiseOffset + when - clock) % air.duration)
    else src.start(when)
    src.stop(end)
    sources.push(src)
  }
  function fade(seconds = 0.085) {
    const now = ctx.currentTime
    const current = bus.gain.value
    bus.gain.cancelScheduledValues(now)
    bus.gain.setValueAtTime(current, now)
    bus.gain.linearRampToValueAtTime(0, now + seconds)
    for (const node of sources) node.stop(now + seconds + 0.01)
    if (!seconds) bus.disconnect()
  }
  return { excite, fade }
}
const tap = [
  [0, 0],
  [0.075, 1],
  [0.26, 0.44],
  [0.62, 0.08],
  [1, 0],
]
function latch(play, at, level, side) {
  play({
    wave: 'air',
    at,
    duration: 0.045,
    level: level * 0.93,
    amp: tap,
    pitch: [
      [0, 3400],
      [1, 940],
    ],
    pan: side,
    room: 0.53,
  })
  play({
    at: at + 0.009,
    duration: 0.105,
    level,
    amp: tap,
    pitch: [
      [0, 235],
      [0.23, 131],
      [1, 98],
    ],
    pan: side,
  })
  play({
    at: at + 0.034,
    wave: 'air',
    duration: 0.076,
    level: level * 0.54,
    amp: tap,
    pitch: [
      [0, 1560],
      [1, 460],
    ],
    pan: -side,
    q: 2,
    room: 0.42,
  })
}

const cues = { select: 0.8, route: 0.74, cancel: 0.74, scan: 1 }
export function interaction(ctx, dest, air, kind, at = ctx.currentTime) {
  if (Object.hasOwn(cues, kind)) return playClip(ctx, dest, kind, at, cues[kind])
  if (kind !== 'sit' && kind !== 'rise') return
  const { excite: play, fade } = instrument(ctx, dest, air, at)
  const down = kind === 'sit'
  play({
    at: 0,
    wave: 'air',
    duration: 0.37,
    level: 0.145,
    amp: [
      [0, 0],
      [0.29, 1],
      [0.62, 0.69],
      [1, 0],
    ],
    pitch: down
      ? [
          [0, 650],
          [1, 152],
        ]
      : [
          [0, 237],
          [1, 683],
        ],
    q: 0.76,
    pan: -0.26,
  })
  play({
    at: 0.018,
    duration: 0.24,
    level: 0.035,
    amp: tap,
    pitch: down
      ? [
          [0, 104],
          [1, 60],
        ]
      : [
          [0, 71],
          [1, 106],
        ],
  })
  latch(play, down ? 0.165 : 0.058, 0.038, 0.27)
  return fade
}

// Use literal, versioned paths so offline builds can inline just these ten masters.
// The shorter cues and drive request first, ahead of the two long cabin loops.
const urls = {
  select: './sound/v03/select.wav',
  route: './sound/v03/route.wav',
  confirm: './sound/v03/confirm.wav',
  cancel: './sound/v03/cancel.wav',
  engage: './sound/v03/engage.wav',
  abort: './sound/v03/abort.wav',
  scan: './sound/v03/scan.wav',
  warp: './sound/v03/warp-flex.wav',
  bridge: './sound/v03/bridge.wav',
  quiet: './sound/v03/quiet.wav',
}
const names = Object.keys(urls)
const bytes = Object.fromEntries(
  names.map((name) => [
    name,
    fetch(urls[name])
      .then((res) => {
        if (!res.ok) throw new Error('Unavailable ' + name)
        return res.arrayBuffer()
      })
      .catch(() => null),
  ]),
)
const banks = new WeakMap()
function bank(ctx) {
  if (!banks.has(ctx)) {
    const entries = names.map((name) => [
      name,
      bytes[name].then((data) => data && ctx.decodeAudioData(data.slice(0))).catch(() => null),
    ])
    banks.set(ctx, Object.fromEntries(entries))
  }
  return banks.get(ctx)
}
export function prepareSound(ctx) {
  const decoded = bank(ctx)
  return Promise.all(Object.values(decoded))
}

// A late decode joins the transport at the current sample. Stopping a cue
// before its promise resolves also cancels future playback of the cue.
// Extend only the steady middle of the stereo bed. Equal-power overlaps
// keep both transients and the unaltered metal flex at their exact marks.
export function extendCruise(ctx, source, extra) {
  if (!extra) return source
  const rate = source.sampleRate
  const length = Math.round(extra * rate)
  const output = ctx.createBuffer(source.numberOfChannels, source.length + length, rate)
  const start = Math.round(rate * 3.62)
  const end = Math.round(rate * 5.02)
  const blend = Math.round(rate * 0.115)
  const hop = end - start - blend
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const src = source.getChannelData(ch), dst = output.getChannelData(ch)
    dst.set(src.subarray(0, end))
    for (let written = 0; written < length; written += hop) {
      const n = Math.min(hop, length - written)
      const at = end + written - blend
      for (let i = 0; i < blend; i++) {
        const phase = i * Math.PI / (2 * blend)
        dst[at + i] = dst[at + i] * Math.cos(phase) + src[end - blend - n + i] * Math.sin(phase)
      }
      dst.set(src.subarray(end - n, end), end + written)
    }
    dst.set(src.subarray(end), end + length)
  }
  return output
}
function playClip(ctx, dest, name, at, level, earliest = at, extra = 0) {
  let source, volume, stopped = false
  bank(ctx)[name].then((buffer) => {
    if (!buffer || stopped) return
    if (extra) buffer = extendCruise(ctx, buffer, extra)
    const start = Math.max(ctx.currentTime, earliest, at)
    const skip = start - at
    if (skip >= buffer.duration || (name !== 'warp' && skip > 0.08)) return
    const fade = skip > 0.007 ? 0.025 : 0
    volume = gain(ctx, dest, fade ? 0 : level)
    if (fade) {
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(level, start + fade)
    }
    source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(volume)
    source.start(start, skip)
    source.onended = () => volume.disconnect()
  })
  return (seconds = 0) => {
    if (stopped) return
    stopped = true
    if (!source) return
    const now = ctx.currentTime
    const here = volume.gain.value
    volume.gain.cancelScheduledValues(now)
    volume.gain.setValueAtTime(here, now)
    volume.gain.linearRampToValueAtTime(0, now + seconds)
    source.stop(now + seconds)
    if (!seconds) volume.disconnect()
  }
}

// The captain confirms immediately. The drive answers as the bank levels out.
// All three timestamps share the flight clock, even after a device interruption.
export function scheduleDrive(ctx, dest, at = ctx.currentTime, offset = 0, extra = 0) {
  const zero = at - offset
  const engageAt = mixStart - 1.004
  const confirm = offset < 0.04 && playClip(ctx, dest, 'confirm', zero, 0.8, at)
  const engage = offset < engageAt && playClip(ctx, dest, 'engage', zero + engageAt, 1)
  const warp = playClip(ctx, dest, 'warp', zero + mixStart, 1, at, extra)
  return (seconds) => {
    if (confirm) confirm(seconds)
    if (engage) engage(seconds)
    warp(seconds)
  }
}

export function abortDrive(ctx, dest, stop, elapsed) {
  // Release before the front, even if the pilot cancels just before ignition.
  const remaining = impulse - elapsed
  const seconds = remaining > 0 ? Math.min(0.12, remaining * 0.75) : 0.12
  stop?.(seconds)
  return playClip(ctx, dest, 'abort', ctx.currentTime + seconds * 0.72, 0.95)
}

export function duckAmbience(g, now, offset = 0, extra = 0) {
  // Keep the room audible during the turn. Leave space for the two impacts,
  // then restore the original level through the end of the drive tail.
  const points = [
    [0, g.value],
    [mixStart - 1.004, 1],
    [mixStart, 0.72],
    [mixStart + 1.57, 0.30],
    [mixStart + 2.28, 0.07],
    [mixStart + 2.53, 0.18],
    [mixStart + 4.83 + extra, 0.46],
    [mixStart + 5.45 + extra, 0.059],
    [mixStart + 6.73 + extra, 0.073],
    [mixStart + 7.49 + extra, 0.095],
    [mixStart + 8.44 + extra, 0.34],
    [duration + extra, 0.92],
  ]
  g.cancelScheduledValues(now)
  envelope(g, points, now - offset, now)
}

export function restoreAmbience(g, now) {
  const here = g.value
  g.cancelScheduledValues(now)
  g.setValueAtTime(here, now)
  g.setTargetAtTime(1, now, 0.18)
}

export function bridgeBed(ctx, master, night = false) {
  const cabin = gain(ctx, master, 1)
  const mixes = ['bridge', 'quiet']
  const buses = mixes.map(() => gain(ctx, cabin, 0))
  const faders = buses.map((bus) => bus.gain)
  const ready = [false, false]
  const epoch = ctx.currentTime
  let selected = -1
  function setNight(enabled) {
    night = enabled
    const target = Number(enabled)
    // Keep the existing watch audible until the requested loop is ready.
    const next = ready[target] ? target : 1 - target
    if (!ready[next] || next === selected) return
    const now = ctx.currentTime
    const initial = selected < 0
    selected = next
    const angle = Math.atan2(faders[1].value, faders[0].value)
    const radius = Math.hypot(faders[0].value, faders[1].value)
    // Sample an equal-power crossfade. Reversing it mid-fade starts at
    // the current gains, with no restart, pop or duplicate loop.
    for (const [i, g] of faders.entries()) {
      const current = g.value
      g.cancelScheduledValues(now)
      g.setValueAtTime(current, now)
      if (initial) {
        g.linearRampToValueAtTime(Number(i === next), now + 0.35)
        continue
      }
      for (let j = 1; j <= 24; j++) {
        const x = j / 24
        const a = angle + (next * Math.PI * 0.5 - angle) * x
        const scale = radius + (1 - radius) * x
        const level = j === 24 ? Number(i === next) : scale * (i ? Math.sin(a) : Math.cos(a))
        g.linearRampToValueAtTime(level, now + x * 1.2)
      }
    }
  }
  for (const [i, name] of mixes.entries()) {
    bank(ctx)[name].then((buffer) => {
      if (!buffer) return
      const loop = ctx.createBufferSource()
      loop.buffer = buffer
      loop.loop = true
      loop.loopEnd = 32
      loop.connect(buses[i])
      const now = ctx.currentTime
      loop.start(now, (now - epoch) % 32)
      ready[i] = true
      setNight(night)
    })
  }
  return { cabin, setNight }
}
