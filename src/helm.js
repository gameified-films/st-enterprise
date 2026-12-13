import * as THREE from 'three'
import { panel } from './panels.js'

const { PI, sin, cos } = Math
function surface(color, metalness, roughness) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness })
}
function light(color, power = 1.35) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(power),
    toneMapped: false,
  })
}

const ivory = surface(0xf1f3f6, 0.1, 0.205)
const pearl = surface(0xbfc7cc, 0.23, 0.29)
const shadow = surface(0x68727d, 0.33, 0.38)
const pewter = surface(0x9a938b, 0.49, 0.32)
const chrome = surface(0xd6dce4, 0.87, 0.185)
const nickel = surface(0x707984, 0.72, 0.26)
const graphite = surface(0x1c2128, 0.32, 0.29)
const rubber = surface(0x0c1118, 0.05, 0.6)
const glass = surface(0x101d2a, 0.45, 0.115)
const inlay = surface(0xe2eff8, 0.24, 0.23)
const cool = light(0xdaefff)
const mint = light(0x87faff, 1.5)
const blue = light(0x37bfff)
const red = light(0xfe3015, 2.2)
const amber = light(0xffbe55, 1.7)
const ceramicRed = surface(0xb00308, 0.24, 0.17)
const enamel = ivory.clone()
enamel.vertexColors = true
const screenCover = new THREE.MeshStandardMaterial({
  color: 0xe7f2ff,
  metalness: 0.86,
  roughness: 0.12,
  transparent: true,
  opacity: 0.09,
  depthWrite: false,
  envMapIntensity: 0.8,
})

function add(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
function group(parent, ...pos) {
  return add(parent, new THREE.Group(), ...pos)
}
function mesh(parent, geo, mat, ...pos) {
  return add(parent, new THREE.Mesh(geo, mat), ...pos)
}
function cylinder(parent, mat, x, y, z, r, h, n = 20, baseR = r) {
  return mesh(parent, new THREE.CylinderGeometry(r, baseR, h, n), mat, x, y, z)
}
function rod(g, mat, a, b, r, n = 12, baseR = r) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b)
  const length = end.distanceTo(start)
  const mid = start.clone().lerp(end, 0.5)
  const shape = cylinder(g, mat, mid.x, mid.y, mid.z, r, length, n, baseR)
  shape.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize())
  return shape
}
function line(g, mat, points, width, smooth = false) {
  const nodes = points.map((p) => new THREE.Vector3(...p))
  if (smooth) {
    const path = new THREE.CatmullRomCurve3(nodes)
    return mesh(g, new THREE.TubeGeometry(path, 24, width, 8), mat)
  }
  for (let j = 1; j < points.length; j++) rod(g, mat, points[j - 1], points[j], width, 6)
}
function box(g, mat, x, y, z, w, h, d) {
  return mesh(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z)
}
function display(g, mat, x, y, z, w, d) {
  const face = mesh(g, new THREE.PlaneGeometry(w, d), mat, x, y, z)
  face.rotation.x = -PI / 2
  const cover = mesh(g, face.geometry, screenCover, x, y + 0.0008, z)
  cover.rotation.x = -PI / 2
  return face
}

