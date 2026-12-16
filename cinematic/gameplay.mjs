// Record the live game in fixed time. Entry and Warp supply three crops each. Walk is composed for square.
// Capture the real controls separately at each device width, so they never get clipped.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { setupWalk } from './walk.mjs'

const [take, ...samples] = process.argv.slice(2)
assert.ok(['warp', 'walk', 'entry', 'controls', 'audio'].includes(take))
const output = resolve(process.env.OUT || 'renders', take)
mkdirSync(output, { recursive: true })
const walk = take === 'walk'
const side = Number(process.env.SIDE || (walk ? 1248 : 1920))
const frames = (take === 'entry' ? 14 : 30) * 30
const server = await createServer({
  server: { host: '127.0.0.1', port: 5284, watch: null, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: [
    '--disable-dev-shm-usage',
    '--mute-audio',
    ...(process.env.BRIDGE_MESA === '1'
      ? [
          '--ignore-gpu-blocklist',
          '--enable-webgl',
          '--enable-gpu',
          '--use-gl=angle',
          '--use-angle=gl-egl',
          '--disable-software-rasterizer',
        ]
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
  ],
})
const page = await browser.newPage({ viewport: { width: side, height: side } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 460))
})
const key = (k) => page.keyboard.press(k)
const select = () => page.evaluate(() => document.querySelector('[data-system="3"]').click())
async function prepare() {
  await page.goto(server.resolvedUrls.local[0] + '?test', { timeout: 90000 })
  await page.waitForSelector('body[data-ready]', { timeout: 150000 })
}
async function record() {
  const flight = walk || take === 'warp'
  if (flight) {
    await key('2')
    await key('e')
  }
  await page.evaluate((side) => {
    tour.renderer.setSize(side, side, false)
    // Fixed draw for the game's randomized arrival roll, including on resuming a take.
    Math.random = () => 0.41
  }, side)
  if (walk) await page.evaluate(setupWalk, frames)
  const begin = Date.now()
  const selected = samples.map(Number)
  for (let i = 0; i < frames; i++) {
    if (flight) {
      if (i === 24) await select()
      if (i === 60) await key('j')
      if (i === 84) await key('e')
      if (!walk && i === 95) await page.keyboard.down('w')
      if (!walk && i === 124) await page.keyboard.up('w')
    } else {
      if (i === 20 || i === 198) await key('e')
      if (i === 57) await page.keyboard.down('w')
      if (i === 170) await page.keyboard.up('w')
    }
    const file = output + '/' + String(i).padStart(4, '0') + '.jpg'
    const draw = selected.length ? selected.includes(i) : !existsSync(file)
    const frame = await page.evaluate(
      ({ i, flight, draw }) => {
        const { camera: c, nav, renderer: r, warp, render } = tour
        if (flight && i > 60) warp.advance(1 / 30)
        nav.tick(1 / 30)
        if (flight && i === 61 && !warp.running) throw Error('Warp was not engaged')
        if (i >= 198 && !!nav.seated === flight) throw Error('Unexpected chair state')
        if (!draw) return
        const pos = c.position.clone(),
          q = c.quaternion.clone()
        if (window.walkPoses) {
          const [x, y, z, pitch, yaw, roll, fov] = window.walkPoses[i]
          c.position.set(x, y, z)
          c.rotation.set(pitch, yaw, roll, 'YXZ')
          c.fov = fov
          c.updateProjectionMatrix()
          c.updateMatrixWorld()
          render(9.5 + i / 30, false, false)
        } else {
          const ease = (a, b) => {
            const x = Math.min(1, Math.max(0, (i - a) / (b - a)))
            return x * x * (3 - 2 * x)
          }
          if (i === 0 || i === (flight ? 83 : 197)) window.lastPose = pos
          const past = window.lastPose
          // Smooth the camera cuts when the actual seat action changes eye position.
          const moving = flight ? i >= 84 && i < 142 : i >= 20 && i < 224
          if (flight && i >= 84 && i < 101) c.position.lerp(past, 1 - ease(83, 101))
          if (!flight) {
            if (i >= 198 && i < 223) {
              c.position.lerp(past, 1 - ease(197, 223))
              c.position.y += 0.25 * Math.sin(Math.PI * ease(197, 223))
            }
            c.rotation.x -= 0.17 * (ease(107, 175) - ease(188, 226))
          }
          c.fov = 96
          c.updateProjectionMatrix()
          render(9.5 + i / 30, true, !moving)
        }
        c.position.copy(pos)
        c.quaternion.copy(q)
        c.updateMatrixWorld()
        const gl = r.getContext()
        if (gl.getError()) throw Error('GL error')
        return [
          gl.canvas.toDataURL('image/jpeg', 0.976).split(',')[1],
          pos.z.toFixed(2),
          warp.frame.bearing,
          warp.frame.system,
          warp.frame.phase,
        ]
      },
      { i, flight, draw: draw || i === 0 || i === (flight ? 83 : 197) || i === frames - 1 },
    )
    if (!frame) continue
    assert.deepEqual(errors, [])
    if (flight && i === frames - 1) assert.equal(frame[3], 3)
    writeFileSync(file, Buffer.from(frame[0], 'base64'))
    if (selected.length || i % 30 === 0 || i === frames - 1)
      console.log(i, ...frame.slice(1), ((Date.now() - begin) * 0.001).toFixed(2))
  }
}
try {
  if (take === 'audio') {
    await page.route('**/audio.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
    )
    await page.goto(server.resolvedUrls.local[0] + 'audio.html')
  } else await prepare()
  if (take === 'controls') await controls()
  else if (take === 'audio') await audio()
  else await record()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}

