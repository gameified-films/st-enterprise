import * as THREE from 'three'
import { roundedBox } from './rounded.js'

const { PI, sin, cos } = Math
const V = THREE.Vector3
const surface = (color, roughness, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })

function leatherGrain() {
  const n = 128
  const data = new Uint8Array(n * n * 4)
  let seed = 194
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const value = 152 + (seed >>> 26)
    data[i] = value
    data[i + 1] = value + 30
    data[i + 2] = value
    data[i + 3] = 255
  }
  const texture = new THREE.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const grain = leatherGrain()
const upholstery = (color) =>
  surface(color, 0.52, 0.02, {
    bumpMap: grain,
    bumpScale: 0.021,
    roughnessMap: grain,
    vertexColors: true,
  })
const black = upholstery(0x18191c)
const red = upholstery(0x80291f)
const midnight = upholstery(0x202330)
const darkSeam = surface(0x0c0d0f, 0.49)
const redSeam = surface(0x671910, 0.49)
const pearl = surface(0xf1f3f6, 0.26, 0.12, { vertexColors: true })
const pearlRail = surface(0xf1f3f6, 0.26, 0.12)
const shadow = surface(0xb4b6bb, 0.31, 0.2, { vertexColors: true })
const alloy = surface(0xbfc6ce, 0.29, 0.66)
const chrome = surface(0xe7ebf2, 0.12, 0.9)
const joint = surface(0x242632, 0.34, 0.42)
const plate = surface(0x727684, 0.21, 0.84)
const luminous = new THREE.MeshBasicMaterial({ color: 0x8edcff, toneMapped: false })

function put(group, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material)
  group.add(part)
  part.position.set(x, y, z)
  return part
}

function box(g, m, x, y, z, w, h, l, r = 0.002, segments = 1) {
  return put(g, roundedBox(w, h, l, segments, r), m, x, y, z)
}

function disc(g, mat, y, height, top, bottom = top, x = 0, z = 0, count = 40) {
  return put(g, new THREE.CylinderGeometry(top, bottom, height, count), mat, x, y, z)
}

function welt(g, mat, radius, points, closed = false, segments = points.length) {
  const curve = new THREE.CatmullRomCurve3(points, closed)
  put(g, new THREE.TubeGeometry(curve, segments, radius, 6, closed), mat)
}

