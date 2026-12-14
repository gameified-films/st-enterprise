import { span, threshold } from '../src/layout.js'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { existsSync, readFileSync } from 'node:fs'
import { createServer as httpServer } from 'node:http'
import { positions, constrain, obstacles } from '../src/navigation.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const errors = []
const listen = async (page) => {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 900))
  })
}
const server = await createServer({
  server: { port: 5177, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
})
await server.listen()
const base = server.resolvedUrls.local[0]
const tick = (page, n) =>
  page.evaluate((k) => {
    for (let i = 0; i < k; i++) window.tour.nav.tick(1 / 60)
    const { position, rotation } = window.tour.camera
    return [...position, rotation.y]
  }, n)

function testFloor(seats) {
  const bounds = obstacles(seats)
  // Flood the actual collision mesh at 4 cm intervals, starting behind the rail.
  const step = 0.04,
    key = (a, b) => (a + 250) * 600 + (b + 250)
  const visited = new Set(),
    queue = [[0, 113]]
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i]
    for (const [a, b] of [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ]) {
      if (visited.has(key(a, b))) continue
      visited.add(key(a, b))
      const q = constrain({ x: a * step, z: b * step }, bounds)
      if (Math.hypot(q.x - a * step, q.z - b * step) < 0.0001) queue.push([a, b])
    }
  }
  for (const spot of [...positions, ...seats]) {
    const reach = spot.type === 'captain' || spot.seated ? 0.72 : spot.type ? 0.5 : 0.06
    assert(
      queue.some(([a, b]) => Math.hypot(spot.x - a * step, spot.z - b * step) < reach),
      'Blocked aisle near ' + JSON.stringify(spot),
    )
  }
  console.log('All standing views and ' + seats.length + ' chairs reachable on foot')
}

// Check the whole face of each lift display against the real, batched geometry.
async function checkLiftDisplays(page) {
  const blocked = await page.evaluate(async () => {
    const { threshold } = await import('/src/layout.js')
    const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js')
    const { scene, camera } = window.tour
    scene.updateMatrixWorld(true)
    const ray = new Raycaster()
    const opaque = []
    scene.traverseVisible((o) => {
      if (o.isMesh && o.material.depthWrite && !o.material.transparent) opaque.push(o)
    })
    const misses = []
    for (const side of [-1, 1]) {
      for (const x of [-0.092, 0, 0.092]) {
        for (const y of [-0.185, 0, 0.185]) {
          const target = new Vector3(side * 1.227 + x, 1.81 + y, threshold + 0.374)
          ray.far = target.distanceTo(camera.position) + 0.01
          ray.set(camera.position, target.sub(camera.position).normalize())
          const [hit] = ray.intersectObjects(opaque, false)
          if (!hit?.object.material.name?.startsWith('vertical-')) {
            misses.push([
              side,
              x,
              y,
              hit?.point.toArray().map((n) => n.toFixed(3)),
              hit?.object.material.color?.getHexString(),
            ])
          }
        }
      }
    }
    return misses
  })
  assert.deepEqual(blocked, [], 'Lift displays are obscured: ' + JSON.stringify(blocked))
}

