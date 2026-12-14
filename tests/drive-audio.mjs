// Source-only render. No audio input devices or runtime recording APIs.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { impulse, exitHit, drop, cruise } from '../src/course.js'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const dir = 'public/sound/v03/'
const lengths = {
  'warp-flex': 9.24,
  bridge: 32,
  quiet: 32,
  engage: 1.54,
  abort: 1.92,
  select: 0.88,
  route: 0.88,
  cancel: 0.88,
  confirm: 0.88,
  scan: 1.86,
}
const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
assert.equal(
  sha('scripts/drive/bridge03.py'),
  'd00f659f886cfebaefa0cfa8d5dc478f372eb90a978ff35cf361fb59ccc95210',
)
assert.equal(
  sha('scripts/drive/hull04.py'),
  '881aae5b3c623443548c5aae643ccdfa11fc57b14e3aed4c26a46c74d75cbef9',
)
assert.equal(sha(dir + 'warp-flex.wav'), 'c9248131570497cc1427dc69921abc2862c826a0abb73a9962664cff38436aee')
assert.equal(sha(dir + 'bridge.wav'), '047c86ed326954ee5cf72e20fe07d9ee4cbf24ef58f542ca7c82ca1a9b22c149')
assert.deepEqual(
  readdirSync(dir).sort(),
  Object.keys(lengths)
    .map((n) => n + '.wav')
    .sort(),
)
for (const [name, length] of Object.entries(lengths)) {
  const bytes = readFileSync(dir + name + '.wav')
  assert.equal(bytes.length, 44 + 6 * Math.round(48000 * length))
  assert.equal(bytes.readUInt16LE(20), 1)
  assert.equal(bytes.readUInt16LE(22), 2)
  assert.equal(bytes.readUInt32LE(24), 48000)
  assert.equal(bytes.readUInt16LE(34), 24)
}
const server = await createServer({
  server: { host: '127.0.0.1', port: 5232, hmr: false },
  logLevel: 'error',
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  await server.listen()
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + 'THREE-LICENSE.txt')
  // All routes must preserve both hits exactly, including the complete hull
  // groan and the audio tail. Check the join at both common device rates.
  await page.evaluate(async () => {
    const { prepareSound, extendCruise } = await import('/src/drive-audio.js')
    const { transitDelay, systems } = await import('/src/course.js')
    const delays = new Set(systems.flatMap((_, i) => systems.map((_, j) => transitDelay(i, j))))
    for (const rate of [44100, 48000]) {
      const ctx = new OfflineAudioContext(2, rate, rate)
      const original = (await prepareSound(ctx)).find((b) => Math.abs(b.duration - 9.24) < 0.001)
      for (const extra of delays) {
        const extended = extendCruise(ctx, original, extra)
        const added = Math.round(extra * rate)
        if (extended.length !== original.length + added) throw Error('Wrong transit length')
        for (let k = 0; k < 2; k++) {
          const a = original.getChannelData(k)
          const b = extended.getChannelData(k)
          for (let i = 0; i < a.length; i++) {
            if (i < 4.89 * rate && a[i] !== b[i]) throw Error('Ignition shifted')
            if (i > 5.03 * rate && a[i] !== b[i + added]) throw Error('Exit shifted')
          }
          for (let i = Math.floor(rate * 4.88); i < 5.04 * rate + added; i++) {
            if (!(Math.abs(b[i]) < 1 && Math.abs(b[i] - b[i - 1]) < 0.24)) throw Error('Cruise join')
          }
        }
      }
    }
  })
  console.log('All route audio lengths, splices and both impacts passed')
  // Compare the actual output with each decoded loop before and after live
  // switches, across the wrap point and after reversing an in-flight fade.
  const phase = await page.evaluate(async () => {
    const { bridgeBed, prepareSound } = await import('/src/drive-audio.js')
    const rate = 48000
    const ctx = new OfflineAudioContext(2, 38 * rate, rate)
    const loops = (await prepareSound(ctx)).filter((b) => b.duration === 32)
    const room = bridgeBed(ctx, ctx.destination)
    const changes = [
      [4, true],
      [11, false],
      [11.4, true],
      [20, false],
      [30, true],
      [34, false],
    ]
    const pauses = changes.map(([at]) => ctx.suspend(at))
    await Promise.resolve()
    const finished = ctx.startRendering()
    for (const [i, [, night]] of changes.entries()) {
      await pauses[i]
      room.setNight(night)
      await ctx.resume()
    }
    const mix = await finished
    let error = 0,
      slope = 0,
      fadeError = 0
    for (let ch = 0; ch < 2; ch++) {
      const [day, night] = loops.map((b) => b.getChannelData(ch))
      const actual = mix.getChannelData(ch)
      for (let i = rate; i < actual.length; i++) {
        const t = i / rate,
          j = i % day.length
        slope = Math.max(slope, Math.abs(actual[i] - actual[i - 1]))
        if (t >= 4 && t < 5.2) {
          const a = (((t - 4) / 1.2) * Math.PI) / 2
          fadeError = Math.max(fadeError, Math.abs(actual[i] - day[j] * Math.cos(a) - night[j] * Math.sin(a)))
        }
        if (changes.some(([v]) => t >= v - 0.01 && t < v + 1.21)) continue
        const quiet = (t > 4 && t < 20) || (t > 30 && t < 34)
        error = Math.max(error, Math.abs(actual[i] - (quiet ? night : day)[j]))
      }
    }
    return { error, fadeError, slope, loops: loops.length }
  })
  console.log('Watch transport', phase)
  assert.equal(phase.loops, 2)
  assert(phase.error < 0.000001 && phase.fadeError < 0.001 && phase.slope < 0.05)
  const dest = process.env.OUT
  if (dest) mkdirSync(dest, { recursive: true })
  for (const [name, rate, offset, cancelAt] of [
    ['full', 48000, 0],
    ['ambient', 48000, 0],
    ['night', 48000, 0],
    ['cold', 44100, 0],
    ['late', 48000, cruise + 0.07],
    ['arrival', 48000, exitHit + 0.4],
    ['tail', 48000, exitHit + 2.11],
    ['earlyCancel', 48000, 0, 0.65],
    ['cancel', 48000, 0, cruise + 0.25],
    ['nearExit', 44100, 0, drop - 0.02],
    ['justBefore', 48000, 0, impulse - 0.054],
    ['atHit', 48000, 0, impulse + 0.006],
  ]) {
    const info = await page.evaluate(
      async ({ name, rate, offset, cancelAt }) => {
        const {
          prepareSound,
          airBuffer,
          bridgeBed,
          interaction,
          scheduleDrive,
          abortDrive,
          duckAmbience,
          restoreAmbience,
        } = await import('/src/drive-audio.js')
        const { impulse, exitHit, duration, cruise, drop } = await import('/src/course.js')
        const ambience = name === 'ambient' || name === 'night'
        const ctx = new OfflineAudioContext(2, rate * (ambience ? 32 : Math.ceil(duration + 4.5)), rate)
        const air = airBuffer(ctx)
        const master = ctx.createGain(),
          bed = ctx.createGain()
        master.gain.value = 0.8
        master.connect(ctx.destination)
        bed.connect(master)
        const clips = await prepareSound(ctx)
        if (!clips.every(Boolean)) throw Error('Sound asset unavailable')
        bridgeBed(ctx, bed, name === 'night')
        let fade
        const start = 2.5
        if (ambience) {
          master.gain.setValueAtTime(0, 0)
          master.gain.linearRampToValueAtTime(0.8, 0.55)
          master.gain.setValueAtTime(0.8, 31.08)
          master.gain.linearRampToValueAtTime(0, 32)
        } else {
          interaction(ctx, bed, air, 'sit', 0.51)
          interaction(ctx, bed, air, 'route', 1.46)
          duckAmbience(bed.gain, start, offset)
          fade = scheduleDrive(ctx, master, start, offset)
        }
        await Promise.resolve()
        const paused = cancelAt && ctx.suspend(start + cancelAt)
        const rendering = ctx.startRendering()
        if (paused) {
          await paused
          abortDrive(ctx, master, fade, ctx.currentTime - start)
          restoreAmbience(bed.gain, ctx.currentTime)
          await Promise.resolve()
          await ctx.resume()
        }
        const signal = await rendering
        const L = signal.getChannelData(0),
          R = signal.getChannelData(1)
        const data = new Float32Array(L.length * 2)
        const db = (v) => Math.round(200 * Math.log10(Math.max(v, 1e-8))) / 10
        let peak = 0,
          peakTime = 0,
          slope = 0,
          tail = 0
        for (let i = 0; i < L.length; i++) {
          data[i * 2] = L[i]
          data[i * 2 + 1] = R[i]
          const p = Math.max(Math.abs(L[i]), Math.abs(R[i]))
          if (p > peak) {
            peak = p
            peakTime = i / rate - start
          }
          if (i > 0) slope = Math.max(slope, Math.abs(L[i] - L[i - 1]), Math.abs(R[i] - R[i - 1]))
          if (i > rate * (start + duration + 0.5)) tail = Math.max(p, tail)
        }
        const ranges = [
          [-2.4, -2.1],
          [-1.95, -1.69],
          [-1.04, -0.86],
          [0, 0.12],
          [0.5, 1.19],
          [impulse, impulse + 0.24],
          [impulse + 0.14, impulse + 0.58],
          [cruise + 0.58, drop - 0.24],
          [exitHit, exitHit + 0.22],
          [exitHit + 0.35, duration - 0.88],
          [duration + 0.87, duration + 1.82],
        ]
        const bands = ranges.map(([a, b]) => {
          let power = 0,
            width = 0,
            n = 0
          for (let i = Math.round((start + a) * rate); i < (start + b) * rate; i++) {
            power += (L[i] ** 2 + R[i] ** 2) * 0.5
            width += ((L[i] - R[i]) * 0.5) ** 2
            n++
          }
          return [db(Math.sqrt(power / n)), db(Math.sqrt(width / n))]
        })
        // The loudest portion of the v03 exit follows the initial edge by
        // 400 ms. Compare samples to the dry master at the designed offset,
        // including a late join, independent of where the loudest peak falls.
        const dry = clips.find((b) => Math.abs(b.duration - 9.24) < 0.001)
        const match = []
        if (!ambience && !cancelAt) {
          const { mixStart } = await import('/src/course.js')
          for (const time of [impulse, exitHit, exitHit + 0.47]) {
            if (time < offset) continue
            const sample = Math.round((time - mixStart) * rate)
            const pos = Math.round((start + time - offset) * rate)
            let difference = 0,
              power = 0
            for (let ch = 0; ch < 2; ch++) {
              const raw = dry.getChannelData(ch)
              const rendered = signal.getChannelData(ch)
              for (let i = 0; i < rate * 0.26; i++) {
                const expected = raw[sample + i] * 0.8
                power += expected * expected
                difference += (expected - rendered[pos + i]) ** 2
              }
            }
            match.push(db(Math.sqrt(difference / power)))
          }
        }
        window.samples = new Uint8Array(data.buffer)
        return {
          peak: db(peak),
          peakTime: +peakTime.toFixed(3),
          tail: db(tail),
          slope: +slope.toFixed(3),
          bands,
          size: data.byteLength,
          finite: data.every(Number.isFinite),
          match,
        }
      },
      { name, rate, offset, cancelAt },
    )
    console.log(name, JSON.stringify(info))
    assert(
      info.match.every((v) => v < -20),
      name + ' dry track mismatch ' + info.match,
    )
    assert(info.finite && info.peak < -2.5 && info.tail < -12)
    if (!['ambient', 'night'].includes(name) && !offset && !cancelAt) {
      // The ambient mix can favor either of the two transients. Compare
      // the dry wave above for sample sync, and check the strongest hit here.
      assert([0.043, 0.127].some((dt) => Math.abs(info.peakTime - (impulse + dt)) < 0.016))
      assert(info.bands[8][0] > info.bands[7][0] + 3)
      assert(info.bands[3][0] > info.bands[0][0] + 2)
      assert(info.bands[5][0] > info.bands[7][0] + 4)
      assert(info.bands[6][1] > info.bands[0][1] + 5)
    }
    if (offset) {
      assert(info.bands[0][0] < -28)
      if (offset < exitHit) assert(Math.abs(info.peakTime + offset - exitHit - 0.401) < 0.01)
      if (name === 'tail') assert(info.peak < -12)
    }
    if (cancelAt) {
      assert(info.slope < 0.46)
      assert(info.bands[10][0] < -27)
      if (cancelAt < 1) assert(info.peak < -9 && info.bands[5][0] < -26)
      if (cancelAt < impulse) assert(info.bands[5][0] < -18)
      assert(info.bands[8][0] < -24)
    }
    if (dest && ['full', 'ambient', 'night', 'cancel'].includes(name)) {
      const blocks = []
      for (let i = 0; i < info.size; i += 240000) {
        const b = await page.evaluate((i) => {
          const part = window.samples.subarray(i, i + 240000)
          let s = ''
          for (let j = 0; j < part.length; j += 24000)
            s += String.fromCharCode(...part.subarray(j, j + 24000))
          return btoa(s)
        }, i)
        blocks.push(Buffer.from(b, 'base64'))
      }
      const h = Buffer.alloc(44)
      h.write('RIFF')
      h.writeUInt32LE(36 + info.size, 4)
      h.write('WAVEfmt ', 8)
      h.writeUInt32LE(16, 16)
      h.writeUInt16LE(3, 20)
      h.writeUInt16LE(2, 22)
      h.writeUInt32LE(rate, 24)
      h.writeUInt32LE(rate * 8, 28)
      h.writeUInt16LE(8, 32)
      h.writeUInt16LE(32, 34)
      h.write('data', 36)
      h.writeUInt32LE(info.size, 40)
      writeFileSync(
        dest +
          (name === 'full'
            ? '/Drive.wav'
            : name === 'ambient'
              ? '/Bridge.wav'
              : name === 'night'
                ? '/Night.wav'
                : '/Cancel.wav'),
        Buffer.concat([h, ...blocks]),
      )
    }
  }
} finally {
  await browser.close()
  await server.close()
}