// Connect a stack of x,z contours. The adjacent rings share their normals
// but the caps are separate so that the frame's broad faces stay flat.
function loft(g, mat, rings, x = 0, y = 0, z = 0) {
  const n = rings[0].length,
    last = rings.length - 1
  const positions = rings.flat(2),
    indices = []
  for (let j = 0; j < last; j++) {
    const start = j * n
    for (let i = 0; i < n; i++) {
      const a = start + i,
        b = start + ((i + 1) % n)
      indices.push(a, a + n, b, b, a + n, b + n)
    }
  }
  for (const side of [0, last]) {
    const start = positions.length / 3
    const ring = rings[side]
    const mid = ring.reduce((v, p) => [v[0] + p[0] / n, v[1] + p[1] / n, v[2] + p[2] / n], [0, 0, 0])
    positions.push(...ring.flat(), ...mid)
    for (let i = 0; i < n; i++) {
      const a = start + i,
        b = start + ((i + 1) % n)
      if (side) indices.push(start + n, b, a)
      else indices.push(start + n, a, b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  // Match the native primitives' attributes so the whole housing can batch.
  const uv = new Float32Array((positions.length / 3) * 2)
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    uv[j] = positions[i]
    uv[j + 1] = -positions[i + 2]
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return mesh(g, geometry, mat, x, y, z)
}

// Each lathe station has independent lateral and fore-aft radii, an
// eccentricity, and an optional undulating seam where the paint ends.
function column(g, mat, rows, n = 56) {
  const rings = rows.map(([y, w, d, z = 0, k = 0]) =>
    Array.from({ length: n }, (_, i) => {
      const a = (2 * PI * i) / n
      return [w * cos(a), y + k * cos(2 * a), z + d * sin(a)]
    }),
  )
  const body = loft(g, mat, rings)
  if (mat === enamel) {
    // Paint the soft occlusion under the overhanging console onto the stem.
    const attr = body.geometry.attributes.position
    const colors = new Float32Array(attr.count * 3)
    const top = rows.at(-1)[0]
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i)
      const shade = 1 - 0.68 * Math.exp((y - top) / 0.118)
      colors[3 * i] = shade
      colors[3 * i + 1] = shade + 0.015
      colors[3 * i + 2] = shade + 0.045
    }
    body.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }
  return body
}
function contour(w, d, r, steps) {
  const points = []
  for (let j = 0; j < 4; j++) {
    const x = (j === 0 || j === 3 ? 1 : -1) * (w / 2 - r)
    const z = (j < 2 ? 1 : -1) * (d / 2 - r)
    for (let i = 0; i <= steps; i++) {
      const a = ((j + i / steps) * PI) / 2
      points.push([x + r * cos(a), z + r * sin(a)])
    }
  }
  return points
}

// Swept, bevelled rectangular shells. 'rise' pitches only the top surface,
// so a console can sit flush on the table without a wedge-shaped air gap.
function shell(g, mat, x, y, z, w, h, d, radius, bevel, rise = 0, sweep = 0, steps = 4) {
  const b = Math.min(bevel, h * 0.46, radius * 0.9)
  const profile =
    b > 0
      ? [
          [b, -h / 2],
          [b * 0.29, -h / 2 + b * 0.29],
          [0, -h / 2 + b],
          [0, h / 2 - b],
          [b * 0.29, h / 2 - b * 0.29],
          [b, h / 2],
        ]
      : [
          [0, -h / 2],
          [0, h / 2],
        ]
  const rings = profile.map(([offset, hy]) => {
    const ring = contour(w - offset * 2, d - offset * 2, radius - offset, steps)
    const points = []
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j],
        next = ring[(j + 1) % ring.length]
      const count = sweep && Math.abs(a[0] - next[0]) > 0.3 ? 32 : 1
      for (let i = 0; i < count; i++) {
        const u = a[0] + ((next[0] - a[0]) * i) / count,
          v = a[1]
        const pitch = hy > 0 ? -rise * v : 0
        points.push([u, hy + pitch, v + sweep * u * u])
      }
    }
    return points
  })
  return loft(g, mat, rings, x, y, z)
}

function helmPedestal(g) {
  // The low bell elongates towards the aft-facing thrust levers.
  column(g, rubber, [
    [0.001, 0.406, 0.584, 0.084],
    [0.018, 0.436, 0.607, 0.083],
  ])
  column(g, pewter, [
    [0.012, 0.43, 0.604, 0.083],
    [0.016, 0.439, 0.609, 0.083],
    [0.031, 0.443, 0.612, 0.083],
    [0.049, 0.435, 0.601, 0.083],
    [0.078, 0.411, 0.575, 0.083],
    [0.122, 0.37, 0.524, 0.081],
    [0.177, 0.332, 0.48, 0.08],
    [0.205, 0.319, 0.462, 0.079],
    [0.22, 0.316, 0.45, 0.079],
  ])
  column(g, nickel, [
    [0.217, 0.317, 0.453, 0.08],
    [0.224, 0.318, 0.457, 0.08],
    [0.237, 0.316, 0.454, 0.08],
  ])
  column(g, chrome, [
    [0.236, 0.316, 0.454, 0.08],
    [0.243, 0.316, 0.453, 0.08],
  ])
  column(g, enamel, [
    [0.243, 0.314, 0.451, 0.08],
    [0.25, 0.312, 0.449, 0.08],
    [0.31, 0.287, 0.421, 0.08],
    [0.41, 0.255, 0.383, 0.08],
    [0.51, 0.231, 0.351, 0.08],
    [0.568, 0.221, 0.338, 0.08],
    [0.617, 0.223, 0.334, 0.08],
    [0.652, 0.236, 0.341, 0.08],
    [0.684, 0.27, 0.35, 0.08],
    [0.709, 0.324, 0.373, 0.08],
    [0.721, 0.352, 0.39, 0.08],
  ])
  column(g, shadow, [
    [0.691, 0.301, 0.366, 0.08],
    [0.708, 0.352, 0.39, 0.08],
    [0.726, 0.371, 0.394, 0.08],
  ])
  line(
    g,
    nickel,
    [
      [0, 0.016, -0.528],
      [0, 0.041, -0.525],
      [0, 0.125, -0.444],
      [0, 0.215, -0.376],
    ],
    0.0028,
    true,
  )
  line(
    g,
    nickel,
    [
      [0, 0.016, 0.695],
      [0, 0.041, 0.69],
      [0, 0.125, 0.606],
      [0, 0.215, 0.536],
    ],
    0.0028,
    true,
  )
}

