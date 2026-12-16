import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const server = await createServer({
  server: { host: '127.0.0.1', port: 5249, hmr: false },
  logLevel: 'error',
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  await server.listen()
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + 'THREE-LICENSE.txt')
  for (const rate of [44100, 48000]) {
    const stats = await page.evaluate(async (rate) => {
      const { combatMix } = await import('/src/combat/audio.js')
      const { airBuffer, bridgeBed, prepareSound } = await import('/src/drive-audio.js')
      const { encounter } = await import('/src/combat/encounter.js')
      const ctx = new OfflineAudioContext(2, rate * 42, rate)
      const air = airBuffer(ctx)
      const gain = ctx.createGain()
      gain.gain.value = 0.8
      gain.connect(ctx.destination)
      await prepareSound(ctx)
      const bed = bridgeBed(ctx, gain)
      bed.cabin.gain.setValueAtTime(0, 38)
      const mix = combatMix(ctx, gain, air)
      const seen = new Set()
      const {
        advance,
        order,
        state: s,
      } = encounter(0.3, (e) => {
        seen.add(e.kind)
        mix.play(e, e.born)
      })
      mix.play({ kind: 'alert' }, 0.1)
      for (let i = 0; i < 365; i++) {
        if (i === 42 || i === 185) order('torpedo')
        if (i === 112) order('boost')
        advance(0.1, { fire: i > 17 && i < 197, forward: i < 5 ? 1 : 0 })
      }
      mix.play({ kind: 'victory' }, 37.85)
      const muted = ctx.suspend(38.3).then(() => {
        mix.fade()
        return ctx.resume()
      })
      const buffer = await ctx.startRendering()
      await muted
      const L = buffer.getChannelData(0),
        R = buffer.getChannelData(1)
      let max = 0,
        sq = 0,
        silence = 0,
        stereo = 0
      for (let i = 0; i < L.length; i++) {
        const v = Math.max(Math.abs(L[i]), Math.abs(R[i]))
        max = Math.max(max, v)
        if (i >= 39 * rate) silence = Math.max(silence, v)
        sq += L[i] * L[i] + R[i] * R[i]
        stereo += Math.abs(L[i] - R[i])
      }
      return {
        max,
        rms: Math.sqrt(sq / (2 * L.length)),
        silence,
        stereo: stereo / L.length,
        events: [...seen],
        phase: s.phase,
      }
    }, rate)
    console.log(rate, stats)
    assert(stats.max < 0.99 && stats.rms > 0.015 && stats.rms < 0.25)
    assert(stats.silence < 0.0001 && stats.stereo > 0.001)
    for (const k of [
      'impulse',
      'phaser',
      'strike',
      'plasma',
      'shield',
      'boost',
      'cloak',
      'lock',
      'heavy',
      'torpedo',
      'breach',
    ])
      assert(stats.events.includes(k), k)
  }
} finally {
  await browser.close()
  await server.close()
}
