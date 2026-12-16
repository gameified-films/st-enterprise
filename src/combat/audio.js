import { instrument } from '../drive-audio.js'

// Synthesized in the game's existing stereo graph. No external files,
// network requests or second AudioContext. Keep a single stoppable mix so
// the last burst cannot leak across a rematch or into the opening.
export function combatMix(ctx, destination, air) {
  const bus = ctx.createGain()
  bus.gain.value = 0.83
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -13
  limiter.knee.value = 9
  limiter.ratio.value = 5
  limiter.attack.value = 0.003
  limiter.release.value = 0.24
  bus.connect(limiter).connect(destination)
  const hiss = [
    [0, 0],
    [0.04, 1],
    [0.22, 0.59],
    [0.57, 0.18],
    [1, 0],
  ]
  const ring = [
    [0, 0],
    [0.022, 1],
    [0.17, 0.67],
    [0.47, 0.18],
    [1, 0],
  ]
  const swell = [
    [0, 0],
    [0.32, 0.68],
    [0.64, 1],
    [0.87, 0.61],
    [1, 0],
  ]
  const ping = [
    [0, 0],
    [0.12, 1],
    [0.48, 0.83],
    [0.9, 0.24],
    [1, 0],
  ]
  function play(event, when = ctx.currentTime) {
    const { kind, point, side = 0, id = 0, heavy = false } = event
    const { excite } = instrument(ctx, bus, air, when)
    const pan = side * 0.39 || Math.max(-0.7, Math.min(0.7, (point?.x || 0) / 39))
    const variation = 1 + 0.041 * Math.sin(id * 83.625)
    function tone(
      at,
      duration,
      level,
      pitch,
      amp = ring,
      channel = pan,
      drift,
      wave = 'sine',
      room = 0.43,
      q = 1,
    ) {
      excite({
        at,
        duration,
        level,
        amp,
        pan: channel,
        drift,
        wave,
        room,
        q,
        noiseOffset: id * 0.312,
        pitch: pitch.map((hz, i) => [i / (pitch.length - 1), hz * variation]),
      })
    }
    function wind(at, duration, level, pitch, q = 0.9, channel = pan, amp = hiss) {
      tone(at, duration, level, pitch, amp, channel, null, 'air', 0.22, q)
    }
    if (kind === 'impulse') {
      // Broad low harmonics rise as the impulse engines pick up load.
      tone(0, 1.17, 0.065, [41, 67, 78, 82], swell, pan, [3, 11])
      tone(0, 0.93, 0.033, [93, 149, 153], swell, -pan, [7, 12])
      wind(0, 1.23, 0.23, [115, 228, 510, 190], 1.1, pan, swell)
    } else if (kind === 'phaser') {
      // An inharmonic pair sweeps in opposite directions over a bass chirp.
      const track = [
        [0, pan],
        [0.53, pan * 0.35],
        [1, 0],
      ]
      wind(0, 0.25, 0.18, [2400, 1190, 790], 1.56, track)
      tone(0, 0.23, 0.078, [1220, 654, 451, 319], ping, track, [52, 43], 'triangle')
      tone(0.006, 0.27, 0.049, [1819, 735, 578, 237], ring, track, [72, 114])
      tone(0, 0.34, 0.094, [192, 83, 61], ring, pan * 0.51)
      tone(0.015, 0.17, 0.033, [360, 920, 1470], ring, track)
    } else if (kind === 'torpedo') {
      tone(0, 0.66, 0.17, [232, 66, 40, 36], ring, 0)
      wind(0, 0.75, 0.41, [862, 550, 116], 0.55, 0)
      tone(
        0.054,
        0.68,
        0.088,
        [325, 780, 1052, 800],
        swell,
        [
          [0, 0],
          [1, 0.31],
        ],
        [19, 45],
        'triangle',
      )
      tone(0.148, 0.6, 0.042, [730, 916, 1050], ping, -0.33, [31, 40])
    } else if (kind === 'strike') {
      if (event.torp) {
        tone(0, 0.66, 0.097, [130, 49, 36])
        wind(0, 0.67, 0.24, [1090, 414, 228])
        if (event.shielded) tone(0.029, 0.29, 0.044, [987, 441, 833])
      }
    } else if (kind === 'charging') {
      tone(0, 1.25, 0.062, [88, 179, 307, 428], swell, pan, [7, 26])
      for (const offset of [0, 0.12, 0.24]) tone(offset, 0.16, 0.044, [524, 624], ping, pan)
    } else if (kind === 'disrupt') {
      wind(0, 0.86, 0.26, [2680, 1723, 564, 228], 1.4)
      tone(0, 1.08, 0.085, [516, 315, 92, 41], ring, pan, [22, 18], 'triangle')
      for (const f of [533, 799]) tone(0.14, 0.49, 0.036, [f, f], swell, -pan)
    } else if (kind === 'plasma' || kind === 'heavy') {
      for (let i = 0; i < (event.count || 1); i++) {
        const at = i * 0.23,
          d = heavy ? 1.4 : 1.12,
          a = heavy ? 0.114 : 0.064
        const direction = [
          [0, pan * 0.42],
          [1, i % 2 ? 0.5 : -0.5],
        ]
        wind(at, d, a * 1.37, [316, 730, 1520], 2.2, direction, swell)
        tone(at, d, a, [130, 226, 241, 495], swell, direction, [20, 44], 'triangle')
        tone(at, d, a * 0.47, [462, 342, 368, 794], swell, direction, [11, 13])
        if (heavy) tone(at, d, 0.125, [86, 40, 98], swell, 0, [16, 4])
      }
    } else if (kind === 'shield' || kind === 'boost') {
      const boost = kind === 'boost',
        d = boost ? 1.83 : 0.86
      const a = boost ? 0.108 : event.guarded ? 0.07 : 0.135
      tone(0.01, d, a, boost ? [120, 205, 277] : [202, 66, 44], ring, pan * 0.3)
      tone(0, d, a * 0.58, boost ? [242, 374, 554, 550] : [720, 379, 338, 316], ring, -pan, [18, 11])
      wind(0, d, a * 1.5, boost ? [205, 1960, 1180] : [2030, 483, 247], 1.24)
      for (const i of [0, 1, 2])
        tone(
          0.021 + 0.058 * i,
          d * 0.57,
          0.018,
          [1224 + i * 239, 772 + i * 188, 673 + i * 186],
          ring,
          (i - 1) * 0.52,
          [6, 18],
        )
    } else if (kind === 'breach' || kind === 'victory' || kind === 'defeat') {
      const big = kind !== 'breach'
      const d = big ? 2.8 : heavy ? 1.74 : 1.31
      const level = big ? 0.32 : 0.22
      tone(0, d, level, [168, 64, 42, 36, 29], ring, pan * 0.31, [11, 6])
      tone(0.04, d * 0.94, level * 0.59, [108, 53, 30], hiss, -pan * 0.45)
      wind(0, d, level * 2.8, [1475, 278, 148, 76], 0.58)
      wind(0.07, d, level * 1.65, [86, 210, 89], 0.65, -pan, swell)
      for (let i = 0; i < 7; i++) {
        const t = 0.05 + d * 0.51 * ((i * 0.3842 + id * 0.63) % 1)
        const freq = 205 + 133 * (i % 4)
        tone(t, 0.41, 0.028, [freq * 1.17, freq, freq * 0.87], ring, Math.sin(id * 2 + i) * 0.74, [17, 4])
        wind(t, 0.127, 0.125, [3200, 751], 0.74, Math.sin(id * 2 + i) * 0.74)
      }
      if (big) {
        for (let i = 0; i < 3; i++) {
          const f = kind === 'victory' ? [146.83, 220, 369.99][i] : [103.83, 155.56, 174.61][i]
          tone(1.16 + 0.17 * i, 1.54, 0.048, [f, f * 1.001], swell, (i - 1) * 0.36)
        }
      }
    } else if (kind === 'miss') {
      wind(0, 0.43, 0.29, [3720, 1031, 293], 0.88, [
        [0, 0],
        [1, pan < 0 ? -1 : 1],
      ])
    } else if (kind === 'cloak') {
      wind(
        0,
        1.98,
        0.19,
        [1300, 800, 162],
        1.53,
        [
          [0, 0.51],
          [1, -0.44],
        ],
        swell,
      )
      tone(0, 1.71, 0.079, [402, 195, 74], swell, -0.32, [7, 24])
      tone(0.04, 1.64, 0.075, [271, 112, 46], swell, 0.29, [17, 19])
    } else if (kind === 'alert') {
      for (const i of [0, 0.69]) {
        tone(i, 0.54, 0.082, [245, 407, 480, 290], ping, 0, [6, 3], 'triangle')
        tone(i, 0.52, 0.038, [491, 813, 959, 569], ping, 0.16, [6, 5])
        tone(i + 0.05, 0.61, 0.069, [121, 176, 111], swell, -0.14)
      }
    } else if (['hot', 'ready', 'lock', 'route'].includes(kind)) {
      const [f, g] = { hot: [412, 258], ready: [660, 882], lock: [740, 1109], route: [392, 659] }[kind]
      tone(0, 0.1, 0.047, [f, f], ping, 0)
      tone(0.094, 0.16, 0.04, [g, g], ping, 0.1)
    }
  }
  function fade() {
    if (ctx.state === 'suspended') bus.disconnect()
    else {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
      setTimeout(() => bus.disconnect(), 140)
    }
  }
  return { play, fade }
}