// The three inset vertical displays have a ceramic frame, recessed black
// glass, castellated edge markings and a pair of illuminated side keys.
function portrait(g, variant) {
  shell(g, graphite, 0, 0, 0, 0.322, 0.016, 0.514, 0.029, 0.006)
  shell(g, chrome, 0, 0.009, 0, 0.31, 0.009, 0.502, 0.021, 0.004)
  shell(g, ivory, 0, 0.014, 0, 0.304, 0.011, 0.496, 0.019, 0.004)
  shell(g, rubber, 0, 0.02, 0, 0.248, 0.003, 0.454, 0.009, 0.001)
  display(g, panel('vertical', variant), 0, 0.022, 0, 0.238, 0.446)
  for (const s of [-1, 1]) {
    const x = 0.136 * s
    for (let j = -8; j <= 8; j++) {
      box(g, j % 6 === 0 ? blue : graphite, x, 0.02, -0.0001 + j * 0.0175, 0.012, 0.0018, 0.006)
    }
    box(g, s === 1 ? blue : mint, x, 0.02, s * 0.186, 0.007, 0.002, 0.046)
    for (const j of [-1, 1]) {
      shell(g, inlay, x, 0.022, 0.222 * j, 0.022, 0.006, 0.037, 0.005, 0.002, 0, 0, 2)
    }
  }
}

// The thrust quadrant is a drum with interleaved fins, separate chrome
// lever arms and coaxial grips. It projects from the center of the helm.
function quadrant(g) {
  shell(g, graphite, 0, 0, 0, 0.364, 0.046, 0.302, 0.146, 0.018, 0, 0, 9)
  shell(g, rubber, 0, 0.023, -0.017, 0.301, 0.005, 0.157, 0.051, 0.002)
  for (const s of [-1, 1]) {
    shell(g, nickel, s * 0.084, 0.026, 0.029, 0.112, 0.005, 0.161, 0.055, 0.001)
    shell(g, graphite, s * 0.084, 0.029, 0.03, 0.101, 0.003, 0.152, 0.05, 0.001)
    for (let j = 0; j < 5; j++)
      box(g, pearl, s * 0.084, 0.031, 0.042 + 0.01 * j, 0.056 - 0.006 * j, 0.0015, 0.002)
  }
  const drum = (x, w, r, m) => {
    cylinder(g, m, x, 0.057, -0.028, r, w, 30).rotation.z = PI / 2
  }
  drum(0, 0.273, 0.038, glass)
  drum(0, 0.031, 0.04, graphite)
  for (const s of [-1, 1]) {
    drum(0.116 * s, 0.061, 0.048, rubber)
    for (let j = 0; j < 6; j++) drum(s * (0.093 + j * 0.01), 0.0035, 0.051, nickel)
    drum(0.083 * s, 0.011, 0.051, chrome)
    drum(0.055 * s, 0.014, 0.043, chrome)
    drum(0.019 * s, 0.003, 0.039, amber)
    drum(0.147 * s, 0.004, 0.039, nickel)
    drum(0.15 * s, 0.005, 0.025, graphite)
    drum(0.154 * s, 0.003, 0.011, chrome)
    drum(0.156 * s, 0.002, 0.005, glass)
    rod(g, chrome, [s * 0.054, 0.071, -0.037], [s * 0.045, 0.119, -0.091], 0.009, 12)
    rod(g, chrome, [s * 0.012, 0.12, -0.092], [s * 0.077, 0.12, -0.092], 0.015, 20, 0.013)
    rod(g, ivory, [s * 0.012, 0.12, -0.092], [s * 0.032, 0.12, -0.092], 0.0156, 18)
    box(g, red, 0.008 * s, 0.098, -0.028, 0.008, 0.005, 0.008)
  }
}

