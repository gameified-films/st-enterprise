// Port and starboard workstations. All measurements are in metres in bay space.
// Local +Z points into the bridge. The deck and chairs are placed by the room.
import * as THREE from 'three'
import { roundedBox } from './rounded.js'
import { panel } from './panels.js'

const { PI, sin, cos } = Math
const front = PI / 2
const up = -PI / 2
const v3 = (x, y, z) => new THREE.Vector3(x, y, z)
const finish = (color, metalness, roughness) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors: true })
const lit = (color, strength = 1) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(strength),
    toneMapped: false,
  })
const ceramic = finish(0xf1f3f6, 0.12, 0.23)
const porcelain = finish(0xc8cdd2, 0.28, 0.31)
const enamel = finish(0x98a0ae, 0.37, 0.34)
const edge = finish(0xceced0, 0.71, 0.23)
const chrome = finish(0xc3c9d4, 0.89, 0.15)
const darkMetal = finish(0x465366, 0.66, 0.32)
const seal = finish(0x202731, 0.21, 0.34)
const cavity = finish(0x070a11, 0.14, 0.45)
const lacquer = finish(0x101a25, 0.42, 0.12)
const glass = lit(0xe6faff, 1.19)
const bulb = lit(0xffe9c9, 1.45)
const hot = lit(0xffb769, 1.15)
const blue = lit(0x62baef, 1.15)
const red = lit(0xff3c49)
const whitePrint = lit(0xd1dce5)
const diode = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
const smokedGlass = new THREE.MeshStandardMaterial({
  color: 0x040a10,
  metalness: 0.04,
  roughness: 0.1,
  transparent: true,
  opacity: 0.24,
  envMapIntensity: 0.8,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
})
const boxGeo = new THREE.BoxGeometry()
const planeGeo = new THREE.PlaneGeometry()
const solids = new Map()

function put(parent, item, x, y, z, pitch = 0) {
  item.position.set(x, y, z)
  if (pitch) item.rotation.x = pitch
  parent.add(item)
  return item
}
function group(parent, x = 0, y = 0, z = 0, pitch = 0) {
  return put(parent, new THREE.Group(), x, y, z, pitch)
}
function mesh(parent, geo, mat, x, y, z, pitch) {
  return put(parent, new THREE.Mesh(geo, mat), x, y, z, pitch)
}
function block(parent, mat, x, y, z, w, h, d, r = 0, pitch = 0) {
  if (!r) {
    const b = mesh(parent, boxGeo, mat, x, y, z, pitch)
    b.scale.set(w, h, d)
    return b
  }
  const key = [w, h, d, r].join(',')
  if (!solids.has(key)) solids.set(key, roundedBox(w, h, d, 1, r))
  return mesh(parent, solids.get(key), mat, x, y, z, pitch)
}
function face(parent, mat, x, y, z, w, h, pitch = 0) {
  const b = mesh(parent, planeGeo, mat, x, y, z, pitch)
  b.scale.set(w, h, 1)
  return b
}
function stud(parent, mat, x, y, z, r, h, pitch = 0, steps = 16) {
  const key = 'r' + steps
  if (!solids.has(key)) solids.set(key, new THREE.CylinderGeometry(1, 1, 1, steps))
  const b = mesh(parent, solids.get(key), mat, x, y, z, pitch)
  b.scale.set(r, h, r)
  return b
}
function disk(parent, mat, x, y, z, r, pitch = 0, steps = 20) {
  const key = 'd' + steps
  if (!solids.has(key)) solids.set(key, new THREE.CircleGeometry(1, steps))
  const b = mesh(parent, solids.get(key), mat, x, y, z, pitch)
  b.scale.set(r, r, 1)
  return b
}
function tube(parent, mat, path, r, segments = 18) {
  const curved = new THREE.CubicBezierCurve3(...path.map((p) => v3(...p)))
  return mesh(parent, new THREE.TubeGeometry(curved, segments, r, 7, false), mat, 0, 0, 0)
}
// Extrude a Y/Z wall profile across an interval in X.
function wall(parent, mat, x, width, outline, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([y, z]) => new THREE.Vector2(-z, y)))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  const b = mesh(parent, geo, mat, x - width / 2 + bevel, 0, 0)
  b.rotation.y = front
  return b
}
function cap(parent, mat, x, y, z, w, d, h, r) {
  const shape = new THREE.Shape()
  const a = w / 2,
    b = d / 2
  shape.moveTo(-a + r, b)
  shape.lineTo(a - r, b)
  shape.quadraticCurveTo(a, b, a, b - r)
  shape.lineTo(a, -b + r)
  shape.quadraticCurveTo(a, -b, a - r, -b)
  shape.lineTo(-a + r, -b)
  shape.quadraticCurveTo(-a, -b, -a, -b + r)
  shape.lineTo(-a, b - r)
  shape.quadraticCurveTo(-a, b, -a + r, b)
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, curveSegments: 4, bevelEnabled: false })
  return mesh(parent, g, mat, x, y, z, up)
}

