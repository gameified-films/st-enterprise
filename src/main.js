import './style.css'
import { threshold } from './layout.js'
import { setupOpening } from './opening.js'
import * as T from 'three'
import { buildRoom } from './room.js'
import { updateSpace } from './space.js'
import { updatePanels } from './panels.js'
import { audioPosition } from './sound.js'
import { navigation } from './navigation.js'
import { controls } from './ui.js'
import { movementDetail } from './motion.js'
import { bridgeVisibility } from './visibility.js'
import { createLens } from './lens.js'
const canvas = document.getElementById('view')
const loading = document.getElementById('loading')
const inspection = import.meta.env.DEV && new URLSearchParams(location.search).has('test')
const opening = setupOpening(inspection)
function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.029, 30)
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(
    info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '',
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarse = matchMedia('(pointer: coarse)').matches
  const lens = createLens(renderer, camera)
  let pending = true,
    low = false,
    last = 0,
    gameTime = 0,
    lastFrame = -1000,
    motion = -1000
  function size(fast = false) {
    low = fast
    const limit = fast ? 238000 : software ? 1820000 : coarse ? 1780000 : 3400000
    const ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(limit / (innerWidth * innerHeight)))
    renderer.setSize(
      Math.max(2, Math.floor(innerWidth * ratio)),
      Math.max(2, Math.floor(innerHeight * ratio)),
      false,
    )
  }
  size()
  T.DefaultLoadingManager.onLoad = () => {
    pending = false
    if (inspection) {
      document.body.dataset.ready = '1'
      loading.hidden = true
    } else requestAnimationFrame(frame)
  }
  const room = buildRoom(scene, !(inspection && new URLSearchParams(location.search).has('cinematic')))
  const cull = bridgeVisibility(room.room, room.effects.hud)
  const simplify = movementDetail(room.room, software)
  const ui = controls(room.effects)
  const nav = navigation(camera, canvas, room, ui)
  ui.bind(nav)
  opening.bind(nav, ui)
  // Warm the bridge programs and textures during the loading frame. Once
  // warm, the closed lift is a complete occluder until a leaf starts moving.
  let warm = false
  function render(t, quick = false) {
    room.room.visible = !warm || nav.aperture > 0 || camera.position.z <= threshold
    if (room.room.visible) cull(camera)
    warm = true
    simplify(quick)
    updateSpace(t, room.effects.group.visible)
    updatePanels(t)
    room.effects.update(camera, reduced ? 0 : t, nav.aperture)
    audioPosition(camera, nav.aperture)
    if (quick) renderer.render(scene, camera)
    else lens.render(scene)
  }
  function frame(ms) {
    requestAnimationFrame(frame)
    const dt = (ms - last) * 0.001
    last = ms
    if (document.hidden || pending || (opening.active && document.body.dataset.ready)) return
    gameTime += dt
    const moved = nav.tick(dt) || frame.wasLit !== room.effects.group.visible
    frame.wasLit = room.effects.group.visible
    if (moved && document.body.dataset.ready) motion = ms
    const fast = software && ms - motion < 315 && document.body.dataset.ready === '1'
    if (!moved && fast === low && ms - lastFrame < (software ? 3800 : reduced ? 250 : 0)) return
    if (low !== fast) size(fast)
    render(gameTime, fast)
    lastFrame = ms
    if (!document.body.dataset.ready) {
      document.body.dataset.ready = '1'
      loading.classList.add('done')
      setTimeout(() => {
        loading.hidden = true
      }, 500)
      opening.ready()
    }
  }
  window.addEventListener('resize', () => {
    size()
    nav.projection()
  })
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    pending = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    pending = false
    warm = false
    nav.projection()
  })
  if (inspection) window.tour = { scene, camera, renderer, room, nav, render, lens }
}
function failed(reason) {
  document.getElementById('boot').classList.add('error')
  document.getElementById('boot').textContent =
    'The bridge needs WebGL 2. Enable hardware acceleration or try a current browser.'
  console.error(reason)
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      start()
    } catch (error) {
      failed(error)
    }
  }),
)