function scanner(g, s) {
  // Angled supports and folding flat light bars beside the center display.
  const pole = group(g, s * 0.268, 1.056, -0.095)
  pole.rotation.x = -0.68
  shell(pole, nickel, 0, 0, 0, 0.073, 0.491, 0.043, 0.01, 0.003)
  shell(pole, ivory, 0, 0, 0.006, 0.083, 0.459, 0.044, 0.01, 0.004)
  box(pole, chrome, 0, 0, -0.022, 0.056, 0.032, 0.008)
  box(pole, pearl, 0, 0.007, 0.028, 0.032, 0.316, 0.002)
  box(pole, nickel, 0, 0.008, 0.029, 0.009, 0.297, 0.002)
  box(pole, mint, 0, 0.14, 0.03, 0.005, 0.028, 0.002)
  for (const j of [-1, 1]) {
    rod(pole, nickel, [0, j * 0.175, 0.027], [0, j * 0.175, 0.031], 0.009, 12)
    rod(pole, rubber, [0, j * 0.175, 0.031], [0, j * 0.175, 0.032], 0.004, 6)
  }
  cylinder(pole, graphite, 0, -0.175, 0, 0.029, 0.092, 24).rotation.z = PI / 2
  shell(pole, chrome, 0, -0.137, 0, 0.087, 0.018, 0.064, 0.012, 0.004)
  cylinder(pole, chrome, 0, 0.245, 0, 0.021, 0.084).rotation.z = PI / 2
  cylinder(pole, nickel, 0, 0.245, 0, 0.014, 0.088, 16).rotation.z = PI / 2
  cylinder(pole, rubber, 0, 0.245, 0, 0.007, 0.09, 6).rotation.z = PI / 2
  const arm = group(g, s * 0.545, 1.253, -0.25)
  arm.rotation.z = s * 0.025
  shell(arm, ivory, 0, 0, 0, 0.56, 0.028, 0.062, 0.008, 0.004)
  shell(arm, chrome, 0, -0.014, 0, 0.535, 0.008, 0.053, 0.008, 0.002)
  shell(arm, cool, 0, -0.019, 0, 0.502, 0.005, 0.036, 0.009, 0.002)
  box(arm, pearl, s * 0.266, 0, 0, 0.005, 0.0284, 0.0624)
  box(arm, cool, s * 0.22, 0, 0.031, 0.062, 0.005, 0.002)
  box(arm, pearl, s * 0.004, 0.014, 0, 0.432, 0.0015, 0.013)
  for (const j of [-1, 1]) {
    cylinder(arm, chrome, s * j * 0.231, 0.014, 0, 0.008, 0.003, 12)
    cylinder(arm, graphite, s * j * 0.231, 0.0155, 0, 0.004, 0.002, 6)
  }
  // Twin optics with a short gimballed foot.
  const p = group(g, s * 0.169, 0.946, -0.312)
  cylinder(p, chrome, 0, 0.009, 0, 0.053, 0.021, 28, 0.067)
  cylinder(p, ivory, 0, 0.021, 0, 0.047, 0.017, 28, 0.052)
  rod(p, ivory, [0, 0.022, 0], [0, 0.185, -0.019], 0.022, 20, 0.015)
  rod(p, nickel, [0, 0.138, -0.014], [0, 0.154, -0.017], 0.023)
  const lens = group(p, 0, 0.182, -0.021)
  lens.rotation.x = -0.22
  rod(lens, ivory, [0, 0, -0.047], [0, 0, 0.043], 0.043, 24, 0.03)
  rod(lens, nickel, [0, 0, -0.051], [0, 0, -0.047], 0.03, 24, 0.028)
  rod(lens, pearl, [0, 0, -0.054], [0, 0, -0.051], 0.027, 24, 0.023)
  rod(lens, chrome, [0, 0, -0.055], [0, 0, -0.054], 0.013, 20)
  rod(lens, graphite, [0, 0, -0.056], [0, 0, -0.055], 0.007, 8)
  rod(lens, pearl, [0, 0, 0.017], [0, 0, 0.023], 0.041, 24, 0.04)
  rod(lens, chrome, [0, 0, 0.043], [0, 0, 0.049], 0.027, 24, 0.035)
  rod(lens, glass, [0, 0, 0.049], [0, 0, 0.051], 0.023, 24, 0.025)
  rod(lens, nickel, [0, 0, 0.051], [0, 0, 0.053], 0.018, 20)
  rod(lens, mint, [0, 0, 0.053], [0, 0, 0.054], 0.012, 20)
  rod(lens, glass, [0, 0, 0.054], [0, 0, 0.055], 0.009, 20)
  rod(lens, blue, [0.003, 0.003, 0.055], [0.003, 0.003, 0.056], 0.0025, 10)
}