async function testControls(page) {
  const state = async () => page.evaluate(() => window.tour.nav.aperture)
  assert.equal(await page.locator('#verb').textContent(), 'Open bridge doors')
  assert.equal(await state(), 0)
  assert((await tick(page, 1))[2] > 8)
  async function shot(name) {
    if (!process.env.CHECK_FRAMES) return
    await page.evaluate(() => window.tour.render(4))
    await page.screenshot({ path: process.env.CHECK_FRAMES + '/' + name + '.jpg' })
  }
  // The first frame warms the full room. A second frame with the doors
  // shut must submit only the lift, and opening them must restore the room.
  await page.evaluate(() => {
    window.tour.render(4)
    window.tour.render(4)
  })
  assert.equal(await page.evaluate(() => window.tour.room.room.visible), false)
  await shot('closed')
  assert.equal(await page.locator('#lockHint kbd').textContent(), 'P')
  assert.equal(await page.locator('#lockAction').textContent(), 'Lock mouse')
  assert(await page.isVisible('#lockHint'))
  await checkLiftDisplays(page)
  await page.evaluate(() => {
    window.lookAttempts = 0
    document.getElementById('view').requestPointerLock = () => {
      window.lookAttempts++
      return Promise.reject(new DOMException('Test user declined mouse lock', 'NotAllowedError'))
    }
    window.tour.nav.beginLook(false)
  })
  assert(await page.locator('#arrivalCue').evaluate((a) => a.paused && a.currentTime === 0))
  await page.keyboard.down('w')
  assert.equal(await page.evaluate(() => window.lookAttempts), 1)
  assert.equal(await page.locator('#lookHint').textContent(), 'Drag to look')
  const stop = await tick(page, 110)
  assert(Math.abs(stop[2] - threshold - 0.256) < 0.005, 'Door must block movement until open')
  await page.keyboard.up('w')
  await page.evaluate((z) => {
    window.tour.camera.position.z = z
    window.tour.nav.reset()
  }, threshold + 2.04)
  await page.keyboard.press('e')
  await page.waitForFunction(() => document.getElementById('arrivalCue').currentTime > 0.015, null, {
    timeout: 6500,
  })
  assert(await page.locator('#arrivalCue').evaluate((a) => Math.abs(a.duration - 13.1) < 0.05 && !a.muted))
  await tick(page, 44)
  const slide = await state()
  assert(slide > 0.35 && slide < 0.7)
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#pauseMenu'))
  const cueTime = await page.locator('#arrivalCue').evaluate((a) => a.currentTime)
  assert(await page.locator('#arrivalCue').evaluate((a) => a.paused))
  await page.keyboard.press('8')
  await tick(page, 60)
  await page.waitForTimeout(200)
  assert.equal(await state(), slide)
  assert.equal(await page.locator('#arrivalCue').evaluate((a) => a.currentTime), cueTime)
  await page.click('#resumeGame')
  await page.waitForFunction((t) => document.getElementById('arrivalCue').currentTime > t, cueTime)
  assert.equal(await state(), slide)
  await page.evaluate(() => window.tour.render(4))
  assert.equal(await page.evaluate(() => window.tour.room.room.visible), true)
  await shot('sliding')
  await tick(page, 48)
  assert.equal(await state(), 1)
  await shot('open')
  await checkLiftDisplays(page)
  await page.waitForSelector('#sound[aria-pressed="true"]')
  await page.click('#sound')
  await page.waitForSelector('#sound[aria-pressed="false"]')
  assert(await page.locator('#arrivalCue').evaluate((a) => a.paused))
  await page.keyboard.down('w')
  const crossing = await tick(page, 120)
  assert(crossing[2] < threshold - 1.3 && crossing[2] > threshold - 1.66)
  await shot('inside')
  console.log('Lift collision, sliding doors, entrance audio and walk-through passed')
  const forward = await tick(page, 52)
  assert(forward[2] < threshold - 2.8 && forward[2] > threshold - 3.4)
  const blocked = await tick(page, 80)
  assert(Math.abs(blocked[2] - (2.129 + 0.135 / 2) * span - 0.155) < 0.01, 'Walking should stop at the rail')
  await page.keyboard.up('w')
  assert.equal(await page.locator('#station').textContent(), positions[1].name)
  assert.equal(await page.locator('#verb').textContent(), 'Sit down')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('#verb').textContent(), 'Sit down')
  await page.keyboard.press('e')
  assert.equal(await page.locator('#verb').textContent(), 'Stand up')
  assert.equal(await page.evaluate(() => window.tour.nav.seated.name), positions[1].name)
  await page.keyboard.press('e')
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  const releases = await page.evaluate(async () => {
    const { nav, camera, room } = window.tour
    const { obstacles, constrain } = await import('/src/navigation.js')
    const list = obstacles(room.seats)
    return room.seats.map((s) => {
      nav.choose(0)
      camera.position.set(s.x, 1.85, s.z + 0.005)
      nav.nearest()
      const seated =
        nav.seated?.name === s.name &&
        document.querySelector('#station').textContent === s.name &&
        document.querySelector('#verb').textContent === 'Stand up'
      nav.nearest()
      for (let i = 0; i < 50; i++) nav.tick(1 / 60)
      const exit = camera.position
      const checked = constrain(exit.clone(), list)
      return { seated, clear: checked.distanceTo(exit) < 0.007, name: s.type }
    })
  })
  assert(
    releases.every((r) => r.seated && r.clear),
    JSON.stringify(releases),
  )
  await page.keyboard.press('r')
  assert.equal(await page.evaluate(() => window.lookAttempts), 1)
  await page.mouse.move(350, 180)
  await page.mouse.down()
  await page.mouse.move(492, 190, { steps: 4 })
  await page.mouse.up()
  assert((await tick(page, 2))[3] < -0.23, 'Mouse drag must rotate the camera')
  await page.keyboard.press('r')
  await page.mouse.click(400, 250)
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  await page.click('#seat')
  assert.equal(
    await page.evaluate(() => window.tour.nav.seated?.name),
    positions[1].name,
    'The unlocked seat button confirms the selected station',
  )
  await page.keyboard.press('r')
  await page.click('#viewpoints')
  await page.click('#locations button:nth-child(3)')
  const atHelm = await tick(page, 2)
  assert(Math.abs(atHelm[2] - positions[2].z) < 0.01)
  await page.click('#seat')
  assert.equal(await page.evaluate(() => window.tour.nav.seated.type), 'crew')
  await page.click('#seat')
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  await page.keyboard.press('8')
  assert.equal(await page.locator('#seat').isVisible(), false)
  assert.equal(await page.evaluate(() => window.tour.camera.position.z), positions[7].z)
  await page.keyboard.press('g')
  assert.equal(await page.evaluate(() => window.tour.room.effects.hud.visible), false)
  await page.keyboard.press('g')
  assert.equal(await page.evaluate(() => window.tour.room.effects.hud.visible), true)
  await page.keyboard.press('h')
  assert(await page.locator('#interface.off').count())
  await page.keyboard.press('h')
  await page.click('#controls')
  await page.click('#flares')
  assert.equal(await page.evaluate(() => window.tour.room.effects.group.visible), false)
  await page.keyboard.press('/')
  await page.keyboard.press('l')
  await page.click('#sound')
  await page.waitForSelector('#sound[aria-pressed="true"]')
  await page.click('#sound')
  await page.waitForSelector('#sound[aria-pressed="false"]')
  console.log(
    'Keyboard movement, collisions, seat selection, mouse look, shortcuts, menus, lens flare and audio passed',
  )
}