async function controls() {
  // Use the game's responsive DOM. Keep only the controls used in these takes.
  await page.addStyleTag({
    content: `
    body,html,#experience {background:transparent!important}
    #view,#hint,#notice,#tray,#pauseGame,#vignette {visibility:hidden!important}
    * {transition:none!important;animation:none!important}
  `,
  })
  async function snapshot(name) {
    for (const [format, width, height] of [
      ['wide', 1440, 648],
      ['square', 810, 810],
      ['portrait', 540, 960],
    ]) {
      await page.setViewportSize({ width, height })
      await page.screenshot({ path: output + '/' + name + '-' + format + '.png', omitBackground: true })
    }
  }
  await snapshot('door')
  await key('e')
  await key('2')
  await snapshot('chair')
  await key('e')
  await snapshot('seated')
  await select()
  await snapshot('vesper')
  await key('j')
  await page.evaluate(() => tour.warp.advance(0.41))
  await snapshot('engaged')
}

// Render the game's Web Audio graph at the same timestamps as the recorded controls.
// Supply the lift synthesizer with an offline context only in this capture page.
async function audio() {
  await page.route('**/src/sound.js?recording', async (route) => {
    const response = await route.fetch()
    const body =
      (await response.text()) +
      `
      export function captureDoor(context, output, air) {
        ctx=context
        master=output
        airflow=air
        requested=true
        doorSound()
      }
    `
    await route.fulfill({ response, body })
  })
  for (const take of ['entry', 'warp']) {
    const raw = await page.evaluate(async (take) => {
      const { prepareSound, airBuffer, bridgeBed, interaction, duckAmbience, scheduleDrive } = await import(
        '/src/drive-audio.js'
      )
      const { transitDelay, duration } = await import('/src/course.js')
      const { captureDoor } = await import('/src/sound.js?recording')
      const entry = take === 'entry',
        seconds = entry ? 14 : 30
      const ctx = new OfflineAudioContext(2, 48000 * seconds, 48000)
      const master = ctx.createGain(),
        bed = ctx.createGain()
      master.gain.value = 0.8
      master.connect(ctx.destination)
      bed.connect(master)
      const air = airBuffer(ctx)
      if (!(await prepareSound(ctx)).every(Boolean)) throw Error('Missing game audio')
      const room = bridgeBed(ctx, bed)
      if (entry) {
        room.cabin.gain.setValueAtTime(0.44, 0)
        room.cabin.gain.setTargetAtTime(1, 1.1, 0.5)
        interaction(ctx, bed, air, 'sit', 198 / 30)
        const cue = ctx.createBufferSource()
        cue.buffer = await ctx.decodeAudioData(await (await fetch('/arrival.m4a')).arrayBuffer())
        cue.connect(ctx.destination)
        cue.start(20 / 30)
      } else {
        const extra = transitDelay(0, 3)
        interaction(ctx, bed, air, 'route', 24 / 30)
        interaction(ctx, bed, air, 'rise', 84 / 30)
        duckAmbience(bed.gain, 2, 0, extra)
        scheduleDrive(ctx, master, 2, 0, extra)
        bed.gain.setTargetAtTime(1, 2 + duration + extra, 0.18)
      }
      await Promise.resolve()
      const stop = entry && ctx.suspend(20 / 30)
      const rendered = ctx.startRendering()
      if (entry) {
        await stop
        captureDoor(ctx, master, air)
        await ctx.resume()
      }
      const sound = await rendered
      const left = sound.getChannelData(0),
        right = sound.getChannelData(1)
      const samples = new Float32Array(2 * left.length)
      for (let i = 0; i < left.length; i++) {
        samples[i * 2] = left[i]
        samples[i * 2 + 1] = right[i]
      }
      const data = new Uint8Array(samples.buffer)
      let binary = ''
      for (let i = 0; i < data.length; i += 16384)
        binary += String.fromCharCode(...data.subarray(i, i + 16384))
      return btoa(binary)
    }, take)
    writeFileSync(output + '/' + take + '.f32le', Buffer.from(raw, 'base64'))
  }
}