function centerConsole(g) {
  // A continuous molded spine, swept out along the athwartship axis.
  // The top contour follows the angle of the central glass exactly.
  shell(g, ivory, 0, 0.851, -0.238, 0.707, 0.082, 0.526, 0.176, 0.019, 0, 0, 10)
  shell(g, graphite, 0, 0.918, -0.277, 0.633, 0.058, 0.332, 0.092, 0.012)
  shell(g, graphite, 0, 0.875, -0.077, 0.622, 0.104, 0.524, 0.103, 0.019, 0.144)
  shell(g, graphite, 0, 0.771, 0.37, 0.425, 0.116, 0.595, 0.203, 0.026, 0, 0, 10)
  const angle = 0.285,
    z = 0.104,
    y = 0.926
  const center = new THREE.Shape()
  const profile = [
    [0.401, 0.785],
    [0.401, 0.839],
    [-0.202, 1.016],
    [-0.239, 1.009],
    [-0.272, 0.95],
    [-0.295, 0.84],
    [-0.25, 0.785],
  ]
  for (let i = 0; i < profile.length; i++) {
    const [u, v] = profile[i]
    if (i === 0) center.moveTo(-u, v)
    else center.lineTo(-u, v)
  }
  center.closePath()
  const geo = new THREE.ExtrudeGeometry(center, {
    depth: 0.344,
    bevelThickness: 0.016,
    bevelSize: 0.008,
    bevelSegments: 4,
  })
  mesh(g, geo, graphite, -0.172, 0, 0).rotation.y = PI / 2
  const spine = group(g, 0, y + 0.004, z)
  spine.rotation.x = angle
  portrait(spine, 1)
  quadrant(group(g, 0, 0.818, 0.529))
}

function outboard(g, s) {
  // Raised porcelain side pods, with a red-tipped control and inset chevrons.
  const pod = group(g, s * 1.714, 0.835, 0.123)
  pod.rotation.y = -s * 0.184
  shell(pod, ivory, 0, 0.032, 0, 0.27, 0.118, 0.705, 0.131, 0.021, 0.11, 0, 12)
  const face = group(pod, 0, 0.0915, 0)
  face.rotation.x = 0.10956
  shell(face, pearl, 0, 0.002, -0.061, 0.202, 0.007, 0.284, 0.073, 0.003)
  shell(face, graphite, 0, 0.006, -0.061, 0.19, 0.008, 0.272, 0.068, 0.003)
  display(face, panel('keys', s === 1 ? 2 : 3), 0, 0.011, 0.031, 0.155, 0.039)
  for (const j of [-1, 1]) {
    box(face, nickel, 0.062 * j, 0.022, -0.099, 0.015, 0.024, 0.125)
    box(face, cool, 0.062 * j, 0.035, -0.1, 0.006, 0.004, 0.114)
  }
  shell(face, rubber, 0, 0.022, -0.098, 0.09, 0.025, 0.166, 0.035, 0.01)
  for (let j = 0; j < 5; j++) {
    box(face, nickel, 0, 0.034, -0.06 + j * 0.009, 0.042 - j * 0.004, 0.003, 0.003)
  }
  cylinder(face, chrome, 0, 0.036, -0.117, 0.032, 0.015, 24, 0.041)
  cylinder(face, rubber, 0, 0.046, -0.117, 0.027, 0.006, 24, 0.031)
  rod(face, ivory, [0, 0.041, -0.117], [0, 0.145, -0.089], 0.016, 16, 0.026)
  rod(face, nickel, [0, 0.111, -0.098], [0, 0.149, -0.087], 0.018, 16)
  mesh(face, new THREE.SphereGeometry(0.034, 20, 12), ivory, 0, 0.15, -0.087)
  rod(face, chrome, [0, 0.155, -0.066], [0, 0.155, -0.061], 0.024, 20, 0.028)
  mesh(face, new THREE.SphereGeometry(0.022, 16, 10), ceramicRed, 0, 0.155, -0.069)
  rod(face, red, [0, 0.155, -0.049], [0, 0.155, -0.045], 0.012, 16)
  for (let i = 0; i < 3; i++) {
    const z = 0.113 + 0.052 * i
    for (const j of [-1, 1]) {
      const stripe = box(face, nickel, j * 0.033, 0.0025, z, 0.068, 0.004, 0.008)
      stripe.rotation.y = -0.34 * j
      const stripe2 = box(face, cool, j * 0.033, 0.005, z, 0.067, 0.001, 0.003)
      stripe2.rotation.y = stripe.rotation.y
    }
  }
}

function trimSlider(g, x, z, index, s) {
  // Short-travel ceramic faders in their own milled recesses.
  shell(g, pearl, x, 0.0015, z, 0.309, 0.003, 0.034, 0.012, 0.001, 0, 0, 3)
  shell(g, rubber, x, 0.003, z, 0.303, 0.003, 0.028, 0.01, 0.001, 0, 0, 3)
  box(g, nickel, x, 0.0045, z, 0.286, 0.0015, 0.003)
  for (let i = -8; i <= 8; i++) {
    box(
      g,
      i === 0 ? cool : shadow,
      x + i * 0.016,
      0.005,
      z - 0.009,
      0.0018,
      0.0013,
      i % 4 === 0 ? 0.008 : 0.003,
    )
  }
  const at = x + s * (index - 1) * (0.071 + 0.006 * s)
  shell(g, nickel, at, 0.007, z, 0.045, 0.006, 0.024, 0.006, 0.002, 0, 0, 2)
  shell(g, index === 0 ? mint : inlay, at, 0.011, z, 0.038, 0.004, 0.021, 0.005, 0.001, 0, 0, 2)
  for (const j of [-1, 0, 1]) box(g, graphite, at + j * 0.005, 0.013, z, 0.002, 0.001, 0.014)
}

