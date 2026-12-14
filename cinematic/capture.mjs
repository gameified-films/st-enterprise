import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const [which = 'interior', ...sample] = process.argv.slice(2)
const width = +(process.env.W || 1920),
  height = +(process.env.H || Math.round(width * 0.45))
const folder = resolve(process.env.OUT || 'renders/' + which)
mkdirSync(folder, { recursive: true })
const durations = { exterior: 16, interior: 12, reverse: 6 + 2 / 3, fly: 7 + 1 / 3 }
if (!Object.hasOwn(durations, which)) throw Error('Unknown shot: ' + which)
const ext = which === 'exterior' || which === 'fly'
const fps = width > height ? 24 : 30
const server = await createServer({
  server: { host: '127.0.0.1', port: ext ? 5194 : 5190, hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args:
    process.env.BRIDGE_MESA === '1'
      ? [
          '--disable-dev-shm-usage',
          '--ignore-gpu-blocklist',
          '--enable-webgl',
          '--enable-gpu',
          '--use-gl=angle',
          '--use-angle=gl-egl',
          '--disable-software-rasterizer',
        ]
      : ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
let failed = false
page.on('response', (r) => {
  if (r.status() >= 400) console.log('HTTP', r.status(), r.url())
})
page.on('pageerror', (e) => {
  console.error(e)
  failed = true
})
page.on('console', (e) => {
  if (e.type() === 'error') failed = true
  console.log(e.type(), e.text().slice(0, 2300))
})
try {
  const base = server.resolvedUrls.local[0]
  await page.goto(base + (ext ? 'cinematic/stage.html' : '?test'), {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  })
  if (!ext) await page.waitForSelector('body[data-ready]', { timeout: 150000 })
  await page.evaluate(
    async ({ which, width, height }) => {
      if (window.tour) window.tour.renderer.setSize(width, height, false)
      if (window.tour) window.tour.nav.choose(0)
      if (which === 'reverse') {
        const { reverse } = await import('/cinematic/return.js')
        window.shoot = reverse(window.tour)
      } else if (which === 'interior') {
        const { setup } = await import('/cinematic/interior.js')
        window.shoot = await setup(window.tour)
      } else {
        const { setup } = await import('/cinematic/exterior.js')
        window.shoot = await setup({ departure: which === 'fly' })
      }
    },
    { width, height, which },
  )
  const times = sample.length
    ? sample.map(Number)
    : Array.from({ length: Math.round(fps * durations[which]) }, (_, k) => k / fps)
  const start = Date.now()
  for (const sec of times) {
    const i = Math.round(sec * fps)
    const path = folder + '/' + (sample.length ? 's' + sec : String(i).padStart(4, '0')) + '.jpg'
    if (
      !sample.length &&
      (i < Number(process.env.START || 0) || i >= Number(process.env.END || 10000) || existsSync(path))
    )
      continue
    const data = await page.evaluate((t) => {
      window.shoot(t)
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.985).split(',')[1]
    }, sec)
    if (failed) throw Error('Render error')
    writeFileSync(path, Buffer.from(data, 'base64'))
    if (sample.length || i % 12 === 0)
      console.log('shot', sec, 'elapsed', ((Date.now() - start) / 1000).toFixed(1))
  }
} finally {
  await browser.close()
  await server.close()
}
