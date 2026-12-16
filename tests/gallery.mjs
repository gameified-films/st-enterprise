// Exercise the packaged gallery, including native playback and the Safari blob path.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const recordings = JSON.parse(readFileSync('scripts/recordings.json', 'utf8'))
const files = readdirSync('build/films').filter((f) => f.endsWith('.mp4'))
assert.equal(files.length, 10)
const sizes = { wide: [1920, 864], square: [1080, 1080], portrait: [1080, 1920] }
for (const [local, { remote, sha256 }] of Object.entries(recordings)) {
  assert.ok(files.includes(remote))
  const data = readFileSync('build/films/' + remote)
  assert.equal(createHash('sha256').update(data).digest('hex'), sha256)
  assert.ok(
    data.indexOf('moov') > 0 && data.indexOf('moov') < data.indexOf('mdat'),
    local + ' must support fast start',
  )
}
const server = await preview({
  configFile: false,
  build: { outDir: 'build' },
  preview: { host: '127.0.0.1', port: 5238 },
  logLevel: 'error',
})
const base = server.resolvedUrls.local[0] + 'films/'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
const errors = []
try {
  for (const apple of [false, true]) {
    const page = await browser.newPage(
      apple
        ? {
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
            userAgent:
              'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
          }
        : { viewport: { width: 1440, height: 900 } },
    )
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.goto(base + '?format=portrait&cut=30')
    assert.equal(
      await page.locator('.active a').getAttribute('download'),
      recordings['portrait-30.mp4'].remote,
    )
    assert.equal(await page.locator('.variant').count(), files.length)
    await page.goto(base + '?format=square&cut=walk')
    assert.equal(
      await page.locator('.active a').getAttribute('download'),
      recordings['square-walk.mp4'].remote,
    )
    if (!apple) {
      for (const width of [
        320, 375, 428, 537, 538, 700, 825, 826, 870, 1024, 1170, 1171, 1280, 1440, 1920, 2560, 3840,
      ]) {
        await page.setViewportSize({ width, height: 844 })
        const clipped = await page.evaluate(() =>
          [...document.querySelectorAll('html,.row,.variant,button,a')]
            .filter(
              (el) =>
                el.scrollWidth > el.clientWidth + 2 || el.getBoundingClientRect().right > innerWidth + 1,
            )
            .map((el) => el.className || el.tagName),
        )
        assert.deepEqual(clipped, [], 'Viewport ' + width + ' clipped ' + clipped.join(', '))
      }
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    for (const [local, { remote }] of Object.entries(recordings)) {
      const [format, cut] = local.split('.')[0].split('-')
      const seconds = cut === 'walk' ? 30 : Number(cut)
      const link = page.locator('a[download="' + remote + '"]')
      assert.equal(await link.getAttribute('href'), remote)
      await link.locator('..').getByRole('button').click()
      await page.waitForFunction(
        ({ width, height, seconds, remote, apple }) => {
          const film = document.getElementById('film')
          return (
            film.readyState >= 2 &&
            film.videoWidth === width &&
            film.videoHeight === height &&
            Math.abs(film.duration - seconds) < 0.04 &&
            !film.error &&
            (apple
              ? window.firstLight.file()?.name === remote && film.src.startsWith('blob:')
              : film.currentSrc.endsWith(remote))
          )
        },
        { width: sizes[format][0], height: sizes[format][1], seconds, remote, apple },
      )
      // Safari requires a second tap if it had to fetch a blob before playing.
      if (await page.locator('video').evaluate((v) => v.paused))
        await link.locator('..').getByRole('button').click()
      await page.waitForFunction(() => document.querySelector('video').currentTime > 0.02)
      await page.locator('video').evaluate((v) => {
        v.pause()
        v.currentTime = v.duration - 0.35
      })
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return !v.seeking && v.readyState >= 2 && !v.error
      })
      assert.equal(await page.locator('#problem').isVisible(), false)
      assert.equal(new URL(page.url()).searchParams.get('cut'), cut)
      assert.equal(new URL(page.url()).searchParams.get('format'), format)
    }
    await page.close()
    console.log(
      files.length + ' recordings verified using ' +
        (apple ? 'the Apple blob playback path in Chromium' : 'direct MP4 playback'),
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