function flightStation(g, s) {
  const index = s < 0 ? 0 : 1
  const wedge = group(g, s * 0.945, 0.825, 0.012)
  wedge.rotation.y = -s * 0.101
  shell(wedge, rubber, 0, 0.004, 0, 1.287, 0.023, 0.738, 0.061, 0.007)
  shell(wedge, graphite, 0, 0.046, 0, 1.273, 0.096, 0.722, 0.057, 0.009, 0.187)
  const p = group(wedge, 0, 0.095, 0)
  p.rotation.x = Math.atan(0.187)
  // The paired full-width navigation displays sit flush in lacquered lips.
  const x = 0.161 * s
  shell(p, nickel, x, 0.004, 0, 0.892, 0.012, 0.699, 0.033, 0.005)
  shell(p, glass, x, 0.011, 0, 0.885, 0.012, 0.691, 0.028, 0.005)
  display(p, panel('helm', index), x, 0.018, -0.112, 0.842, 0.422)
  display(p, panel('keys', index), x, 0.018, 0.214, 0.704, 0.176)
  for (const j of [-1, 1]) {
    box(p, j === s ? mint : pearl, x + j * 0.395, 0.018, 0.219, 0.004, 0.003, 0.186)
    for (let k = 0; k < 5; k++) {
      const z = 0.141 + k * 0.039
      box(p, rubber, x + j * 0.378, 0.023, z, 0.026, 0.011, 0.03)
      shell(
        p,
        k === 1 ? amber : k === 3 ? blue : nickel,
        x + j * 0.378,
        0.029,
        z,
        0.021,
        0.006,
        0.024,
        0.004,
        0.002,
        0,
        0,
        2,
      )
      box(p, cool, x + j * 0.378, 0.0325, z, 0.012, 0.001, 0.002)
    }
    for (const i of [-1, 1]) {
      cylinder(p, chrome, x + j * 0.432, 0.017, i * 0.323, 0.005, 0.003, 10)
    }
  }
  const alarm = group(p, -s * 0.459, 0.008, -0.069)
  shell(alarm, graphite, 0, -0.003, 0, 0.347, 0.024, 0.549, 0.033, 0.008)
  portrait(alarm, index * 2)
  for (let j = 0; j < 3; j++) trimSlider(p, -s * 0.457, 0.224 + j * 0.046, j, s)
  // Satin grooves along the forward-facing black fascia.
  for (const j of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const x = j * (0.444 + 0.013 * k)
      box(wedge, rubber, x, 0.081, -0.3615, 0.008, 0.053, 0.002)
    }
  }
  box(wedge, nickel, 0, 0.066, -0.3615, 0.721, 0.004, 0.002)
  box(wedge, cool, 0, 0.066, -0.363, 0.24, 0.003, 0.002)
  outboard(g, s)
  scanner(g, s)
}

export function makeHelm() {
  const g = new THREE.Group()
  g.name = 'Flight control • navigation and helm'
  helmPedestal(g)
  // Continuous shallow arc through both work stations.
  shell(g, shadow, 0, 0.694, -0.039, 3.542, 0.055, 0.688, 0.251, 0.02, 0, 0.052, 9)
  shell(g, pearl, 0, 0.715, -0.039, 3.728, 0.055, 0.742, 0.23, 0.014, 0, 0.052, 9)
  shell(g, mint, 0, 0.74, -0.039, 3.75, 0.009, 0.749, 0.228, 0.002, 0, 0.052, 9)
  shell(g, ivory, 0, 0.782, -0.039, 3.806, 0.084, 0.791, 0.206, 0.017, 0, 0.052, 10)
  shell(g, chrome, 0, 0.824, -0.039, 3.746, 0.006, 0.772, 0.21, 0.002, 0, 0.052, 8)
  shell(g, graphite, 0, 0.831, -0.039, 3.711, 0.014, 0.763, 0.21, 0.005, 0, 0.052, 8)
  centerConsole(g)
  for (const s of [-1, 1]) flightStation(g, s)
  return g
}