// Sweep a closed cross section along an open path. Every surface has a second
// coordinate in metres for consistent grain density on the upholstery.
function sweep(g, material, rings, profile, at, cap = false) {
  const positions = [],
    uv = [],
    indices = [],
    colors = []
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < profile; j++) {
      const [x, y, z, u, v, occlusion = 1] = at(i, j)
      colors.push(occlusion, occlusion, occlusion)
      positions.push(x, y, z)
      uv.push(u * 5, v * 5)
      if (i === 0) continue
      const a = (i - 1) * profile + j
      const b = (i - 1) * profile + ((j + 1) % profile)
      indices.push(a, a + profile, b + profile, a, b + profile, b)
    }
  }
  if (cap) {
    const end = (rings - 1) * profile
    for (let i = 1; i < profile - 1; i++) {
      indices.push(0, i, i + 1, end, end + i + 1, end + i)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return put(g, geometry, material)
}

// Bake contact shadows into the shaped upholstery so they remain stable
// against the bright floor tiles, even when dynamic shadows are disabled.
const near = (distance, radius) => 1 - THREE.MathUtils.smoothstep(Math.abs(distance), 0, radius)

const pillow = [
  [0.004, -0.5],
  [0.64, -0.5],
  [0.89, -0.455],
  [0.96, -0.38],
  [0.992, -0.255],
  [1, -0.11],
  [1, 0.07],
  [0.988, 0.214],
  [0.958, 0.331],
  [0.904, 0.407],
  [0.83, 0.45],
  [0.72, 0.47],
  [0.565, 0.496],
  [0.4, 0.512],
  [0.25, 0.52],
  [0.12, 0.524],
  [0.004, 0.525],
]
const casing = [
  [0.004, -0.5],
  [0.56, -0.5],
  [0.84, -0.495],
  [0.945, -0.455],
  [0.988, -0.335],
  [1, -0.16],
  [1, 0.23],
  [0.993, 0.35],
  [0.975, 0.466],
  [0.95, 0.5],
  [0.83, 0.5],
  [0.66, 0.5],
  [0.4, 0.5],
  [0.21, 0.5],
  [0.004, 0.5],
]
const recessed = [
  [0.004, -0.305],
  [0.4, -0.305],
  [0.62, -0.304],
  [0.687, -0.304],
  [0.72, -0.318],
  [0.737, -0.377],
  [0.747, -0.446],
  [0.758, -0.487],
  [0.776, -0.5],
  [0.941, -0.5],
  [0.968, -0.473],
  [0.991, -0.398],
  [1, -0.259],
  [1, 0.13],
  [0.981, 0.32],
  [0.004, 0.32],
]

// The same shaped leather blank can be mounted horizontally or as a curved,
// reclining backrest. A separate rolled edge follows the actual seat contours.
function cushion(
  g,
  material,
  {
    w,
    l,
    h,
    y,
    z,
    back = false,
    tilt = 0,
    curve = 0,
    arch = 0,
    taper = 0,
    seam,
    seamRadius = 0.0026,
    layers = pillow,
    power = 0.3,
    count = 64,
  },
) {
  const p = 2 / power
  function point(i, j) {
    const a = (j / count) * 2 * PI
    const [s, thickness] = layers[i]
    const r = s / Math.pow(Math.pow(Math.abs(cos(a)), p) + Math.pow(Math.abs(sin(a)), p), 1 / p)
    const u = r * cos(a)
    const v = r * sin(a)
    const x = ((u * w) / 2) * (1 - v * taper)
    const t = (v * l) / 2 - arch * u * u * (v + 1) * 0.5
    // Keep the centre softly crowned, blending into a squarer perimeter.
    // A superellipse alone would introduce diagonal specular ridges here.
    const crown = 0.525 - 0.021 * u * u - 0.023 * v * v
    const loft =
      layers === pillow && thickness > 0
        ? THREE.MathUtils.lerp(crown, thickness, THREE.MathUtils.smoothstep(s, 0.46, 0.893))
        : thickness
    const d = h * loft + curve * u * u - tilt * t
    let shade
    if (back) {
      const contact =
        material === black
          ? 0.52 * near(y + t - 0.55, 0.14) + 0.37 * near(y + t - 1.103, 0.065)
          : 0.55 * near(y + t - 0.72, 0.115) + 0.35 * near(y + t - 0.47, 0.095)
      shade = 1 - contact
      if (layers === recessed && thickness < 0) shade *= 1 - 0.21 * near(s - 0.72, 0.078)
    } else if (material === pearl) {
      shade = 0.86 - 0.37 * near(y + d - 0.47, 0.032)
    } else if (material === black) {
      shade = 1 - 0.74 * near(z + t - 0.159 + 0.05 * u * u, 0.192) - 0.17 * s ** 4
    } else {
      const side = near(Math.abs(x) - 0.251, 0.093) * THREE.MathUtils.smoothstep(z + t, -0.254, -0.07)
      const rear = near(z + t - 0.197 + 0.115 * u * u, 0.131)
      shade = 1 - 0.62 * Math.max(side, rear)
    }
    return back
      ? [x, y + t, z - d, x + d * 0.3, t + d * 0.24, shade]
      : [x, y + d, z + t, x + d * 0.3, t + d * 0.24, shade]
  }
  sweep(g, material, layers.length, count, point, true)
  if (seam) {
    const path = Array.from({ length: count }, (_, j) => new V(...point(6, j)))
    welt(g, seam, seamRadius, path, true, count * 2)
  }
}

function crewBase(g) {
  box(g, joint, 0, 0.0035, 0, 0.482, 0.007, 0.482)
  box(g, chrome, 0, 0.007, 0, 0.478, 0.006, 0.478)
  box(g, plate, 0, 0.0095, 0, 0.462, 0.004, 0.462)
  for (let i = 0; i < 4; i++) {
    // A tapered cast-alloy spider, with the arms running over the footplate corners.
    const arm = new THREE.Shape()
    arm.moveTo(0.022, 0.105)
    arm.bezierCurveTo(0.04, 0.045, 0.144, 0.031, 0.343, 0.021)
    arm.lineTo(0.343, 0.013)
    arm.lineTo(0.06, 0.013)
    arm.quadraticCurveTo(0.03, 0.013, 0.022, 0.03)
    arm.closePath()
    const casting = new THREE.ExtrudeGeometry(arm, {
      depth: 0.017,
      bevelSize: 0.003,
      bevelThickness: 0.005,
      bevelSegments: 2,
      curveSegments: 9,
    })
    casting.translate(0, 0, -0.0085)
    put(g, casting, chrome).rotation.y = ((i + 0.5) * PI) / 2
  }
  disc(g, chrome, 0.065, 0.102, 0.026, 0.041)
  disc(g, joint, 0.116, 0.006, 0.027)
  disc(g, chrome, 0.225, 0.218, 0.023, 0.025)
  disc(g, chrome, 0.35, 0.052, 0.036, 0.031)
  disc(g, joint, 0.374, 0.007, 0.037)
  disc(g, chrome, 0.389, 0.025, 0.079, 0.04)
  disc(g, joint, 0.401, 0.01, 0.091)
  for (const side of [-1, 1]) {
    box(g, chrome, 0, 0.393, 0.093 * side, 0.063, 0.022, 0.197, 0.005).rotation.x = -0.15 * side
  }
}

// Upholstered bucket shell. Each station specifies the hem and top edge of the
// right half [hem X, hem Z, rim X, rim Z, rim height]. The seat wings flow
// continuously into the back, with a deeper recess on the side-station version.
function crewShell(g, wall, material, seam) {
  const form = wall
    ? [
        [0, 0.219, 0, 0.295, 0.831],
        [0.125, 0.206, 0.124, 0.28, 0.827],
        [0.19, 0.184, 0.189, 0.262, 0.808],
        [0.228, 0.158, 0.224, 0.244, 0.759],
        [0.251, 0.131, 0.247, 0.217, 0.704],
        [0.267, 0.099, 0.274, 0.176, 0.671],
        [0.273, 0.054, 0.285, 0.113, 0.654],
        [0.272, -0.006, 0.29, 0.018, 0.645],
        [0.268, -0.093, 0.287, -0.083, 0.631],
        [0.262, -0.161, 0.279, -0.154, 0.612],
        [0.252, -0.199, 0.265, -0.188, 0.575],
        [0.245, -0.213, 0.251, -0.215, 0.519],
      ]
    : [
        [0, 0.215, 0, 0.297, 0.931],
        [0.134, 0.199, 0.111, 0.287, 0.93],
        [0.184, 0.177, 0.172, 0.273, 0.922],
        [0.223, 0.141, 0.195, 0.262, 0.892],
        [0.247, 0.11, 0.209, 0.245, 0.811],
        [0.264, 0.077, 0.229, 0.21, 0.708],
        [0.27, 0.037, 0.252, 0.166, 0.629],
        [0.269, -0.019, 0.268, 0.124, 0.591],
        [0.264, -0.086, 0.279, 0.012, 0.571],
        [0.255, -0.146, 0.27, -0.117, 0.561],
        [0.243, -0.19, 0.254, -0.177, 0.544],
        [0.237, -0.211, 0.242, -0.214, 0.514],
      ]
  const stations = [
    ...form
      .slice(1)
      .reverse()
      .map(([x, z, tx, tz, y]) => [-x, z, -tx, tz, y]),
    ...form,
  ]
  const base = new THREE.CatmullRomCurve3(stations.map(([x, z]) => new V(x, 0.414, z)))
  const rim = new THREE.CatmullRomCurve3(stations.map(([, , tx, tz, y]) => new V(tx, y, tz)))
  const count = 72
  const profile = [
    [0, -0.006, 0],
    [0, 0.006, 0],
    [0, 0.016, 0.004],
    [0, 0.021, 0.013],
    [0.15, 0.023, 0.012],
    [0.44, 0.024, 0],
    [0.71, 0.023, -0.006],
    [1, 0.02, -0.024],
    [1, 0.018, -0.012],
    [1, 0.013, -0.004],
    [1, 0.005, 0],
    [1, -0.006, 0],
    [1, -0.014, -0.004],
    [1, -0.019, -0.012],
    [1, -0.021, -0.024],
    [0.71, -0.024, -0.006],
    [0.42, -0.03, 0],
    [0.18, -0.025, 0.011],
    [0, -0.019, 0.013],
    [0, -0.014, 0.004],
  ]
  const edge = []
  sweep(
    g,
    material,
    count + 1,
    profile.length,
    (i, j) => {
      const u = i / count
      const [t, d, offset] = profile[j]
      const origin = base.getPoint(u)
      const p = origin.clone().lerp(rim.getPoint(u), t)
      const tangent = base.getTangent(u).lerp(rim.getTangent(u), t)
      const normal = new V(-tangent.z, 0, tangent.x).normalize()
      const end = Math.max(0, Math.abs(2 * u - 1) * 9 - 8)
      p.addScaledVector(normal, d * (1 - 0.86 * end * end))
      p.y += offset - (p.y - 0.469) * 0.73 * end * end
      if (j === 10) edge.push(p)
      const shade = 1 - (d < 0 ? 0.58 : 0.17) * near(p.y - 0.45, 0.18)
      return [p.x, p.y, p.z, 1.45 * u, p.y + d * 0.25, shade]
    },
    true,
  )
  welt(g, seam, 0.00185, edge, false, 108)
}

function crewChair(g, wall) {
  const leather = wall ? midnight : red
  const thread = wall ? darkSeam : redSeam
  crewBase(g)
  cushion(g, leather, {
    w: 0.532,
    l: 0.524,
    h: 0.078,
    y: 0.444,
    z: -0.057,
    taper: 0.042,
    curve: 0.01,
    tilt: 0.03,
    seam: thread,
    count: 56,
    power: 0.57,
  })
  crewShell(g, wall, leather, thread)
}

// A flared pedestal that sweeps aft from the neck, built with eccentric rings.
function commandPedestal(g) {
  const sections = [
    [0.01, 0.302, 0.346, 0.021],
    [0.014, 0.308, 0.35, 0.021],
    [0.022, 0.306, 0.348, 0.021],
    [0.037, 0.286, 0.325, 0.015],
    [0.073, 0.247, 0.275, 0.003],
    [0.13, 0.202, 0.226, -0.016],
    [0.184, 0.168, 0.191, -0.031],
    [0.23, 0.151, 0.163, -0.043],
    [0.267, 0.147, 0.15, -0.047],
    [0.303, 0.148, 0.15, -0.047],
    [0.332, 0.156, 0.157, -0.044],
    [0.355, 0.174, 0.176, -0.034],
    [0.377, 0.208, 0.212, -0.019],
    [0.384, 0.229, 0.232, -0.009],
  ]
  // Keep the two mould parting lines flush with the shell.
  const meridians = Array.from({ length: 80 }, (_, j) => j).flatMap((j) =>
    j % 40 === 20 ? [j - 0.095, j - 0.047, j + 0.047, j + 0.095] : [j],
  )
  sweep(
    g,
    pearl,
    sections.length,
    meridians.length,
    (i, k) => {
      const j = meridians[k]
      const [y, rx, rz, offset] = sections[i]
      const a = (j / 80) * 2 * PI
      const seam = Math.abs((j % 40) - 20) < 0.05 ? 0.45 : 1
      const shade = seam * (1 - 0.54 * near(y - 0.39, 0.28) - 0.2 * near(y, 0.035))
      return [rx * cos(a), y, rz * sin(a) + offset, j / 80, y, shade]
    },
    true,
  )
  disc(g, joint, 0.006, 0.012, 0.301, 0.296, 0, 0.021, 80).scale.z = 1.145
  disc(g, chrome, 0.013, 0.004, 0.305, 0.302, 0, 0.021, 80).scale.z = 1.145
  disc(g, alloy, 0.383, 0.013, 0.23, 0.221, 0, -0.009, 80)
  disc(g, joint, 0.393, 0.011, 0.219, 0.219, 0, -0.009, 80)
  disc(g, chrome, 0.402, 0.009, 0.242, 0.228, 0, -0.009, 80)
}

// The arm bridges have a real opening. Sweep an eased rectangle from the
// control surface down under the cushion, then back up to the rear arm rail.
function commandFrame(g, side) {
  function edge(start, base, end, y, bend) {
    const curve = new THREE.CurvePath()
    curve.add(
      new THREE.CubicBezierCurve(
        new THREE.Vector2(start, 0.687),
        new THREE.Vector2(start + 0.02, bend),
        new THREE.Vector2(-0.344, y),
        new THREE.Vector2(-base, y),
      ),
    )
    curve.add(new THREE.LineCurve(new THREE.Vector2(-base, y), new THREE.Vector2(base - 0.034, y)))
    curve.add(
      new THREE.CubicBezierCurve(
        new THREE.Vector2(base - 0.034, y),
        new THREE.Vector2(0.309, y),
        new THREE.Vector2(end - 0.016, bend),
        new THREE.Vector2(end, 0.687),
      ),
    )
    return curve.getPoints(24)
  }
  const outer = edge(-0.505, 0.219, 0.467, 0.401, 0.512)
  const inner = edge(-0.37, 0.205, 0.335, 0.466, 0.545)
  const bevel = [
    [-0.85, 0],
    [0.85, 0],
    [0.94, 0.018],
    [0.982, 0.05],
    [1, 0.104],
    [1, 0.3],
    [1, 0.52],
    [1, 0.73],
    [1, 0.895],
    [0.983, 0.951],
    [0.94, 0.982],
    [0.85, 1],
    [-0.85, 1],
    [-0.94, 0.982],
    [-0.983, 0.951],
    [-1, 0.895],
    [-1, 0.73],
    [-1, 0.52],
    [-1, 0.3],
    [-1, 0.104],
    [-0.982, 0.05],
    [-0.94, 0.018],
  ]
  sweep(
    g,
    pearl,
    outer.length,
    bevel.length,
    (i, j) => {
      const [u, v] = bevel[j]
      const { x: z, y } = outer[i].clone().lerp(inner[i], v)
      const h = THREE.MathUtils.clamp((y - 0.401) / 0.286, 0, 1)
      const mid = 0.343 + 0.133 * Math.pow(h, 0.66)
      const width = 0.039 + 0.046 * h
      const shade = 1 - 0.42 * near(y - 0.686, 0.125) - 0.14 * v
      return [side * mid - u * width, y, z, z, y, shade]
    },
    true,
  )
}

function armWrap(g, mat, y, h, bevel) {
  const s = new THREE.Shape()
  s.moveTo(-0.371, 0.501)
  s.quadraticCurveTo(-0.371, 0.515, -0.385, 0.515)
  s.lineTo(-0.558, 0.515)
  s.quadraticCurveTo(-0.578, 0.515, -0.578, 0.494)
  s.lineTo(-0.578, -0.333)
  s.quadraticCurveTo(-0.578, -0.517, -0.393, -0.517)
  s.lineTo(0.393, -0.517)
  s.quadraticCurveTo(0.578, -0.517, 0.578, -0.333)
  s.lineTo(0.578, 0.494)
  s.quadraticCurveTo(0.578, 0.515, 0.558, 0.515)
  s.lineTo(0.385, 0.515)
  s.quadraticCurveTo(0.371, 0.515, 0.371, 0.501)
  s.lineTo(0.371, -0.247)
  s.quadraticCurveTo(0.371, -0.335, 0.279, -0.335)
  s.lineTo(-0.279, -0.335)
  s.quadraticCurveTo(-0.371, -0.335, -0.371, -0.247)
  s.closePath()
  const shape = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: !!bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
  put(g, shape, mat, 0, y, 0).rotation.x = -PI / 2
}

function dialTexture(side) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.fillStyle = '#202536'
  c.fillRect(0, 0, 512, 512)
  const silver = c.createLinearGradient(0, 0, 512, 512)
  silver.addColorStop(0, '#b5b7c1')
  silver.addColorStop(0.38, '#62697a')
  silver.addColorStop(0.69, '#474d60')
  silver.addColorStop(1, '#949ca8')
  c.fillStyle = silver
  c.fillRect(4, 4, 504, 504)
  const x = side > 0 ? 172 : 340
  const y = 318
  const label = (text, x, y, size, color) => {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x, y)
  }
  function ring(r, thickness, color, a = 0, b = 2 * PI) {
    c.beginPath()
    c.arc(x, y, r, a, b)
    c.lineWidth = thickness
    c.strokeStyle = color
    c.stroke()
  }
  const a0 = side > 0 ? -1.81 : PI - 0.26
  ring(230, 138, '#343e57', a0 - 0.03, a0 + 2.1)
  ring(230, 130, '#0d1629', a0, a0 + 2.07)
  ring(230, 126, '#143a71', a0 + 0.01, a0 + 2.06)
  for (let i = 0; i < 5; i++) {
    const a = a0 + i * 0.414
    ring(230, 120, '#d5ebff', a + 0.012, a + 0.4)
    ring(230, 112, i === 1 ? '#ebfbff' : '#82b3ff', a + 0.022, a + 0.39)
    ring(220, 85, i === 1 ? '#abdeff' : '#d0e3ff', a + 0.028, a + 0.383)
    const mid = a + 0.206
    label(
      String(side > 0 ? i + 1 : 5 - i).padStart(2, '0'),
      x + 240 * cos(mid),
      y + 240 * sin(mid),
      24,
      '#203860',
    )
    ring(190, 11, '#355892', a + 0.095, a + 0.32)
    ring(310, 7, i === 1 ? '#8dfaff' : '#1e2737', a + 0.033, a + 0.374)
  }
  ring(120, 66, '#101830')
  ring(120, 35, '#283652')
  ring(113, 6, '#59aaff')
  for (let i = 0; i < 60; i++) {
    const a = (i * PI) / 30
    ring(126, i % 5 ? 9 : 19, i % 5 ? '#789fd8' : '#eafaff', a, a + 0.021)
  }
  ring(45, 90, '#16213b')
  ring(82, 4, '#f2ffff', 0, PI * 0.81)
  ring(82, 6, '#779dff', PI, PI * 1.66)
  label('LINK', x, y - 35, 15, '#7bc1ff')
  label('017', x, y + 2, 49, '#ebfaff')
  label('STANDBY', x, y + 43, 14, '#aad2ff')
  const titleX = side > 0 ? 66 : 446
  label(side > 0 ? 'SYSTEMS' : 'CHANNEL', titleX, 102, 18, '#e0f0ff')
  label(side > 0 ? 'SYS.02' : 'CH.01', titleX, 122, 14, '#a5d8ff')
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = i > 1 ? '#394367' : '#9ef7ff'
    c.fillRect(titleX + 9 * i - 3, 138, 6, 12)
  }
  const glass = c.createLinearGradient(0, 0, 412, 512)
  glass.addColorStop(0, '#dcfaff00')
  glass.addColorStop(0.34, '#dcfaff1c')
  glass.addColorStop(0.35, '#dcfaff0b')
  glass.addColorStop(0.6, '#dcfaff00')
  c.fillStyle = glass
  c.fillRect(4, 4, 504, 504)
  for (const dx of [17, 495]) {
    for (const dy of [17, 495]) {
      const bevel = c.createLinearGradient(dx - 4, dy - 4, dx + 4, dy + 4)
      bevel.addColorStop(0, '#667488')
      bevel.addColorStop(1, '#d9deea')
      c.fillStyle = bevel
      c.beginPath()
      c.arc(dx, dy, 6, 0, PI * 2)
      c.fill()
      c.fillStyle = '#272e39'
      c.fillRect(dx - 2, dy - 2, 4, 4)
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.MeshBasicMaterial({ map, toneMapped: false })
}

function commandDial(g, side) {
  const x = 0.474 * side
  const z = -0.403
  box(g, alloy, x, 0.769, z, 0.197, 0.007, 0.2, 0.003, 2)
  put(g, new THREE.PlaneGeometry(0.185, 0.185), dialTexture(side), x, 0.773, z).rotation.x = -PI / 2
  const dx = x - side * 0.03035
  const dz = z + 0.0224
  const bezel = new THREE.TorusGeometry(0.053, 0.0042, 8, 60)
  put(g, bezel, chrome, dx, 0.776, dz).rotation.x = PI / 2
  if (side > 0) {
    disc(g, joint, 0.778, 0.009, 0.047, 0.049, dx, dz, 48)
    disc(g, luminous, 0.783, 0.002, 0.045, 0.045, dx, dz, 48)
    disc(g, chrome, 0.789, 0.01, 0.038, 0.045, dx, dz, 48)
    const cap = put(g, new THREE.SphereGeometry(0.033, 32, 14, 0, PI * 2, 0, PI / 2), alloy, dx, 0.792, dz)
    cap.scale.y = 0.62
    for (let i = 0; i < 28; i++) {
      const t = (i / 28) * 2 * PI
      box(
        g,
        plate,
        dx + 0.041 * sin(t),
        0.789,
        dz + 0.041 * cos(t),
        0.0018,
        0.009,
        0.0018,
        0.0004,
      ).rotation.y = t
    }
  }
  for (let i = 0; i < 2; i++) {
    box(g, joint, x + 0.061 * side, 0.774, z + 0.058 + 0.019 * i, 0.041, 0.004, 0.014, 0.001)
    box(g, luminous, x + 0.061 * side, 0.776, z + 0.058 + 0.019 * i, 0.035, 0.003, 0.009, 0.001)
    for (let j = -1; j <= 1; j++) {
      box(g, alloy, x + 0.061 * side + j * 0.008, 0.778, z + 0.058 + 0.019 * i, 0.001, 0.001, 0.006, 0.0002)
    }
  }
}

function commandChair(g) {
  commandPedestal(g)
  cushion(g, pearl, {
    w: 0.76,
    l: 0.777,
    h: 0.072,
    y: 0.434,
    z: -0.028,
    tilt: 0,
    curve: 0.003,
    layers: casing,
    power: 0.28,
    count: 72,
  })
  cushion(g, black, {
    w: 0.723,
    l: 0.718,
    h: 0.099,
    y: 0.49,
    z: -0.081,
    tilt: 0.014,
    curve: 0.023,
    seam: darkSeam,
    seamRadius: 0.003,
    count: 72,
  })
  // Structural back shell, shadow reveal, and the separate upholstered headrest.
  cushion(g, pearl, {
    w: 0.554,
    l: 0.796,
    h: 0.122,
    y: 0.846,
    z: 0.342,
    back: true,
    tilt: 0.177,
    curve: 0.043,
    taper: 0.054,
    arch: 0.035,
    layers: casing,
    count: 88,
    power: 0.248,
  })
  cushion(g, shadow, {
    w: 0.435,
    l: 0.551,
    h: 0.026,
    y: 0.803,
    z: 0.391,
    back: true,
    tilt: 0.177,
    curve: 0.022,
    taper: 0.085,
    arch: 0.014,
    layers: casing,
    count: 64,
    power: 0.213,
  })
  cushion(g, pearl, {
    w: 0.429,
    l: 0.548,
    h: 0.055,
    y: 0.802,
    z: 0.392,
    back: true,
    tilt: 0.177,
    curve: 0.022,
    taper: 0.085,
    arch: 0.014,
    layers: recessed,
    count: 80,
    power: 0.212,
  })
  cushion(g, black, {
    w: 0.659,
    l: 0.571,
    h: 0.139,
    y: 0.822,
    z: 0.22,
    back: true,
    tilt: 0.189,
    curve: 0.048,
    taper: 0.081,
    seam: darkSeam,
    seamRadius: 0.003,
    count: 84,
    power: 0.238,
  })
  cushion(g, black, {
    w: 0.628,
    l: 0.228,
    h: 0.136,
    y: 1.22,
    z: 0.29,
    back: true,
    tilt: 0.146,
    curve: 0.033,
    taper: 0.022,
    arch: 0.009,
    seam: darkSeam,
    seamRadius: 0.003,
    count: 84,
    power: 0.284,
  })
  for (const side of [-1, 1]) commandFrame(g, side)
  armWrap(g, pearlRail, 0.685, 0.018, 0.005)
  armWrap(g, joint, 0.708, 0.01, 0.0006)
  armWrap(g, chrome, 0.711, 0.003, 0.0013)
  armWrap(g, pearlRail, 0.726, 0.032, 0.008)
  for (const side of [-1, 1]) commandDial(g, side)
}

const models = new Map()

export function makeChair(type = 'crew') {
  if (!models.has(type)) {
    const g = new THREE.Group()
    g.name = type + ' chair'
    if (type === 'captain') commandChair(g)
    else crewChair(g, type === 'wall')
    models.set(type, g)
  }
  return models.get(type).clone()
}
