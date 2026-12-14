import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { approachFor } from '../src/approach.js'
import {
  flightFrame,
  transitDelay,
  systems,
  aligned as turnTime,
  mixStart,
  pullStart,
  impulse,
  exitHit,
  recovery,
  drop,
  cruise,
  duration,
  reveal,
} from '../src/course.js'

for (const target of systems.keys()) {
  const current = (target + systems.length - 1) % systems.length
  const extra = transitDelay(current, target)
  const exitHit = mixStart + 6.82 + extra
  const duration = exitHit + 3.83
  const aligned = flightFrame(current, target, impulse - 0.1, false)
  assert(Math.abs(aligned.heading) > Math.PI / 2 && aligned.field === 0)
  const at = (t, stop = null) => flightFrame(current, target, t, false, stop)
  const theta = (t) => at(t).heading / aligned.heading
  const mid = turnTime / 2
  assert(turnTime >= 12 && turnTime < impulse)
  assert(theta(1) > 0 && theta(1) < 0.04)
  assert(Math.abs(theta(mid) - 0.5) < 1e-6)
  assert(Math.abs(theta(turnTime - 1) + theta(1) - 1) < 1e-6)
  assert(at(1.5).lateral * at(turnTime - 1.5).lateral < 0)
  assert(Math.abs(at(mid).bank) > 0.84)
  assert.equal(Math.abs(at(impulse).bank), 0)
  let previousSpeed = 0
  for (let i = 1; i <= 120; i++) {
    const speed = theta((i * turnTime) / 120) - theta(((i - 1) * turnTime) / 120)
    assert(speed > 0 && ((speed * 120) / turnTime) * Math.abs(aligned.heading) < 0.281)
    assert(i <= 60 ? speed + 1e-8 >= previousSpeed : speed <= previousSpeed + 1e-8)
    previousSpeed = speed
  }
  // A mid-turn cancellation must preserve the incoming angular velocity,
  // and the bridge should settle at the same bearing it started from.
  const step = 0.001
  const before = at(mid).heading - at(mid - step).heading
  const after = at(mid + step, mid).heading - at(mid, mid).heading
  assert(Math.abs(before - after) < 1e-8)
  const home = at(mid + recovery(mid), mid)
  assert(Math.abs(home.heading) < 1e-8 && !home.bank && !home.lateral && !home.stretch)
  assert.equal(at(pullStart).stretch, 0)
  assert(at(impulse - 0.75).stretch > 0.5)
  assert(at(impulse - 0.1).stretch > 0.99)
  assert(at(impulse + 0.2).stretch < 0)
  assert(!at(impulse + 0.2, impulse - 0.33).stretch)
  assert(at(exitHit).approach.speed === 1)
  assert(at(exitHit + 0.4).approach.speed > 0.5)
  assert(at(exitHit + 1.5).approach.speed > 0.17)
  assert(at(exitHit + 3).approach.speed < 0.01)
  assert(at(duration).approach.speed === 0)
  assert.equal(flightFrame(current, target, exitHit, true).approach, null)
  for (let t = exitHit; t < duration; t += 0.02) {
    const a = at(t).approach,
      b = at(t + 0.02).approach
    assert(a.speed >= b.speed && a.distance >= b.distance)
  }
  assert.equal(at(cruise).stretch, 0)
  assert(at(exitHit + 0.2).stretch < 0)
  assert.equal(at(duration).stretch, 0)
  const impact = flightFrame(current, target, impulse + 0.118, false)
  assert(impact.load > 0.9)
  const front = flightFrame(current, target, impulse, false)
  assert(front.light > 0.99 && Math.abs(front.driveTime - 2.36) < 1e-6)
  assert(Math.abs(flightFrame(current, target, exitHit, false).driveTime - 6.82 - extra) < 1e-6)
  assert(Math.abs(duration - exitHit - 3.83) < 1e-6)
  assert.equal(flightFrame(current, target, mixStart, false).driveTime, 0)
  const quiet = flightFrame(current, target, impulse + 0.118, true)
  assert(!quiet.load && !quiet.rumble && !quiet.bank && !quiet.light && !quiet.lateral && !quiet.stretch)
  assert.equal(quiet.heading, aligned.heading)
  assert.equal(flightFrame(current, target, duration, false).load, 0)
}
for (const stop of [
  0,
  0.58,
  1.33,
  2.8,
  turnTime / 2,
  turnTime - 0.04,
  turnTime,
  impulse - 0.12,
  impulse + 0.09,
  cruise,
  drop - 0.05,
]) {
  let offset = 0
  for (let t = stop; t < stop + recovery(stop); t += 0.01) {
    const frame = flightFrame(0, 1, t, false, stop)
    assert.equal(frame.system, 0)
    assert(Number.isFinite(frame.heading + frame.bank + frame.lateral + frame.stretch))
    assert(frame.heading > -1e-6 && frame.heading <= (96 * Math.PI) / 180 + 1e-6)
    if (stop < pullStart) assert(!frame.stretch && !frame.load)
    assert(frame.motion >= offset - 1e-6)
    offset = frame.motion
  }
}
const lengths = new Set()
for (const from of systems.keys()) {
  for (const to of systems.keys()) {
    if (from === to) continue
    const visits = [0, 1, 2].map((visit) => approachFor(from, to, visit))
    assert.equal(new Set(visits.map((v) => v.pitch)).size, 3)
    assert(visits.every(({ yaw, pitch }) => Math.abs(yaw) < 0.32 && pitch > -0.03 && pitch < 0.11))
    const inNebula = ['Neris', 'Lyra'].includes(systems[to].name)
    assert.equal(visits.filter((v) => v.cloud).length, inNebula ? 1 : 0, systems[to].name)
    const extra = transitDelay(from, to)
    assert.equal(extra, transitDelay(to, from))
    lengths.add(extra)
    const at = (time) => flightFrame(from, to, time + extra, false)
    assert.equal(at(drop - 0.01).system, from)
    assert.equal(at(drop + 1e-6).system, to)
    assert.equal(at(drop + 1e-6).field, 1)
    assert.equal(at(reveal + 1e-6).field, 0)
    assert.equal(at(duration).approach.speed, 0)
  }
}
assert(lengths.size > 6)