async function testViews(page) {
  for (let i = 0; i < positions.length; i++) {
    const result = await page.evaluate((i) => {
      const { nav, renderer, render } = window.tour
      nav.choose(i)
      render(18.1)
      const gl = renderer.getContext()
      const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data)
      let light = 0,
        dark = 0
      for (let j = 0; j < data.length; j += 32) {
        if (data[j + 2] > 210) light++
        if (data[j + 2] < 100) dark++
      }
      return { light, dark, error: gl.getError() }
    }, i)
    if (process.env.CHECK_FRAMES) {
      await page.screenshot({ path: process.env.CHECK_FRAMES + '/view' + i + '.jpg' })
    }
    assert.equal(result.error, 0)
    assert(result.light > 120 && result.dark > 120, positions[i].name + ' is blank or clipped')
  }
  await page.keyboard.press('2')
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  await page.keyboard.press('e')
  const seated = await tick(page, 1)
  if (process.env.CHECK_FRAMES) await page.evaluate(() => window.tour.render(5))
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#pauseMenu'))
  if (process.env.CHECK_FRAMES) await page.screenshot({ path: process.env.CHECK_FRAMES + '/paused.jpg' })
  await page.keyboard.press('e')
  await page.keyboard.press('r')
  await page.keyboard.press('Escape')
  assert(!(await page.isVisible('#pauseMenu')))
  assert.deepEqual(await tick(page, 2), seated)
  assert.equal(await page.evaluate(() => window.tour.nav.seated.name), positions[1].name)
  await page.click('#pauseGame')
  await page.click('#mainMenu')
  assert(await page.isVisible('#titleCard'))
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  assert.equal(await page.evaluate(() => window.tour.nav.aperture), 0)
  assert((await tick(page, 1))[2] > 8)
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#titleCard'))
  await page.click('#enterBridge')
  await page.waitForSelector('#opening', { state: 'hidden' })
  assert.equal(await page.evaluate(() => window.lookAttempts), 2)
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
  await page.keyboard.press('m')
  await page.waitForSelector('#sound[aria-pressed="true"]')
  assert.equal(await page.locator('#verb').textContent(), 'Open bridge doors')
  await page.keyboard.press('e')
  await page.waitForFunction(() => !document.getElementById('arrivalCue').paused)
  await page.click('#pauseGame')
  await page.click('#mainMenu')
  assert(await page.isVisible('#titleCard'))
  assert(await page.locator('#arrivalCue').evaluate((a) => a.paused))
  console.log('Pause, resume, preserved seating, cue position and main menu reset passed')
  console.log('All eight views produced nonblank frames with no WebGL errors')
}