// Black contoured sensor handles rooted in the science console.
function handle(g, s) {
  const h = group(g, 0.151 * s, 0, 0.102)
  cylinder(h, chrome, 0, 0.014, 0, 0.062, 0.014, 20, 0.067)
  cylinder(h, rubber, 0, 0.032, 0, 0.047, 0.031, 20, 0.064)
  column(
    h,
    graphite,
    [
      [0.038, 0.049, 0.068, 0],
      [0.056, 0.038, 0.053, 0.004],
      [0.099, 0.027, 0.041, 0.015],
      [0.15, 0.024, 0.036, 0.007],
      [0.173, 0.027, 0.043, -0.009],
      [0.194, 0.031, 0.055, -0.04],
      [0.217, 0.034, 0.061, -0.049],
      [0.238, 0.033, 0.06, -0.055],
      [0.249, 0.024, 0.051, -0.054],
    ],
    20,
  )
  for (let i = 0; i < 4; i++) {
    rod(h, rubber, [0, 0.076 + i * 0.018, 0.012], [0, 0.081 + i * 0.018, 0.012], 0.031 - i * 0.0015, 14)
  }
  rod(h, chrome, [0, 0.222, 0.009], [0, 0.222, 0.018], 0.021, 16, 0.024)
  rod(h, ceramicRed, [0, 0.222, 0.018], [0, 0.222, 0.026], 0.016, 16, 0.018)
  rod(h, red, [0, 0.222, 0.026], [0, 0.222, 0.028], 0.011, 16)
  box(h, blue, 0.027 * s, 0.196, -0.033, 0.008, 0.01, 0.033)
  cylinder(h, nickel, 0, 0.249, -0.049, 0.017, 0.008, 18, 0.021)
  cylinder(h, rubber, 0, 0.255, -0.049, 0.016, 0.006, 18)
  for (let i = -1; i <= 1; i++) box(h, shadow, 0, 0.258, -0.049 + i * 0.007, 0.022, 0.003, 0.003)
  box(h, mint, 0, 0.248, -0.084, 0.015, 0.004, 0.004)
}

function taskLight(g, s) {
  const arm = group(g, s * 0.803, 0, -0.077)
  cylinder(arm, nickel, 0, 0.018, 0, 0.026, 0.041, 16, 0.041)
  cylinder(arm, graphite, 0, 0.046, 0, 0.017, 0.025, 16, 0.022)
  cylinder(arm, chrome, 0, 0.058, 0, 0.014, 0.007, 16, 0.017)
  line(
    arm,
    rubber,
    [
      [0, 0.048, 0],
      [0, 0.275, -0.018],
      [-s * 0.018, 0.391, -0.02],
      [-s * 0.062, 0.453, -0.01],
      [-s * 0.129, 0.46, 0.009],
      [-s * 0.198, 0.42, 0.038],
      [-s * 0.247, 0.366, 0.058],
    ],
    0.009,
    true,
  )
  rod(arm, chrome, [-s * 0.236, 0.378, 0.054], [-s * 0.256, 0.355, 0.061], 0.013)
  rod(arm, graphite, [-s * 0.256, 0.355, 0.061], [-s * 0.301, 0.306, 0.081], 0.021, 16, 0.013)
  rod(arm, nickel, [-s * 0.289, 0.319, 0.075], [-s * 0.293, 0.315, 0.077], 0.021, 16, 0.02)
  rod(arm, cool, [-s * 0.301, 0.306, 0.081], [-s * 0.305, 0.302, 0.082], 0.019, 16)
}

function sensorDial(g, x, z, s) {
  const knob = group(g, x, 1.091, z)
  cylinder(knob, rubber, 0, 0.001, 0, 0.043, 0.005, 24)
  cylinder(knob, chrome, 0, 0.004, 0, 0.033, 0.006, 24, 0.039)
  cylinder(knob, graphite, 0, 0.014, 0, 0.031, 0.018, 24)
  cylinder(knob, nickel, 0, 0.025, 0, 0.028, 0.004, 24, 0.031)
  cylinder(knob, rubber, 0, 0.027, 0, 0.019, 0.002, 24)
  for (let j = 0; j < 18; j++) {
    const a = (j * PI) / 9
    box(knob, shadow, 0.031 * sin(a), 0.014, 0.031 * cos(a), 0.002, 0.015, 0.002).rotation.y = a
  }
  knob.rotation.y = 0.64 * s
  box(knob, s === 1 ? amber : mint, 0, 0.029, -0.018, 0.004, 0.002, 0.016)
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.35
    box(
      g,
      pearl,
      x + 0.051 * sin(a),
      1.091,
      z - 0.051 * cos(a),
      0.002,
      0.002,
      i === 0 ? 0.011 : 0.006,
    ).rotation.y = -a
  }
}