const server = await createServer({
  server: { host: '127.0.0.1', port: 5234, hmr: false },
  logLevel: 'error',
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
})
const errors = []
try {
  await server.listen()
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1070, height: 620 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    await page.goto(server.resolvedUrls.local[0] + '?test')
    await page.waitForSelector('body[data-ready]', { timeout: 60000 })
    const key = (k) => page.keyboard.press(k)
    const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
    const system = (i) => '[data-system="' + i + '"]'
    const disabled = (sel) => page.isDisabled(sel)
    const state = () =>
      page.evaluate(() => ({ captain: tour.warp.active, run: tour.warp.running, ...tour.warp.frame }))
    const zoomCheck = async (reset) => {
      const pose = () =>
        page.evaluate(() => {
          const { camera, warp } = tour
          return [camera.fov, ...camera.position.toArray(), ...camera.quaternion.toArray(), warp.active, warp.running]
        })
      const initial = await pose()
      await key('=')
      assert.equal(await page.textContent('#notice'), '0 · Reset zoom')
      assert((await pose())[0] < initial[0])
      await key(reset)
      assert.deepEqual(await pose(), initial)
      assert.equal(await page.textContent('#notice'), 'Default zoom')
    }
    const destination = () => page.evaluate(() => tour.warp.destination)
    const step = (dt) =>
      page.evaluate((dt) => {
        tour.warp.advance(dt)
        tour.nav.tick(0.016)
      }, dt)
    const draw = async (quick = false) => {
      const e = await page.evaluate((quick) => {
        const eye = tour.camera.position.clone(),
          look = tour.camera.quaternion.clone()
        tour.render(12, quick)
        if (!eye.equals(tour.camera.position) || !look.equals(tour.camera.quaternion))
          throw Error('Camera pose leaked')
        const normal = tour.camera.clone()
        normal.updateProjectionMatrix()
        if (
          !tour.camera.projectionMatrix.equals(normal.projectionMatrix) ||
          !tour.camera.projectionMatrixInverse.equals(normal.projectionMatrixInverse)
        )
          throw Error('Bridge stretch leaked into navigation')
        if (quick) tour.render(12.12, quick)
        const gl = tour.renderer.getContext()
        const pixel = new Uint8Array(4)
        gl.readPixels(
          gl.drawingBufferWidth >> 1,
          gl.drawingBufferHeight >> 1,
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixel,
        )
        if (pixel[0] + pixel[1] + pixel[2] === 0) throw Error('Empty bridge')
        if (tour.camera.layers.mask !== 1 || !tour.renderer.autoClear || tour.renderer.getRenderTarget())
          throw Error('Render state leaked')
        return gl.getError()
      }, quick)
      assert.equal(e, 0)
    }
    if (!touch) await zoomCheck('0')
    if (touch) {
      await click('#viewpoints')
      await click('#locations button:nth-child(2)')
      assert(!(await state()).captain)
      await click('#seat')
      await click('#sound')
      for (const [width, height] of [
        [320, 568],
        [568, 320],
        [844, 390],
        [390, 844],
      ]) {
        await page.setViewportSize({ width, height })
        assert(
          await page.evaluate(() =>
            [...document.querySelectorAll('#seat, #engage, #pauseGame, #sound, .system:not([hidden])')].every((e) => {
              const r = e.getBoundingClientRect()
              return (
                r.x >= 0 &&
                r.y >= 0 &&
                r.right <= innerWidth + 1 &&
                r.bottom <= innerHeight + 1 &&
                e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
              )
            }),
          ),
          'occluded action at ' + width,
        )
      }
    } else {
      await key('e')
      await page.evaluate(() => tour.nav.tick(2))
      await page.keyboard.down('w')
      await page.evaluate(() => {
        for (let i = 0; i < 255; i++) tour.nav.tick(1 / 60)
      })
      await page.keyboard.up('w')
      await key('e')
    }
    assert((await state()).captain)
    assert(await disabled('#engage'))
    await key('j')
    assert(!(await state()).run)
    await key(']')
    await page.evaluate(() =>
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'KeyJ', repeat: true, bubbles: true }),
      ),
    )
    assert(!(await disabled('#engage')))
    assert(!(await state()).run)
    assert.equal(await destination(), 1)
    if (!touch) await zoomCheck('Numpad0')
    if (touch) await click(system(1))
    else await key('x')
    assert.equal(await destination(), null)
    assert(await disabled('#engage'))
    await key(']')
    assert(!(await disabled('#engage')))
    if (touch && process.env.OUT) {
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                tour.nav.projection()
                resolve()
              }),
            ),
          ),
      )
      await draw()
      await page.screenshot({ path: process.env.OUT + '/Touch.jpg', quality: 96 })
    }
    if (touch) await click('#seat')
    else await key('e')
    assert(!(await state()).captain)
    await key('2')
    assert(!(await state()).captain)
    await key(']')
    await key('j')
    assert(!(await state()).run)
    await key('e')
    assert(await disabled('#engage'))
    assert(await disabled(system(0)))
    console.log(touch ? 'touch' : 'desktop', 'seat, selector, no auto-engage, stand passed')
    for (const when of [turnTime / 2, cruise + 0.25]) {
      await click(system(2))
      await click('#engage')
      const rise = async () => {
        if (touch) await click('#seat')
        else await key('e')
        assert(!(await state()).captain && (await state()).run)
        assert(await page.isHidden('#course'))
        assert(await disabled('#abort'))
        assert(await disabled('#engage'))
      }
      await rise()
      await step(when)
      await draw(when > impulse)
      assert.equal(await destination(), 2)
      assert(await page.evaluate(() => tour.room.effects.hud.getObjectByName('Course hologram').visible))
      if (!touch && when > impulse) {
        await zoomCheck('0')
        await key('g')
        assert(!(await page.evaluate(() => tour.room.effects.hud.visible)))
        await key('g')
      }
      for (const keyName of ['x', ']', 'j']) await key(keyName)
      assert.equal((await state()).phase, when > impulse ? 'At warp' : 'Aligning')
      await key('2')
      assert(!(await state()).captain)
      if (touch) await click('#seat')
      else await key('e')
      assert((await state()).captain)
      assert.equal(await page.textContent('#routeTo'), 'Neris')
      assert(!(await disabled('#abort')))
      if (touch) {
        assert.equal((await state()).light, 0)
        assert.equal((await state()).zoom, 0)
        await click('#abort')
      } else await key('x')
      await key('x')
      await key('j')
      assert.equal((await state()).phase, 'Disengaging')
      assert.equal(await destination(), null)
      await rise()
      await step(recovery(when) + 0.01)
      assert.deepEqual(await state(), { captain: false, run: false, system: 0, bearing: 84 })
      await key('2')
      await key('e')
    }
    console.log('cancel during turn and cruise passed')
    const captureSky = async (name) => {
      if (touch || !process.env.OUT) return
      await key('8')
      await draw()
      await page.screenshot({ path: process.env.OUT + '/' + name + '.jpg', quality: 96 })
      await key('2')
      await key('e')
    }
    const headings = [178, 180, 76, 191, 80, 179, 71]
    for (const target of [1, 2, 3, 4, 5, 6, 0]) {
      const extra = transitDelay((await state()).system, target)
      if (target === 1 && !touch) {
        await key(']')
        await key('j')
      } else {
        await click(system(target))
        assert(!(await state()).run)
        await click('#engage')
      }
      assert.equal((await state()).phase, 'Aligning')
      await step(impulse - 0.14)
      if (target === 1) {
        await draw(true)
        await draw()
      }
      await step(0.27)
      assert.equal((await state()).phase, 'Accelerating')
      assert.equal((await state()).bearing, headings[target])
      if (target === 1) {
        await draw()
        await draw(true)
      }
      for (const k of ['i', ']', 'j']) await key(k)
      assert(await disabled('#replay'))
      assert((await state()).captain && (await state()).run)
      await step(cruise - impulse)
      assert.equal((await state()).phase, 'At warp')
      if (target === 1) {
        await draw()
        if (touch) assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
        if (touch && process.env.OUT)
          await page.screenshot({ path: process.env.OUT + '/Reduced-motion.jpg', quality: 96 })
        if (touch) await click('#pauseGame')
        else await key('Escape')
        assert(await page.isVisible('#pauseMenu'))
        const held = await state()
        assert.equal(await page.getAttribute('#pauseNightWatch', 'aria-pressed'), 'false')
        if (touch) await click('#pauseNightWatch')
        else await key('n')
        assert.equal(await page.getAttribute('#nightWatch', 'aria-pressed'), 'true')
        assert.equal(await page.getAttribute('#pauseNightWatch', 'aria-pressed'), 'true')
        await key('x')
        await step(20)
        assert.deepEqual(await state(), held)
        await click('#resumeGame')
        await key('n')
        assert.equal(await page.getAttribute('#pauseNightWatch', 'aria-pressed'), 'false')
        await click('#sound')
        await click('#sound')
      }
      if (touch) await click('#seat')
      else await key('e')
      assert(!(await state()).captain)
      const x = await page.evaluate(() => tour.camera.position.x)
      if (touch) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 75, y: 520 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 135, y: 520 }] })
        await page.waitForTimeout(65)
        await page.evaluate(() => {
          for (let i = 0; i < 26; i++) tour.nav.tick(1 / 60)
        })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await cdp.detach()
      } else {
        await page.keyboard.down('d')
        await page.evaluate(() => {
          for (let i = 0; i < 26; i++) tour.nav.tick(1 / 60)
        })
        await page.keyboard.up('d')
      }
      assert((await page.evaluate(() => tour.camera.position.x)) > x + 0.25, 'Cannot walk in flight')
      await key('3')
      await key('e')
      assert.equal(await page.evaluate(() => tour.nav.seated?.type), 'crew')
      for (const k of ['x', '[', 'j']) await key(k)
      assert(!(await state()).captain && (await state()).phase === 'At warp')
      await step(drop + extra - cruise)
      await key('2')
      await key('e')
      assert((await state()).captain)
      assert(await disabled('#abort'))
      await key('x')
      assert.equal((await state()).phase, 'Decelerating')
      await key('e')
      await key('5')
      await key('e')
      const seated = await page.evaluate(() => tour.nav.seated?.name)
      assert(seated && seated !== 'Captain’s chair')
      const incoming = await page.evaluate(() => tour.warp.view)
      await step(duration - drop)
      assert.deepEqual(await page.evaluate(() => tour.warp.view), incoming)
      assert.equal(await destination(), target)
      assert.equal(await page.evaluate(() => tour.nav.seated?.name), seated)
      assert.deepEqual(await state(), {
        captain: false,
        run: false,
        system: target,
        bearing: headings[target],
      })
      await key('2')
      await key('e')
      assert(await disabled(system(target)))
      assert(await disabled('#engage'))
      assert(!(await disabled('#seat')))
      if (!touch) await draw()
      await step(4)
      assert.equal(await destination(), null)
      assert.deepEqual(await page.evaluate(() => tour.warp.view), incoming)
      await captureSky(systems[target].name)
    }
    // On repeat visits Caelum to Umbra previously added a foreground bank.
    // From Umbra the next Neris pass is still inside the ice cloud.
    for (const [target, cloud] of [[6, 0], [4, 0], [2, 1]]) {
      const extra = transitDelay((await state()).system, target)
      await click(system(target))
      await click('#engage')
      await step(duration + extra + 4)
      assert.equal((await state()).system, target)
      assert.equal(await page.evaluate(() => tour.warp.view.cloud), cloud)
      await captureSky(systems[target].name + '-return')
    }
    console.log('All orbits, free movement, command restrictions, pause, resume, mute and return passed')
    await key(']')
    await key('j')
    await step(2)
    await key('Escape')
    await click('#mainMenu')
    assert.deepEqual(await state(), { captain: false, run: false, system: 0 })
    assert(await page.isVisible('#enterBridge'))
    assert.equal(await page.evaluate(() => tour.nav.aperture), 0)
    assert.equal(await page.evaluate(() => tour.warp.active), false)
    await page.close()
  }
  assert.deepEqual(errors, [])
  console.log('Warp checks passed')
} finally {
  await browser.close()
  await server.close()
}