async function testTouch() {
  const page = await browser.newPage({
    viewport: { width: 398, height: 824 },
    isMobile: true,
    hasTouch: true,
  })
  await listen(page)
  await page.goto(base + '?test')
  await page.waitForSelector('body[data-ready]', { timeout: 100000 })
  assert.equal(await page.locator('#verb').textContent(), 'Open bridge doors')
  assert(await page.isHidden('#lockHint'))
  await page.evaluate(() => {
    document.getElementById('view').requestPointerLock = () => {
      window.touchLockAttempted = true
    }
    window.tour.nav.beginLook(true)
  })
  await page.tap('#seat')
  assert.equal(await page.evaluate(() => !!window.touchLockAttempted), false)
  await tick(page, 95)
  assert.equal(await page.evaluate(() => window.tour.nav.aperture), 1)
  const cdp = await page.context().newCDPSession(page)
  const finger = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await finger('touchStart', [{ x: 99, y: 648 }])
  await finger('touchMove', [{ x: 96, y: 584 }])
  const pos = await tick(page, 145)
  assert(pos[2] < threshold - 1.86)
  await page.waitForTimeout(105)
  await finger('touchEnd', [])
  await finger('touchStart', [{ x: 255, y: 438 }])
  await finger('touchMove', [{ x: 360, y: 465 }])
  await page.waitForTimeout(105)
  await finger('touchEnd', [])
  assert((await tick(page, 12))[3] < -0.1)
  // End the simulated drag before starting a separate tap gesture.
  await page.waitForTimeout(650)
  await page.tap('#viewpoints')
  await page.tap('#locations button:nth-child(5)')
  const toStation = await tick(page, 3)
  assert(Math.abs(toStation[0] - positions[4].x) < 0.01)
  await page.tap('#seat')
  assert.equal(await page.locator('#verb').textContent(), 'Stand up')
  await page.tap('#seat')
  assert.equal(await page.evaluate(() => window.tour.nav.seated), null)
  await page.tap('#pauseGame')
  assert(await page.isVisible('#pauseMenu'))
  await page.tap('#resumeGame')
  assert(!(await page.isVisible('#pauseMenu')))
  await page.tap('#pauseGame')
  await page.tap('#mainMenu')
  assert(await page.isVisible('#titleCard'))
  await page.close()
  console.log('Touch walking, dragging and station selection passed')
}