let glow
function halo(parent, x, y, z, d) {
  if (!glow) {
    const map = document.createElement('canvas')
    map.width = map.height = 96
    const c = map.getContext('2d')
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    for (const [r, a] of [
      [0, 1],
      [0.15, 0.66],
      [0.29, 0.26],
      [0.55, 0.068],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,185,117,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
    const texture = new THREE.CanvasTexture(map)
    texture.colorSpace = THREE.SRGBColorSpace
    glow = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  }
  face(parent, glow, x, y, z, d, d)
}

let atlas
// Manufacturing legends, bay names and service markings share a single map.
function decal(parent, row, x, y, z, w, h, pitch = 0) {
  if (!atlas) {
    const tile = document.createElement('canvas')
    tile.width = 1024
    tile.height = 1024
    const c = tile.getContext('2d')
    const labels = [
      'FLIGHT CONTROL',
      'NAVIGATION',
      'ENGINEERING',
      'SCIENCES',
      'COMMUNICATIONS',
      'OPERATIONS',
      'POWER TRANSFER',
      'AUXILIARY CONTROL',
      'OPTICAL LINK',
      'SIGNAL GAIN',
      'SENSOR ARRAY',
      'DATA MATRIX',
      'ACCESS PANEL',
      'LOCAL CONTROL',
      'CHANNEL SELECT',
      'SYSTEM STATUS',
    ]
    labels.forEach((str, i) => {
      c.save()
      c.translate(0, i * 64)
      c.fillStyle = '#0e1620'
      c.fillRect(0, 0, 1024, 64)
      c.fillStyle = '#e4ebef'
      c.fillRect(0, 0, 12, 64)
      c.fillRect(17, 0, 4, 64)
      c.fillStyle = '#cf4c32'
      c.fillRect(29, 0, 35, 64)
      c.font = '600 42px Arial, sans-serif'
      c.fillStyle = '#ffffff'
      let pos = 96
      for (const ch of str) {
        c.fillText(ch, pos, 47)
        pos += c.measureText(ch).width + 9
      }
      c.font = '500 24px monospace'
      c.fillStyle = '#bdd5e0'
      c.fillText('LC  0' + (i + 17) + '    70' + (i % 5) + '  /  A', 711, 42)
      for (let j = 0; j < 11; j++) c.fillRect(966 + j * 5, 13, 1 + ((j * 7) % 3), 37)
      c.restore()
    })
    const map = new THREE.CanvasTexture(tile)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    atlas = new THREE.MeshBasicMaterial({ map, toneMapped: false })
  }
  const key = 'label' + row
  if (!solids.has(key)) {
    const g = new THREE.PlaneGeometry()
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 0.94 - 0.88 * uv.getY(i)) / 16)
    solids.set(key, g)
  }
  mesh(parent, solids.get(key), atlas, x, y, z, pitch).scale.set(w, h, 1)
}

function warmLamp(parent, x, y, z, r, pitch = 0, scale = 1) {
  const g = group(parent, x, y, z, pitch)
  const sides = r > 0.06 ? 40 : 20
  stud(g, darkMetal, 0, 0, 0, r * 1.38, 0.012, front, sides)
  stud(g, chrome, 0, 0, 0.009, r * 1.21, 0.01, front, sides)
  disk(g, hot, 0, 0, 0.015, r * 1.02, 0, sides)
  disk(g, bulb, 0, 0, 0.016, r * 0.82, 0, sides)
  disk(g, glass, 0, r * 0.07, 0.0167, r * 0.53, 0, sides)
  halo(g, 0, 0, 0.021, r * 10 * scale)
}

function screw(parent, x, y, z, r = 0.006) {
  disk(parent, darkMetal, x, y, z, r, 0, 10)
  disk(parent, chrome, x, y, z + 0.001, r * 0.78, 0, 10)
  face(parent, seal, x, y, z + 0.0015, r * 1.15, r * 0.25).rotation.z = 0.7854
}

