import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = process.env.OUT || 'renders/frame-cost'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5192, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto(server.resolvedUrls.local[0] + '?test')
  await page.waitForSelector('body[data-ready]', { timeout: 90000 })
  // Use the full pipeline and a small yaw change for each sample. Wait for the
  // GPU via a single-pixel readback. Times include synchronization, not vsync.
  if (!process.env.ART) {
    for (const i of [-1, 0, 1, 4, 6, 7]) {
      const frames = await page.evaluate(
        ([i, n]) => {
          const { renderer, nav, camera, render } = window.tour
          renderer.info.autoReset = false
          const gl = renderer.getContext(),
            pixel = new Uint8Array(4),
            results = []
          for (let j = 0; j <= n; j++) {
            if (i >= 0) nav.choose(i)
            camera.rotation.y += 0.004 * j
            renderer.info.reset()
            const start = performance.now()
            render(12 + j / 60)
            const cpu = performance.now() - start
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            const total = performance.now() - start
            const { calls, triangles } = renderer.info.render
            const error = gl.getError()
            if (error) throw new Error('WebGL error ' + error)
            results.push([calls, triangles, Math.round(cpu * 100) / 100, Math.round(total)])
          }
          return results
        },
        [i, Number(process.env.COUNT || 3)],
      )
      console.log(i, JSON.stringify(frames))
    }
  }
  if (!process.env.TIMING_ONLY)
    for (const [name, i, x, y, z, pitch, yaw, fov] of [
      ['bow', 7, 0, 1.712, -4.68, -0.115, 0, 55],
      ['port', 7, -1.8, 1.712, -4.17, -0.175, 0.37, 59],
      ['window', 7],
      ['helm', 2],
      ['aft', 6],
      ['bridge', 0],
    ]) {
      if (process.env.ART === 'short' && !['bow', 'port', 'window'].includes(name)) continue
      const img = await page.evaluate(
        ([name, i, x, y, z, pitch, yaw, fov]) => {
          const { camera, renderer, nav, render } = tour
          nav.choose(i)
          if (x != null) {
            camera.position.set(x, y, z)
            camera.rotation.set(pitch, yaw, 0, 'YXZ')
            camera.fov = fov
          }
          const w = name === 'bow' ? 1640 : 1248,
            h = name === 'bow' ? 658 : 624
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h, false)
          render(15.25)
          return renderer.domElement.toDataURL('image/png').split(',')[1]
        },
        [name, i, x, y, z, pitch, yaw, fov],
      )
      writeFileSync(out + '/' + name + '.png', Buffer.from(img, 'base64'))
      console.log(name)
    }
} finally {
  await browser.close()
  await server.close()
}