async function testStandalone() {
  const file = 'deliverables/Enterprise-Bridge.html'
  if (!existsSync(file)) return
  const single = httpServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(readFileSync(file))
  })
  await new Promise((resolve) => single.listen(0, '127.0.0.1', resolve))
  try {
    const target = 'http://127.0.0.1:' + single.address().port + '/'
    const isolated = await browser.newPage({ viewport: { width: 692, height: 388 } })
    await listen(isolated)
    // Count scheduled Web Audio buffers without recording the device.
    await isolated.addInitScript(() => {
      window.scheduledSounds = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer) window.scheduledSounds.push([+this.buffer.duration.toFixed(2), this.loop])
        return start.apply(this, args)
      }
    })
    const extras = []
    await isolated.route('**/*', (r) => {
      if (r.request().url() === target) return r.continue()
      extras.push(r.request().url().slice(0, 160))
      return r.abort()
    })
    await isolated.goto(target, { timeout: 100000 })
    await isolated.waitForSelector('body[data-ready]', { timeout: 100000 })
    await isolated.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 20000 })
    assert(await isolated.isVisible('#titleCard'))
    await isolated.click('#enterBridge')
    await isolated.waitForSelector('#opening', { state: 'hidden' })
    assert.equal(await isolated.locator('#verb').textContent(), 'Open bridge doors')
    await isolated.waitForFunction(
      () =>
        document.pointerLockElement === document.querySelector('#view') &&
        document.getElementById('lockAction').textContent === 'Unlock mouse',
      null,
      { timeout: 10000 },
    )
    assert.equal(await isolated.locator('#lookHint').textContent(), 'Move mouse to look')
    assert.equal(await isolated.locator('#lockAction').textContent(), 'Unlock mouse')
    assert.equal(await isolated.locator('#notice').textContent(), '')
    await isolated.keyboard.press('e')
    await isolated.waitForFunction(() => document.getElementById('arrivalCue').currentTime > 0.05, null, {
      timeout: 8000,
    })
    await isolated.keyboard.press('2')
    await isolated.mouse.click(420, 270)
    assert.equal(await isolated.textContent('#verb'), 'Sit down')
    assert(!(await isolated.isVisible('#course')))
    await isolated.keyboard.press('e')
    await isolated.waitForFunction(() => !document.pointerLockElement)
    await isolated.keyboard.press('e')
    await isolated.waitForFunction(() => document.pointerLockElement)
    await isolated.keyboard.press('p')
    // Chromium can clear the pointer before delivering pointerlockchange to the hint.
    await isolated.waitForFunction(
      () => !document.pointerLockElement && document.getElementById('lockAction').textContent === 'Lock mouse',
      null,
      { timeout: 10000 },
    )
    assert.equal(await isolated.locator('#lookHint').textContent(), 'Drag to look')
    assert(await isolated.isHidden('#opening'))
    console.log('Automatic mouse lock, P release, denial fallback and touch exclusion passed')
    await isolated.click('#replay')
    assert(await isolated.evaluate(() => document.getElementById('arrivalCue').paused))
    await isolated.waitForFunction(() => document.getElementById('film').currentTime > 0.1)
    const stream = await isolated.evaluate(() => {
      const film = document.getElementById('film')
      return [film.duration, film.videoWidth, film.videoHeight, film.muted]
    })
    assert.deepEqual(stream, [42, 1920, 864, false])
    await isolated.keyboard.press('Space')
    assert(await isolated.evaluate(() => document.getElementById('film').paused))
    await isolated.keyboard.press('m')
    assert(await isolated.evaluate(() => document.getElementById('film').muted))
    await isolated.keyboard.press('ArrowRight')
    assert(await isolated.evaluate(() => document.getElementById('film').currentTime >= 3))
    await isolated.keyboard.press('Escape')
    await isolated.click('#viewpoints')
    await isolated.click('#locations button:nth-child(2)')
    assert.equal(await isolated.textContent('#verb'), 'Sit down')
    await isolated.click('#seat')
    assert.equal(
      await isolated.locator('#locations button:nth-child(2)').getAttribute('aria-current'),
      'true',
    )
    assert.equal(await isolated.locator('#verb').textContent(), 'Stand up')
    await isolated.keyboard.press('i')
    await isolated.waitForFunction(() => document.getElementById('film').currentTime > 0.12)
    await isolated.evaluate(() => (document.getElementById('film').currentTime = 41.7))
    await isolated.waitForSelector('#opening', { state: 'hidden' })
    assert.equal(await isolated.locator('#verb').textContent(), 'Stand up')
    await isolated.keyboard.press('n')
    assert.equal(await isolated.getAttribute('#nightWatch', 'aria-pressed'), 'true')
    await isolated.keyboard.press(']')
    await isolated.keyboard.press('j')
    await isolated.waitForFunction(() => document.getElementById('courseStatus').textContent === 'At warp')
    await isolated.keyboard.press('x')
    await isolated.waitForSelector('#setCourse')
    assert.equal(await isolated.textContent('#location'), 'Sol')
    const scheduled = await isolated.evaluate(() => window.scheduledSounds)
    assert.equal(scheduled.filter(([length, loop]) => length === 32 && loop).length, 2)
    for (const length of [1.54, 9.24, 1.92])
      assert.equal(scheduled.filter(([duration]) => duration === length).length, 1)
    console.log('Offline bridge, Night watch, single warp cue and abort passed')
    await isolated.click('#seat')
    await isolated.keyboard.press('8')
    await isolated.keyboard.press('g')
    assert.equal(await isolated.locator('#hud').getAttribute('aria-pressed'), 'false')
    await isolated.keyboard.press('Escape')
    await isolated.waitForSelector('#pauseMenu')
    await isolated.click('#mainMenu')
    assert(await isolated.isVisible('#titleCard'))
    await isolated.click('#enterBridge')
    await isolated.waitForFunction(() => document.pointerLockElement === document.getElementById('view'))
    await isolated.keyboard.press('Escape')
    await isolated.waitForSelector('#pauseMenu')
    await isolated.waitForFunction(() => !document.pointerLockElement)
    await isolated.click('#resumeGame')
    await isolated.waitForFunction(
      () => document.pointerLockElement === document.getElementById('view'),
      null,
      { timeout: 10000 },
    )
    await isolated.keyboard.press('Escape')
    await isolated.click('#mainMenu')
    await isolated.waitForSelector('#titleCard')
    await isolated.waitForFunction(() => !document.pointerLockElement)
    assert.equal(await isolated.locator('#hud').getAttribute('aria-pressed'), 'true')
    assert.deepEqual(extras, [])
    await isolated.close()
    console.log(
      'Standalone playback, mute, pause, seek, skip, replay, seat retention and network independence passed',
    )
  } finally {
    single.close()
  }
}

try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  await listen(page)
  await page.goto(base + '?test')
  await page.waitForSelector('body[data-ready]', { timeout: 100000 })
  const seats = await page.evaluate(() => window.tour.room.seats)
  assert.equal(seats.length, 15)
  testFloor(seats)
  await testControls(page)
  await testViews(page)
  await page.close()
  await testTouch()
  await testStandalone()
  assert.deepEqual(errors, [])
} finally {
  await server.close()
  await browser.close()
}