function underDesk(parent) {
  // Kickboard, rear wall and recessed cool-air grilles.
  wall(
    parent,
    porcelain,
    0,
    3.73,
    [
      [0.008, 0.015],
      [0.008, 0.48],
      [0.04, 0.48],
      [0.19, 0.339],
      [0.54, 0.339],
      [0.59, 0.407],
      [0.75, 0.43],
      [0.92, 0.42],
      [0.92, 0.015],
    ],
    0.005,
  )
  block(parent, darkMetal, 0, 0.024, 0.484, 3.7, 0.035, 0.026)
  block(parent, edge, 0, 0.185, 0.355, 3.71, 0.025, 0.026)
  block(parent, seal, 0, 0.667, 0.451, 3.76, 0.171, 0.05)
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.715
    block(parent, enamel, x, 0.482, 0.353, 0.687, 0.16, 0.032, 0.012)
    for (let i = 0; i < 5; i++) {
      const y = 0.426 + i * 0.027
      block(parent, cavity, x, y, 0.371, 0.646, 0.014, 0.01)
      block(parent, edge, x, y + 0.01, 0.377, 0.647, 0.006, 0.008, 0, -0.22)
    }
    block(parent, darkMetal, x, 0.272, 0.342, 0.006, 0.15, 0.009)
  }
  block(parent, chrome, 0, 0.716, 0.66, 3.69, 0.032, 0.545, 0.013)
  block(parent, seal, 0, 0.737, 0.66, 3.72, 0.028, 0.565, 0.01)
}

function displays(parent, variant) {
  const screen = group(parent, 0, 1.285, 0.298, -0.205)
  block(screen, porcelain, 0, 0, -0.1, 3.81, 0.754, 0.186)
  block(screen, seal, 0, 0.015, -0.007, 3.653, 0.605, 0.028, 0.013)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.887
    const id = (variant + 4 + i) % 6
    block(screen, enamel, x, 0.008, 0.014, 0.829, 0.571, 0.036, 0.013)
    block(screen, chrome, x, 0.075, 0.036, 0.804, 0.456, 0.016, 0.008)
    block(screen, lacquer, x, 0.075, 0.045, 0.79, 0.45, 0.014)
    face(screen, panel('square', id), x, 0.075, 0.053, 0.773, 0.435)
    face(screen, smokedGlass, x, 0.075, 0.054, 0.778, 0.44)
    // Deep cast horizontal grooves below each screen.
    for (let k = 0; k < 4; k++) {
      block(screen, cavity, x, -0.178 - k * 0.029, 0.035, 0.765, 0.019, 0.013)
      block(screen, edge, x, -0.165 - k * 0.029, 0.037, 0.766, 0.008, 0.012)
    }
    for (const side of [-1, 1]) {
      const tx = x + side * 0.406
      block(screen, ceramic, tx, 0.016, 0.051, 0.04, 0.409, 0.046, 0.007)
      block(screen, glass, tx, 0.035, 0.079, 0.024, 0.166, 0.011, 0.004)
      for (let p = 0; p < 4; p++)
        face(screen, (id + p) % 5 === 0 ? blue : darkMetal, tx, 0.15 + p * 0.017, 0.075, 0.019, 0.009)
    }
  }
  // Brushed hood and compact rows of indicator lamps.
  wall(
    parent,
    porcelain,
    0,
    3.76,
    [
      [1.594, 0.04],
      [1.594, 0.279],
      [1.672, 0.391],
      [1.83, 0.493],
      [1.887, 0.481],
      [1.893, 0.04],
    ],
    0.014,
  )
  block(parent, darkMetal, 0, 1.621, 0.29, 3.69, 0.039, 0.042, 0.006)
  block(parent, chrome, 0, 1.869, 0.474, 3.72, 0.054, 0.062, 0.015)
  const hood = group(parent, 0, 1.755, 0.446, 0.47)
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.744
    if (j % 2 === 0) {
      block(hood, enamel, x, 0, 0, 0.706, 0.212, 0.054, 0.012)
      for (let i = -2; i <= 2; i++) {
        warmLamp(hood, x + i * 0.128, -0.029, 0.03, 0.034, 0, 0.9)
        if (i % 2 === 0) face(hood, darkMetal, x + i * 0.128, 0.061, 0.031, 0.065, 0.013)
      }
      for (let i = 0; i < 7; i++) disk(hood, i % 3 ? glass : hot, x + (i - 3) * 0.079, 0.076, 0.031, 0.012)
    } else {
      block(hood, darkMetal, x, 0, 0, 0.724, 0.208, 0.052, 0.012)
      block(hood, porcelain, x, 0.037, 0.032, 0.69, 0.099, 0.015)
      for (let i = -5; i <= 5; i++) {
        const tx = x + i * 0.056
        stud(hood, seal, tx, -0.054, 0.038, 0.019, 0.02, front, 10)
        block(hood, (i + variant) % 3 === 0 ? red : edge, tx, -0.054, 0.054, 0.027, 0.022, 0.023)
        face(hood, cavity, tx, 0.05, 0.043, 0.028, 0.036)
        face(hood, (i + variant) % 4 === 0 ? blue : glass, tx, 0.05, 0.044, 0.019, 0.013)
      }
    }
  }
  // Panoramic upper instrument strip and an overhanging cowl.
  block(parent, seal, 0, 2.19, 0.098, 3.785, 0.668, 0.19)
  block(parent, chrome, 0, 2.216, 0.215, 3.523, 0.584, 0.055, 0.023)
  block(parent, lacquer, 0, 2.216, 0.246, 3.492, 0.574, 0.023, 0.011)
  face(parent, panel('panorama', variant % 6), 0, 2.216, 0.259, 3.445, 0.55)
  face(parent, smokedGlass, 0, 2.216, 0.26, 3.455, 0.56)
  for (let k = 1; k < 6; k++)
    block(parent, darkMetal, ((k - 3) * 3.445) / 6, 2.216, 0.261, 0.0035, 0.55, 0.003)
  for (const s of [-1, 1]) {
    block(parent, porcelain, 1.813 * s, 2.216, 0.22, 0.114, 0.589, 0.081, 0.009)
    block(parent, darkMetal, 1.813 * s, 2.366, 0.266, 0.083, 0.195, 0.011)
    for (let i = 0; i < 10; i++) face(parent, enamel, 1.813 * s, 2.282 + i * 0.018, 0.273, 0.073, 0.005)
    block(parent, edge, 1.813 * s, 2.073, 0.266, 0.086, 0.213, 0.019)
    face(parent, panel('vertical', variant % 6), 1.813 * s, 2.073, 0.277, 0.071, 0.188)
  }
  wall(
    parent,
    ceramic,
    0,
    3.776,
    [
      [2.519, 0.025],
      [2.519, 0.327],
      [2.695, 0.438],
      [2.752, 0.493],
      [2.866, 0.505],
      [2.866, 0.025],
    ],
    0.012,
  )
  block(parent, edge, 0, 2.532, 0.353, 3.762, 0.036, 0.057, 0.008)
  block(parent, porcelain, 0, 2.772, 0.493, 3.79, 0.083, 0.035, 0.009)
  block(parent, chrome, 0, 2.813, 0.513, 3.721, 0.009, 0.012)
  for (let i = -4; i <= 4; i++) warmLamp(parent, 0.392 * i, 2.662, 0.429, 0.039, 0.5)
  decal(parent, variant % 6, 0, 2.775, 0.514, 0.65, 0.042)
}

