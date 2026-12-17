import { sample } from './foley.js'

const clamp = (v) => Math.max(-0.96, Math.min(0.96, v))
// A common pressure bus, a high-frequency path through the glass, and a
// separate path for rattles conducted through the ship. Move the listener
// without restarting any voices. The compressor has headroom for ambience.
export function combatMix(ctx, destination) {
  const bus = ctx.createGain()
  const pressure = ctx.createGain(),
    outside = ctx.createGain(),
    room = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -2
  filter.frequency.value = 3500
  outside.connect(filter).connect(pressure)
  outside.gain.value = 0.84
  room.connect(bus)
  pressure.connect(bus)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 9
  limiter.ratio.value = 10
  limiter.attack.value = 0.0015
  limiter.release.value = 0.18
  // A bounded, smooth transfer above the compressor knee catches coincident
  // peaks, including when many physics ticks run in a single audio quantum.
  const guard = ctx.createWaveShaper()
  guard.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1
    return Math.abs(x) < 0.68 ? x : Math.sign(x) * (0.68 + 0.21 * Math.tanh((Math.abs(x) - 0.68) / 0.21))
  })
  bus.connect(limiter).connect(guard).connect(destination)

  // Asymmetric early returns and dark diffuse slap. No feedback loop to
  // survive a rematch or build up with a long held burst.
  for (const [d, gain, pan, hz] of [
    [0.019, 0.23, -0.89, 3400],
    [0.034, 0.24, 0.87, 2640],
    [0.077, 0.16, -0.61, 1720],
    [0.123, 0.14, 0.74, 1170],
    [0.181, 0.09, -0.82, 866],
  ]) {
    const tap = ctx.createDelay(0.3),
      returnGain = ctx.createGain(),
      p = ctx.createStereoPanner(),
      lp = ctx.createBiquadFilter()
    tap.delayTime.value = d
    returnGain.gain.value = gain
    p.pan.value = pan
    lp.frequency.value = hz
    outside.connect(tap).connect(lp).connect(p).connect(returnGain).connect(room)
  }
  let mode = 0
  function perspective(camera, when = ctx.currentTime) {
    if (mode === camera) return
    mode = camera
    const far = camera === 2
    room.gain.setTargetAtTime(camera ? 0.11 : 1, when, 0.072)
    outside.gain.setTargetAtTime(far ? 0.76 : camera ? 1 : 0.84, when, 0.073)
    filter.frequency.setTargetAtTime(far ? 8350 : camera ? 14200 : 3500, when, 0.066)
  }
  const voices = []
  const inbound = new Map()
  let stopped = false
  function play(event, when = ctx.currentTime) {
    if (stopped) return
    const { kind, point, id = 0, side = 0, heavy = false, shot } = event
    // From starboard the two ships trade fire across the stereo field.
    const cross = mode === 2 ? clamp((-(point?.z || 0) - 83) / 124) : 0
    const pan = clamp((point?.x || 0) / Math.max(31, -(point?.z || 0) * 0.42) + cross)
    let seed = (id + 3) * 257
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const variant = (id + Math.floor(random() * 3)) % 3
    const tune = 0.924 + random() * 0.154
    // Only retain the current overlaps. Scheduled events can be rendered
    // at absolute times in OfflineAudioContext using the same voice budget.
    for (let i = voices.length - 1; i >= 0; i--) {
      if (voices[i].until <= when) voices.splice(i, 1)
    }
    function voice(name, gain, pitch = 1, pos = pan, delay = 0, path = outside) {
      if (voices.length >= 52) return
      const at = when + delay
      const source = ctx.createBufferSource(),
        volume = ctx.createGain(),
        stereo = ctx.createStereoPanner()
      source.buffer = sample(ctx, name, variant)
      const speed = tune * pitch
      source.playbackRate.value = speed
      stereo.pan.value = clamp(pos)
      volume.gain.value = gain * (0.92 + 0.15 * random())
      source.connect(volume).connect(stereo).connect(path)
      source.start(at)
      const v = { until: at + source.buffer.duration / speed, source, volume, stereo }
      voices.push(v)
      return v
    }
    function passBy() {
      const d = shot?.duration || (heavy ? 1.6 : 1.25)
      const fly = voice('plasma', 1, 1, pan)
      if (!fly) return
      const rate = fly.source.playbackRate
      const level = heavy ? 0.38 : 0.255
      const end = clamp((shot?.point.x ?? -12) / 22)
      // Speed up on final approach. A miss crosses to the trailing side,
      // dropping in pitch as the closest point passes the observer.
      const r = (1.02 / d) * (heavy ? 0.81 : 1) * tune
      rate.setValueAtTime(0.83 * r, when)
      rate.linearRampToValueAtTime(1.18 * r, when + d * 0.76)
      rate.linearRampToValueAtTime(1.69 * r, when + d)
      fly.volume.gain.setValueAtTime(0.025, when)
      fly.volume.gain.linearRampToValueAtTime(level * 0.4, when + d * 0.67)
      fly.volume.gain.linearRampToValueAtTime(level, when + d)
      fly.volume.gain.linearRampToValueAtTime(0, when + d + 0.105)
      fly.stereo.pan.setValueAtTime(pan, when)
      fly.stereo.pan.linearRampToValueAtTime(end, when + d)
      fly.until = when + d + 0.13
      fly.source.stop(fly.until)
      if (shot) inbound.set(shot.id, fly)
    }
    if (shot && ['breach', 'shield', 'miss'].includes(kind)) inbound.delete(shot.id)
    if (['victory', 'defeat', 'retreat'].includes(kind)) {
      for (const v of inbound.values()) {
        v.volume.gain.cancelScheduledValues(when)
        v.volume.gain.setTargetAtTime(0, when, 0.039)
      }
      inbound.clear()
    }
    switch (kind) {
      case 'phaser':
        voice(
          'battery',
          0.34,
          [1.09, 0.94, 1.03][event.bank ?? 0],
          mode === 2 ? -0.35 : side * 0.65,
        )?.stereo.pan.setTargetAtTime(mode === 2 ? 0.51 : -side * 0.26, when + 0.036, 0.058)
        voice('breech', 0.153, 1.17, side * 0.87, 0.009, room)
        voice('battery', 0.086, 0.92, -side * 0.92, 0.057 + random() * 0.029)
        break
      case 'torpedo':
        voice('breech', 0.49, 0.65, -0.34, 0, room)
        voice('tube', 0.51, 1, 0, 0.047)
        voice('crush', 0.36, 1.13, 0.04, 0.079, pressure)
        voice('conduit', 0.245, 1.06, 0.68, 0.127, room)
        break
      case 'plasma':
      case 'heavy':
        voice('compressor', heavy ? 0.29 : 0.154, heavy ? 0.65 : 1.12)
        if (heavy) voice('tube', 0.25, 0.78, pan)
        passBy()
        break
      case 'miss': {
        const p = side || Math.sign(pan) || 1
        const fly = voice('pass', heavy ? 0.56 : 0.39, 1.21, p * 0.36)
        fly?.source.playbackRate.setTargetAtTime(0.44, when + 0.045, 0.086)
        fly?.stereo.pan.setTargetAtTime(p * 0.96, when, 0.056)
        voice('conduit', 0.116, 1.3, p * 0.78, 0.073, room)
        break
      }
      case 'strike':
        voice(
          event.shielded ? 'cell' : 'shear',
          event.torp ? 0.34 : 0.116,
          event.torp ? 0.82 : 1.3,
          pan,
          0.027,
        )
        if (event.torp) voice('crush', 0.28, 1.17, pan, 0.116)
        break
      case 'shield':
        voice('cell', event.guarded ? 0.31 : heavy ? 0.59 : 0.46, heavy ? 0.72 : 1)
        voice('conduit', event.guarded ? 0.15 : heavy ? 0.36 : 0.24, 1.24, pan, 0.062, room)
        if (heavy) voice('crush', 0.33, 1.08, pan * 0.42, 0.076, pressure)
        break
      case 'secondary': {
        const v = event.local ? 0.23 : 0.36
        voice('shear', v, 1.34)
        voice('crush', v * 0.79, 1.38, pan, 0.09)
        if (!event.local) voice('arc', 0.26, 1.06, -pan, 0.076, room)
        break
      }
      case 'breach':
      case 'defeat':
      case 'victory': {
        const inside = kind !== 'victory'
        const big = kind !== 'breach' || heavy
        const p = kind === 'defeat' ? 0 : pan
        voice('shear', 0.61, big ? 0.81 : 1, p)
        voice('crush', big ? 0.68 : 0.51, big ? 0.84 : 1, p * 0.35, 0.052, pressure)
        voice('splinter', 0.31, 1.04, p - 0.26, 0.044)
        voice('splinter', 0.24, 0.82, p + 0.38, 0.16)
        if (inside) {
          voice('conduit', 0.39, 0.81, p, 0.048, room)
          voice('arc', 0.33, 0.96, -p, 0.188 + random() * 0.137, room)
          voice('conduit', 0.23, 1.11, -p, 0.315, room)
        }
        // Momentary loss of upper frequencies after a severe blow. Leave
        // the low pressure and torn cabling audible through the dropout.
        if (big) {
          outside.gain.setTargetAtTime(0.11, when + 0.124, 0.026)
          outside.gain.setTargetAtTime(mode === 2 ? 0.76 : mode ? 1 : 0.84, when + 0.396, 0.193)
        }
        break
      }
      case 'impulse':
        voice('turbine', 0.214, 1, side * 0.44)
        break
      case 'charging':
        voice('ion', 0.21)
        break
      case 'disrupt':
        voice('arc', 0.37, 0.86)
        voice('field', 0.26, 0.76, pan, 0.08)
        break
      case 'cloak':
        voice('shroud', 0.216, 1, 0.67)?.stereo.pan.setTargetAtTime(-0.69, when, 0.55)
        break
      case 'boost':
        voice('field', 0.265, 1, 0.14)
        break
      case 'alert':
        voice('klaxon', 0.19, 1, 0, 0, room)
        break
      case 'hot':
        voice('compressor', 0.23, 0.89, -0.23, 0, room)
        break
      case 'ready':
      case 'lock':
      case 'route':
        voice('switch', 0.127, kind === 'lock' ? 0.71 : 1.24, 0.18, 0, room)
    }
  }
  function track(state) {
    if (!inbound.size) return
    for (const shot of state.incoming) {
      const voice = inbound.get(shot.id)
      if (!voice) continue
      const u = (state.time - shot.born) / shot.duration
      const x = shot.point.x + (shot.lock - state.x) * 1.42
      const pan = mode === 2 ? 0.51 - u * 0.95 : clamp(((1 - u) * shot.origin.x) / 84 + (u * x) / 31)
      voice.stereo.pan.cancelScheduledValues(ctx.currentTime)
      voice.stereo.pan.setTargetAtTime(pan, ctx.currentTime, 0.029)
    }
  }
  function fade() {
    stopped = true
    inbound.clear()
    if (ctx.state === 'suspended') bus.disconnect()
    else {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
      setTimeout(() => bus.disconnect(), 140)
    }
    for (const v of voices) v.source.stop(ctx.currentTime + 0.112)
    voices.length = 0
  }
  return { play, fade, perspective, track }
}