export function makePodium() {
  const g = new THREE.Group()
  g.name = 'Science • standing scanner station'
  column(
    g,
    rubber,
    [
      [0.001, 0.351, 0.336],
      [0.018, 0.371, 0.345],
    ],
    40,
  )
  column(
    g,
    pewter,
    [
      [0.015, 0.369, 0.349],
      [0.025, 0.373, 0.355],
      [0.037, 0.373, 0.354],
      [0.105, 0.337, 0.329],
      [0.208, 0.286, 0.273, 0, 0.025],
      [0.312, 0.245, 0.237, 0, 0.062],
      [0.373, 0.226, 0.223, 0, 0.085],
    ],
    40,
  )
  column(
    g,
    nickel,
    [
      [0.37, 0.227, 0.224, 0, 0.085],
      [0.38, 0.226, 0.224, 0, 0.085],
    ],
    40,
  )
  column(
    g,
    enamel,
    [
      [0.379, 0.226, 0.224, 0, 0.085],
      [0.39, 0.223, 0.22, 0, 0.085],
      [0.488, 0.193, 0.199, 0, 0.055],
      [0.645, 0.163, 0.171, 0, 0.014],
      [0.765, 0.15, 0.152],
      [0.84, 0.151, 0.153],
      [0.902, 0.171, 0.166],
      [0.924, 0.191, 0.189],
      [0.947, 0.25, 0.231],
      [0.962, 0.291, 0.262],
    ],
    40,
  )
  column(
    g,
    nickel,
    [
      [0.948, 0.253, 0.234],
      [0.964, 0.302, 0.273],
    ],
    40,
  )
  for (const s of [-1, 1]) {
    const profile = [
      [0.3, 0.225],
      [0.433, 0.199],
      [0.631, 0.171],
      [0.765, 0.152],
      [0.84, 0.153],
      [0.902, 0.166],
      [0.924, 0.189],
      [0.947, 0.231],
    ]
    line(
      g,
      shadow,
      profile.map(([y, r]) => [0, y, r * s]),
      0.0016,
      true,
    )
  }
  shell(g, pearl, 0, 0.969, 0, 1.706, 0.043, 0.623, 0.183, 0.016, 0, 0.069, 7)
  shell(g, ivory, 0, 1.003, 0, 1.804, 0.073, 0.703, 0.177, 0.017, 0, 0.069, 7)
  shell(g, graphite, 0, 1.04, 0, 1.721, 0.008, 0.615, 0.143, 0.003, 0, 0.069, 6)
  shell(g, cool, 0, 1.045, 0, 1.635, 0.005, 0.559, 0.148, 0.002, 0, 0.069, 6)
  shell(g, graphite, 0, 1.06, -0.012, 1.66, 0.031, 0.443, 0.095, 0.009, 0, 0.069, 6)
  shell(g, graphite, 0, 1.058, 0.089, 0.531, 0.064, 0.533, 0.17, 0.018)
  display(g, panel('keys', 5), 0, 1.092, -0.037, 0.414, 0.103)
  shell(g, rubber, 0, 1.09, 0.219, 0.174, 0.005, 0.096, 0.023, 0.002)
  for (let j = -1; j <= 1; j++) {
    shell(g, nickel, j * 0.051, 1.096, 0.22, 0.037, 0.009, 0.059, 0.006, 0.002, 0, 0, 2)
    shell(g, graphite, j * 0.051, 1.103, 0.22, 0.033, 0.009, 0.054, 0.005, 0.002, 0, 0, 2)
    box(g, j === 0 ? amber : mint, j * 0.051, 1.108, 0.208, 0.019, 0.001, 0.005)
    box(g, shadow, j * 0.051, 1.108, 0.228, 0.022, 0.001, 0.006)
  }
  for (const s of [-1, 1]) {
    sensorDial(g, 0.151 * s, 0.233, s)
    const bank = group(g, s * 0.522, 1.076, 0.01)
    bank.rotation.y = -s * 0.086
    shell(bank, nickel, 0, 0.001, 0, 0.464, 0.005, 0.328, 0.015, 0.002)
    shell(bank, glass, 0, 0.004, 0, 0.457, 0.005, 0.322, 0.012, 0.002)
    display(bank, panel('square', s === 1 ? 4 : 5), 0, 0.007, 0, 0.444, 0.306)
    for (let j = 0; j < 8; j++) {
      shell(bank, nickel, (j - 3.5) * 0.049, 0.003, 0.183, 0.043, 0.009, 0.019, 0.004, 0.002, 0, 0, 2)
      box(bank, j === 6 ? amber : mint, (j - 3.5) * 0.049, 0.008, 0.183, 0.036, 0.002, 0.013)
    }
    handle(group(g, 0, 1.089, 0), s)
    taskLight(group(g, 0, 1.075, 0), s)
  }
  return g
}