// Join adjacent rings of the pedestal into one band. The straight side walls
// inherit the taper from the curved front all the way back to the wall.
function pedestalBand(parent, mat, y, r, top, rt) {
  const depth = 0.829,
    steps = 24
  const xyz = [],
    uv = [],
    indices = []
  function ring(y, r, t) {
    xyz.push(-r, y, 0.001)
    uv.push(0, t)
    for (let i = 0; i <= steps; i++) {
      const a = PI * (i / steps - 0.5)
      xyz.push(r * sin(a), y, depth + r * cos(a))
      uv.push((i + 1) / (steps + 2), t)
    }
    xyz.push(r, y, 0.001)
    uv.push(1, t)
  }
  ring(y, r, 0)
  ring(top, rt, 1)
  for (let i = 0, n = steps + 3; i < n - 1; i++) {
    indices.push(i, i + 1, i + n, i + n, i + 1, i + n + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  mesh(parent, g, mat, 0, 0, 0)
}

let etching
function serviceMarkings(plate) {
  if (!etching) {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 792
    const ctx = c.getContext('2d')
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#dae1e4'
    ctx.fillStyle = '#dce3e6'
    ctx.lineWidth = 7
    const trace = (definition) => ctx.stroke(new Path2D(definition))
    for (let i = 0; i < 2; i++) {
      ctx.save()
      if (i) {
        ctx.translate(640, 0)
        ctx.scale(-1, 1)
      }
      trace('M194 318 L194 114 Q194 88 168 88 H91 Q59 88 59 120 V405')
      trace('M62 439 V672 Q62 702 94 702 H216 V603 Q216 555 248 555 H303')
      trace('M220 303 V117 Q220 65 169 65 H89 Q35 65 35 117 V160')
      trace('M108 207 L103 175 L129 139 L151 175 L144 207 L106 207')
      trace('M115 196 L140 196 M128 171 V188')
      for (let j = 0; j < 5; j++) {
        ctx.fillRect(97, 609 + 12 * j, 67 + (j % 2) * 13, 4)
      }
      ctx.restore()
    }
    ctx.font = 'bold 18px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('L 04', 126, 260)
    ctx.fillText('R 04', 514, 260)
    for (let j = 0; j < 6; j++) {
      const w = 123 + j * 18
      ctx.fillRect(320 - w / 2, 324 + j * 35, w, 6)
    }
    const map = new THREE.CanvasTexture(c)
    map.anisotropy = 4
    map.colorSpace = THREE.SRGBColorSpace
    etching = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  }
  face(plate, etching, 0, 0.238, 0.084, 0.388, 0.475)
}

function sideTower(parent, side, variant) {
  const g = group(parent, side * 2.045, 0, 0)
  // D-section kickplate and wraparound consoles. The radiused front is tangent
  // to the straight cheeks, so the access panel continues around the corner.
  const contour = [
    [0, 0.225],
    [0.024, 0.225],
    [0.04, 0.216],
    [0.329, 0.172],
    [0.34, 0.172],
    [0.341, 0.192],
    [0.355, 0.195],
    [0.371, 0.195],
    [0.372, 0.203],
    [0.382, 0.21],
    [0.674, 0.21],
    [0.681, 0.206],
    [0.683, 0.198],
    [0.695, 0.198],
    [0.7, 0.216],
    [0.711, 0.223],
    [0.872, 0.223],
    [0.893, 0.216],
    [0.901, 0.207],
    [0.901, 0],
  ]
  for (let i = 0; i < contour.length - 1; i++) {
    const [y, r] = contour[i],
      [top, rt] = contour[i + 1]
    const mat = i < 5 ? edge : i === 7 || (i >= 10 && i <= 13) ? darkMetal : ceramic
    pedestalBand(g, mat, y, r, top, rt)
  }
  block(g, ceramic, 0, 0.895, 0.42, 0.423, 0.014, 0.827)
  for (let i = 0; i < 3; i++) {
    const y = 0.401 + i * 0.036
    const strip = new THREE.CylinderGeometry(0.212, 0.212, 0.014, 16, 1, true, -0.49, 0.98)
    mesh(g, strip, glass, 0, y, 0.829)
  }
  stud(g, darkMetal, 0, 0.702, 1.052, 0.046, 0.016, front)
  stud(g, edge, 0, 0.702, 1.062, 0.04, 0.006, front)
  screw(g, 0, 0.702, 1.067, 0.01)
  // Recessed curved white light in each end of the counter.
  const wedge = new THREE.CircleGeometry(0.179, 20, PI + 0.14, PI - 0.28)
  mesh(g, wedge, edge, 0, 0.904, 0.835, up)
  const lens = new THREE.CircleGeometry(0.144, 20, PI + 0.16, PI - 0.32)
  mesh(g, lens, glass, 0, 0.907, 0.858, up)
  cap(g, edge, 0, 0.903, 0.747, 0.35, 0.163, 0.012, 0.022)
  cap(g, seal, 0, 0.916, 0.747, 0.319, 0.111, 0.006, 0.012)
  face(g, panel('keys', (variant + (side > 0 ? 1 : 3)) % 6), 0, 0.923, 0.749, 0.234, 0.083, up)
  stud(g, chrome, -side * 0.132, 0.927, 0.749, 0.021, 0.016)
  // Sloping column, backlit key panels and annunciator lamp.
  wall(
    g,
    ceramic,
    0,
    0.427,
    [
      [0.912, 0.018],
      [0.912, 0.655],
      [1.014, 0.697],
      [1.45, 0.633],
      [2.443, 0.408],
      [2.716, 0.481],
      [2.858, 0.523],
      [2.858, 0.018],
    ],
    0.012,
  )
  const plate = group(g, 0, 1.65, 0.624, -0.198)
  block(plate, edge, 0, 0, 0, 0.435, 1.06, 0.105, 0.035)
  block(plate, enamel, 0, 0, 0.062, 0.414, 1.023, 0.037, 0.015)
  block(plate, darkMetal, 0, -0.301, 0.084, 0.086, 0.42, 0.022, 0.009)
  block(plate, glass, 0, -0.318, 0.097, 0.053, 0.375, 0.009, 0.004)
  for (const s of [-1, 1]) {
    const x = 0.128 * s
    screw(plate, s * 0.156, -0.465, 0.085, 0.01)
    screw(plate, s * 0.156, 0.46, 0.085, 0.01)
    block(plate, porcelain, x, -0.252, 0.083, 0.138, 0.323, 0.016, 0.008)
    block(plate, darkMetal, x, -0.252, 0.092, 0.114, 0.289, 0.009)
    for (let row = 0; row < 5; row++) {
      const y = -0.15 - row * 0.051
      stud(plate, chrome, x - s * 0.021, y, 0.11, 0.015, 0.033, front, 10)
      disk(plate, row === 3 ? blue : glass, x - s * 0.021, y, 0.127, 0.008, 0, 10)
      face(plate, (row + variant) % 4 ? whitePrint : hot, x + s * 0.023, y, 0.101, 0.022, 0.015)
    }
    for (let j = -1; j <= 1; j++) {
      const y = j * 0.05 - 0.251
      for (let k = 0; k < 2; k++)
        face(plate, whitePrint, x + s * 0.023, y - 0.013 - 0.004 * k, 0.101, 0.024, 0.0015)
    }
  }
  serviceMarkings(plate)
  decal(plate, 12, 0, -0.025, 0.087, 0.32, 0.022)
  const sconce = group(g, 0, 2.35, 0.556, -0.08)
  stud(sconce, ceramic, 0, 0, -0.038, 0.149, 0.206, front, 32)
  stud(sconce, edge, 0, 0, 0.07, 0.133, 0.033, front, 32)
  warmLamp(sconce, 0, 0, 0.09, 0.087, 0, 1.14)
  block(g, darkMetal, 0, 2.738, 0.535, 0.186, 0.273, 0.063, 0.016)
  block(g, glass, 0, 2.738, 0.571, 0.126, 0.219, 0.018, 0.008)
  for (const s of [-1, 1]) {
    // Side handhold and three printed chevrons in the return of the housing.
    const cheek = group(g, s * 0.213, 2.021, 0.393)
    cheek.rotation.y = s * front
    cheek.rotation.z = -s * 0.17
    block(cheek, enamel, 0, 0, 0.001, 0.107, 0.241, 0.005, 0.002)
    block(cheek, darkMetal, 0, 0, 0.003, 0.079, 0.217, 0.004, 0.002)
    block(cheek, chrome, -s * 0.012, 0, 0.006, 0.041, 0.193, 0.009, 0.004)
    for (let k = 0; k < 3; k++)
      for (const j of [-1, 1]) {
        const stripe = face(cheek, seal, s * 0.105, 0.067 * k - 0.056 + j * 0.012, 0.002, 0.034, 0.008)
        stripe.rotation.z = s * j * 0.7854
      }
  }
}

// The central drum sweeps out of the bench, then recedes toward the two seats.
// The outline and each inlay follow the same profile at a different inset.
function desktop(parent, mat, y, h, inset, bevel) {
  const r = 0.383 - inset,
    base = 0.138
  const s = new THREE.Shape()
  s.moveTo(-1.895 + inset, 0.324 - inset)
  s.lineTo(1.895 - inset, 0.324 - inset)
  s.lineTo(1.895 - inset, -0.299 + inset)
  s.bezierCurveTo(1.56, -0.31 + inset, 0.91, -0.196 + inset, 0.49, -0.242 + inset)
  s.quadraticCurveTo(0.37, -0.25 + inset, r * cos(0.43), -base - r * sin(0.43))
  s.absarc(0, -base, r, -0.43, -PI + 0.43, true)
  s.quadraticCurveTo(-0.37, -0.25 + inset, -0.49, -0.242 + inset)
  s.bezierCurveTo(-0.91, -0.196 + inset, -1.56, -0.31 + inset, -1.895 + inset, -0.299 + inset)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: h,
    curveSegments: 18,
    bevelEnabled: !!bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  return mesh(parent, geo, mat, 0, y, 0, up)
}

function switchStrip(parent, x, z, id) {
  const bank = group(parent, x, 0.027, z)
  block(bank, edge, 0, 0, 0, 0.34, 0.015, 0.087, 0.007)
  block(bank, cavity, 0, 0.008, 0, 0.319, 0.011, 0.068)
  for (let i = 0; i < 7; i++) {
    const tx = (i - 3) * 0.044
    const isOn = (i + id) % 5 < 2
    block(bank, isOn ? porcelain : darkMetal, tx, 0.017, 0, 0.034, 0.015, 0.05, 0, isOn ? 0.17 : -0.17)
    face(bank, i === id ? red : i % 3 ? blue : glass, tx, 0.028, -0.008, 0.026, 0.009, up)
  }
}

function selector(parent, x, z) {
  const grip = group(parent, x, 0.023, z)
  stud(grip, chrome, 0, 0, 0, 0.032, 0.021)
  stud(grip, seal, 0, 0.012, 0, 0.022, 0.018)
  stud(grip, edge, 0, 0.045, 0.006, 0.009, 0.065, 0.21, 10)
  stud(grip, seal, 0, 0.078, 0.013, 0.017, 0.034, 0.21, 12)
  disk(grip, blue, 0, 0.096, 0.016, 0.01, up + 0.21, 12)
}

function deskLamp(deck, s) {
  const mount = group(deck, s * 0.379, 0.014, -0.215)
  stud(mount, edge, 0, 0.007, 0, 0.044, 0.014)
  stud(mount, seal, 0, 0.016, 0, 0.036, 0.008)
  const g = group(mount, 0, 0.018, 0, -0.214)
  stud(g, chrome, 0, 0.01, 0, 0.028, 0.032)
  stud(g, enamel, 0, 0.036, 0, 0.024, 0.03)
  // Piano light. An arched white stem encloses the light guide.
  const profile = [
    [0, 0.051, 0],
    [0, 0.522, 0.013],
    [s * 0.143, 0.602, 0.397],
    [s * 0.337, 0.434, 0.507],
  ]
  tube(g, ceramic, profile, 0.0168)
  tube(
    g,
    chrome,
    profile.map(([x, y, z]) => [x - s * 0.013, y, z]),
    0.005,
  )
  tube(
    g,
    glass,
    profile.map(([x, y, z]) => [x, y - 0.013, z]),
    0.006,
  )
  const tip = group(g, s * 0.331, 0.442, 0.502, 0.98)
  stud(tip, chrome, 0, 0, 0, 0.022, 0.044, front, 24)
  stud(tip, porcelain, 0, 0, 0.047, 0.027, 0.088, front, 32)
  stud(tip, darkMetal, 0, 0, 0.094, 0.031, 0.019, front, 32)
  stud(tip, chrome, 0, 0, 0.104, 0.029, 0.004, front, 32)
  disk(tip, glass, 0, 0, 0.107, 0.026, 0, 32)
  halo(tip, 0, 0, 0.112, 0.136)
  // A short articulating gooseneck above each outer keyboard.
  const base = group(deck, s * 1.491, 0.014, -0.266)
  stud(base, chrome, 0, 0.011, 0, 0.03, 0.022)
  const stalk = group(base, 0, 0.019, 0, -0.214)
  stud(stalk, seal, 0, 0, 0, 0.018, 0.028)
  tube(
    stalk,
    chrome,
    [
      [0, 0.012, 0],
      [0.04 * s, 0.327, 0.04],
      [0.053 * s, 0.298, 0.206],
      [0.064 * s, 0.256, 0.295],
    ],
    0.009,
    13,
  )
  const outer = group(stalk, 0.064 * s, 0.256, 0.295, 0.595)
  stud(outer, porcelain, 0, 0, 0, 0.022, 0.078, front)
  stud(outer, chrome, 0, 0, 0.045, 0.025, 0.016, front)
  disk(outer, bulb, 0, 0, 0.054, 0.021)
  halo(outer, 0, 0, 0.057, 0.114)
}

function controls(parent, variant) {
  const deck = group(parent, 0, 0.878, 0.693, 0.214)
  desktop(deck, ceramic, -0.08, 0.068, 0.013, 0.012)
  desktop(deck, chrome, 0, 0.006, 0.019, 0.002)
  desktop(deck, seal, 0.007, 0.004, 0.031, 0)
  desktop(deck, lacquer, 0.012, 0.002, 0.042, 0)
  // Recessed drum with a glass instrument and radial detents.
  stud(deck, edge, 0, 0.017, 0.138, 0.345, 0.008, 0, 72)
  stud(deck, seal, 0, 0.022, 0.138, 0.334, 0.009, 0, 72)
  disk(deck, panel('dial', variant % 6), 0, 0.0275, 0.138, 0.317, up, 84)
  disk(deck, smokedGlass, 0, 0.029, 0.138, 0.317, up, 84)
  for (let i = 0; i < 48; i++) {
    const a = (i * 2 * PI) / 48
    const line = face(
      deck,
      i % 4 === 0 ? blue : whitePrint,
      0.325 * sin(a),
      0.028,
      0.138 + 0.325 * cos(a),
      0.003,
      i % 4 ? 0.006 : 0.015,
      up,
    )
    line.rotateZ(-a)
  }
  for (let i = -1; i <= 1; i++) {
    const x = 0.109 * i
    stud(deck, edge, x, 0.021, -0.249, 0.047, 0.014)
    stud(deck, cavity, x, 0.031, -0.249, 0.04, 0.015)
    disk(deck, [red, blue, hot][i + 1], x, 0.04, -0.249, 0.029, up)
    disk(deck, darkMetal, x, 0.041, -0.249, 0.023, up)
    stud(deck, edge, x, 0.045, -0.249, 0.014, 0.011)
  }
  for (const s of [-1, 1]) {
    const id = (variant + (s > 0 ? 1 : 0)) % 6
    // The two inner key banks follow the radius of the central instrument.
    for (let i = 0; i < 5; i++) {
      const a = 0.107 + i * 0.137
      const key = group(deck, s * 0.385 * cos(a), 0.014, 0.138 - 0.385 * sin(a))
      key.rotation.y = s * a
      block(key, edge, 0, 0.004, 0, 0.073, 0.009, 0.047, 0.004)
      block(key, seal, 0, 0.009, 0, 0.063, 0.006, 0.04)
      block(key, i === 1 ? porcelain : darkMetal, 0, 0.014, 0, 0.054, 0.01, 0.031, 0.004)
      face(key, [blue, glass, whitePrint, id % 2 ? red : blue, hot][i], s * 0.009, 0.02, 0, 0.024, 0.007, up)
    }
    const inner = group(deck, s * 0.842, 0, -0.023)
    inner.rotation.y = s * 0.017
    // Back-painted glass and screen, with aluminium leaf around the bezel.
    block(inner, chrome, 0, 0.018, -0.015, 0.75, 0.012, 0.442, 0.006)
    block(inner, seal, 0, 0.024, -0.015, 0.739, 0.01, 0.428, 0.005)
    face(inner, panel('helm', id), 0, 0.03, -0.015, 0.725, 0.406, up)
    face(inner, smokedGlass, 0, 0.031, -0.015, 0.73, 0.411, up)
    selector(inner, -s * 0.434, 0.173)
    decal(inner, s > 0 ? 10 : 11, 0, 0.02, 0.212, 0.276, 0.017, up)
    const outer = group(deck, s * 1.537, 0, 0)
    outer.rotation.y = -s * 0.072
    cap(outer, edge, 0, 0.015, -0.014, 0.552, 0.486, 0.012, 0.027)
    block(outer, seal, 0, 0.029, -0.047, 0.495, 0.007, 0.362, 0.003)
    face(outer, panel('square', (id + 2) % 6), 0, 0.034, -0.047, 0.475, 0.348, up)
    face(outer, smokedGlass, 0, 0.035, -0.047, 0.48, 0.353, up)
    switchStrip(outer, -s * 0.066, 0.184, id)
    stud(outer, chrome, s * 0.176, 0.036, 0.188, 0.045, 0.019)
    stud(outer, seal, s * 0.176, 0.055, 0.188, 0.037, 0.025)
    disk(outer, porcelain, s * 0.176, 0.069, 0.188, 0.031, up)
    face(outer, blue, s * 0.176, 0.07, 0.17, 0.006, 0.021, up)
    selector(deck, s * 1.24, 0.167)
    deskLamp(deck, s)
  }
}

// Bake soft occlusion into the metal and ceramic surfaces in bay coordinates.
// In particular, the footwell and the metal lips under each screen are shielded
// from the broad overhead light. Don't tint the emissive display surfaces.
function recessLighting(bay) {
  const p = new THREE.Vector3()
  const ramp = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b)
  bay.updateMatrixWorld()
  bay.traverse((o) => {
    if (!o.isMesh) return
    const lampColor = o.material.isMeshBasicMaterial && !o.material.map ? o.material.color : null
    if (!lampColor && !o.material.vertexColors) return
    // Keep the shared primitive data intact until the room is batched.
    const source = o.geometry,
      geo = new THREE.BufferGeometry()
    geo.index = source.index
    geo.attributes = { ...source.attributes }
    const positions = geo.attributes.position
    // Consistent indexing allows beveled plates and standard primitives to
    // share a batch. Keep all solid indicator colors in a single draw call.
    if (!geo.index) {
      const indices = new Uint16Array(positions.count)
      for (let i = 0; i < indices.length; i++) indices[i] = i
      geo.setIndex(new THREE.BufferAttribute(indices, 1))
    }
    const colors = new Float32Array(positions.count * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    o.geometry = geo
    if (lampColor) {
      for (let i = 0; i < positions.count; i++) lampColor.toArray(colors, i * 3)
      o.material = diode
      return
    }
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld)
      const x = Math.abs(p.x),
        y = p.y,
        z = p.z
      const wallShade = 1 - ramp(0.2, 0.76, z)
      const centre = 1 - ramp(1.8, 1.975, x)
      const footwell = centre * (1 - ramp(0.72, 0.8, y)) * (1 - ramp(0.41, 0.9, z))
      const edgeShade = ramp(1.45, 1.86, x) * centre
      const monitor = centre * ramp(0.82, 1.01, y) * (1 - ramp(1.61, 1.72, y))
      const cowl = ramp(2.42, 2.53, y) * (1 - ramp(2.53, 2.755, y))
      const lamp = ramp(1.79, 1.94, x) * ramp(2.08, 2.33, y) * (1 - ramp(2.38, 2.62, y))
      let light = 1 - 0.17 * wallShade - 0.18 * edgeShade - 0.29 * cowl * wallShade
      light *= 1 - footwell * (0.37 + 0.35 * ramp(0.15, 0.72, y))
      light *= 0.68 + 0.32 * ramp(0, 0.29, y)
      light *= 1 - 0.31 * monitor * ramp(1.33, 1.595, y)
      light *= 1 - 0.15 * wallShade * ramp(2.66, 2.88, y)
      colors[i * 3] = light * (1 - 0.14 * monitor + 0.12 * lamp)
      colors[i * 3 + 1] = light * (1 - 0.035 * monitor - 0.03 * lamp)
      colors[i * 3 + 2] = light * (1 + 0.15 * monitor - 0.11 * lamp - 0.08 * footwell)
    }
  })
}

export function makeBay(variant = 0) {
  const bay = new THREE.Group()
  bay.name = 'Bridge station ' + (variant + 1)
  underDesk(bay)
  displays(bay, variant)
  controls(bay, variant)
  for (const side of [-1, 1]) sideTower(bay, side, variant)
  recessLighting(bay)
  return bay
}
