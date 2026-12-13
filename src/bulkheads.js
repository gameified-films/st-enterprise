import { bayRadius } from './layout.js'
import * as T from 'three'
import {
  pi,
  deg,
  metal,
  lit,
  pearl,
  bone,
  gray,
  rim,
  steel,
  chrome,
  graphite,
  rubber,
  milk,
  amber,
  neon,
  place,
  group,
  mesh,
  box,
  plane,
  cyl,
  texture,
  glow,
  shade,
  batch,
} from './parts.js'
import { makeBay } from './bay.js'
import { panel } from './panels.js'
import { level } from './deck.js'
import { makeChair } from './chairs.js'
export const bays = [
  [-72.5, 4],
  [72.5, 3],
  [-136.5, 5],
  [136.5, 2],
]
const pearlD = metal(0xa5abb1, 0.25, 0.32),
  gunmetal = metal(0x414752, 0.23, 0.68)
const cold = lit(0x78e4fa, 1.2)
const piv = (g, a, r) => group(g, r * Math.sin(a * deg), level.ring, -r * Math.cos(a * deg), -a * deg)
function plaque(sign) {
  const map = texture(208, 832, (c, w, h) => {
    c.fillStyle = '#505862'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#748094'
    c.fillRect(0, 0, 26, h)
    c.fillStyle = '#e4ebee'
    c.textAlign = 'center'
    c.font = '600 38px sans-serif'
    ;[...'TURBOLIFT'].forEach((s, i) => c.fillText(s, 116, 100 + i * 61))
    c.font = '700 78px sans-serif'
    c.fillText(sign > 0 ? '02' : '01', 118, 754)
    c.fillRect(36, 626, 160, 5)
    for (let i = 0; i < 8; i++) c.fillRect(46 + i * 18, 789, 8, 15)
  })
  return new T.MeshStandardMaterial({ map, roughness: 0.36, metalness: 0.18 })
}

function lift(g, side) {
  // Side entrance with a deep, chamfered reveal and a continuous illuminated jamb.
  box(g, bone, 2.725, 2.906, 0.26, 0, 1.441, -0.021, 0.042)
  box(g, pearl, 2.442, 2.717, 0.27, 0, 1.33, 0.112, 0.055)
  box(g, rim, 1.994, 2.629, 0.189, 0, 1.29, 0.185, 0.09)
  box(g, gunmetal, 1.892, 2.553, 0.163, 0, 1.247, 0.217, 0.066)
  box(g, steel, 1.79, 2.487, 0.117, 0, 1.221, 0.27, 0.042)
  box(g, graphite, 1.67, 2.37, 0.106, 0, 1.187, 0.295, 0.035)
  for (const s of [-1, 1]) {
    const door = group(g, s * 0.414, 0, 0.348)
    box(door, pearlD, 0.818, 2.317, 0.028, 0, 1.164, 0, 0.01)
    box(door, gray, 0.76, 2.274, 0.012, s * 0.016, 1.164, 0.016, 0.005)
    box(door, chrome, 0.009, 2.3, 0.038, -s * 0.4, 1.16, 0.01)
    box(door, rim, 0.032, 2.28, 0.038, s * 0.346, 1.16, 0.01)
    box(door, steel, 0.07, 0.052, 0.012, s * 0.299, 1.98, 0.025)
    box(g, chrome, 0.058, 2.39, 0.147, s * 0.854, 1.227, 0.386, 0.018)
    box(g, milk, 0.019, 2.216, 0.014, s * 0.866, 1.19, 0.461, 0.006)
    const beam = box(g, bone, 0.21, 2.849, 0.344, s * 1.187, 1.424, 0.261, 0.025)
    beam.rotation.z = s * 0.078
    const beamFoot = box(g, steel, 0.201, 0.29, 0.411, s * 1.262, 0.129, 0.292, 0.018)
    beamFoot.rotation.x = -0.22
    box(g, gray, 0.25, 0.126, 0.39, s * 1.092, 2.65, 0.25, 0.015)
    glow(g, s * 0.869, 1.2, 0.475, 0.42, 3.09, 0xe2f5ff, 0.29)
  }
  plane(g, plaque(side), 0.24, 0.96, 0.529, 1.622, 0.374)
  const panelPos = group(g, -1.051, 1.416, 0.48)
  box(panelPos, steel, 0.139, 0.347, 0.05, 0, 0, 0, 0.025)
  box(panelPos, graphite, 0.125, 0.325, 0.042, 0, 0, 0.018, 0.016)
  plane(panelPos, panel('vertical', 0), 0.101, 0.211, 0, 0.044, 0.04)
  for (let i = -1; i <= 1; i++)
    box(panelPos, i === 0 ? amber : cold, 0.026, 0.016, 0.009, i * 0.032, -0.104, 0.04)
  box(g, pearl, 2.111, 0.2, 0.411, 0, 2.615, 0.221, 0.03)
  box(g, graphite, 1.842, 0.057, 0.14, 0, 2.497, 0.365, 0.013)
  box(g, milk, 1.699, 0.018, 0.097, 0, 2.474, 0.39, 0.008)
  box(g, steel, 1.973, 0.058, 0.32, 0, 0.018, 0.45, 0.014)
  box(g, rubber, 1.704, 0.028, 0.026, 0, 0.038, 0.507)
  shade(g, 0, 0.014, 0.403, 3.8, 0.98)
}
function rear(g, lights, entry) {
  if (!entry) {
    box(g, bone, 5.205, 2.961, 0.25, 0, 1.43, -0.08)
    box(g, pearl, 5.098, 2.511, 0.166, 0, 1.36, 0.06, 0.056)
  } else {
    for (const side of [-1, 1]) {
      box(g, bone, 1.71, 2.96, 0.23, side * 1.77, 1.43, -0.064)
      box(g, pearl, 1.65, 2.52, 0.164, side * 1.76, 1.36, 0.06, 0.04)
      box(g, steel, 1.68, 0.08, 0.44, side * 1.76, 0.16, 0.05, 0.02)
      box(g, gray, 1.68, 0.18, 0.45, side * 1.76, 0.07, 0.047, 0.02)
    }
  }
  // Ribbed tapered ventilation panels behind the command rail.
  for (let i = -1; i <= 1; i++) {
    if (entry && !i) continue
    const c = group(g, (entry ? 1.77 : 1.494) * i, 0.313, 0.148)
    const middle = i === 0,
      k = middle ? -1 : 1
    const w = middle ? 1.69 : 1.138
    const pts = (y) => w + (1 - y) * 0.361 * k
    const f = (m, pad, z) => {
      const s = new T.Shape()
      s.moveTo(-pts(pad) / 2 + pad, pad)
      s.lineTo(pts(pad) / 2 - pad, pad)
      s.lineTo(pts(2.132 - pad) / 2 - pad, 2.132 - pad)
      s.lineTo(-pts(2.132 - pad) / 2 + pad, 2.132 - pad)
      s.closePath()
      mesh(
        c,
        new T.ExtrudeGeometry(s, { depth: 0.025, bevelSize: 0.017, bevelThickness: 0.009, bevelSegments: 2 }),
        m,
        0,
        0,
        z,
      )
    }
    f(rim, 0, 0.011)
    f(pearl, 0.038, 0.046)
    f(gray, 0.076, 0.084)
    f(steel, 0.096, 0.11)
    f(graphite, 0.111, 0.135)
    for (let j = 0; j < 22; j++) {
      const y = 0.183 + j * 0.083
      const fin = box(c, pearlD, pts(y) - 0.215, 0.049, 0.054, 0, y, 0.188)
      fin.rotation.x = 0.27
      box(c, steel, pts(y) - 0.224, 0.009, 0.017, 0, y + 0.019, 0.211)
    }
    const tubes = middle ? [-0.219, 0.219] : [0]
    for (const [idx, x] of tubes.entries()) {
      const inset = group(c, x, 1.08, 0.258)
      inset.rotation.z = middle ? (idx ? -0.047 : 0.047) : 0
      box(inset, gunmetal, 0.31, 1.691, 0.07, 0, 0, 0, 0.025)
      box(inset, rubber, 0.251, 1.589, 0.05, 0, 0, 0.023, 0.018)
      box(inset, milk, 0.058, 0.701, 0.023, 0, -0.266, 0.052, 0.011)
      glow(inset, 0, -0.26, 0.086, 0.4, 1.3, 0xffcca2, 0.23)
      for (let j = 0; j < 12; j++) {
        for (const s of [-1, 1])
          box(inset, j % 4 ? amber : neon, 0.016, 0.018, 0.015, s * 0.102, j * 0.104 - 0.659, 0.051)
      }
      for (let j = 0; j < 3; j++) {
        cyl(
          inset,
          chrome,
          0.074 - j * 0.014,
          0.081 - j * 0.014,
          0.049,
          0,
          0.595 - j * 0.181,
          0.067,
          20,
        ).rotation.x = pi / 2
        cyl(
          inset,
          amber,
          0.05 - j * 0.012,
          0.05 - j * 0.012,
          0.022,
          0,
          0.595 - j * 0.181,
          0.096,
          20,
        ).rotation.x = pi / 2
        glow(inset, 0, 0.595 - j * 0.181, 0.119, 0.67, 0.67, 0xffbd64, 0.54 - j * 0.14)
      }
      lights(inset, 0, 0.6, 0.14, 0.42, 0xffd8a2)
    }
  }
  box(g, pearl, 5.061, 0.212, 0.48, 0, 2.735, 0.026, 0.045)
  if (!entry) {
    box(g, steel, 5.053, 0.073, 0.44, 0, 0.158, 0.049, 0.03)
    box(g, gray, 5.054, 0.181, 0.45, 0, 0.069, 0.047, 0.02)
  }
  shade(g, 0, 0.019, 0.29, 8, 1)
}

export function buildBulkheads(parent, lights, addSeat, entry, size) {
  const base = group(parent)
  base.scale.set(size, 1, size)
  // Continuous skin, behind every modular bay and the entrances.
  const skin = metal(0x8b95a3, 0.42, 0.3)
  for (let i = -7; i <= 7; i++) {
    const a = i * 22.5
    if (Math.abs(a) < 42) continue
    const h = piv(base, a, 6.63)
    // Keep the outer end fixed and trim the two aft segments where the
    // curved bridge wall would otherwise pass through the lift cabin.
    const cut = entry && Math.abs(i) === 7 ? 0.75 : 0
    box(h, skin, 2.93 - cut, 3.65, 0.19, -Math.sign(i) * cut * 0.5, 1.2, 0)
  }
  if (!entry) box(base, skin, 5.029, 3.54, 0.37, 0, 1.5, 6.65)
  for (const side of [-1, 1]) {
    const l = piv(base, side * 104.5, 6.355)
    lift(l, side)
    const front = piv(base, side * 47.5, 6.477)
    box(front, bone, 1.771, 3.24, 0.268, 0, 1.28, -0.012, 0.031)
    box(front, graphite, 1.124, 2.534, 0.183, 0, 1.337, 0.076, 0.045)
    for (let j = 0; j < 30; j++) {
      const y = 0.139 + j * 0.083
      box(front, steel, 1.041, 0.033, 0.047, 0, y, 0.204).rotation.x = -0.22
      box(front, gray, 1.031, 0.014, 0.043, 0, y + 0.012, 0.216)
    }
    for (const dir of [-1, 1]) {
      const edge = box(front, pearl, 0.23, 3.159, 0.287, dir * 0.716, 1.3, 0.207, 0.032)
      edge.rotation.z = side * 0.027
      box(front, milk, 0.024, 2.363, 0.031, dir * 0.554, 1.317, 0.245)
      glow(front, dir * 0.554, 1.317, 0.263, 0.41, 2.74, 0xb1f2ff, 0.19)
    }
    const seam = piv(base, side * 42.35, 6.373)
    box(seam, pearl, 0.198, 3.221, 0.433, 0, 1.274, 0.232, 0.065).rotation.z = side * 0.049
  }
  rear(piv(base, 180, 5.989), lights, entry)
  batch(base)
  for (const [a, type] of bays) {
    const station = piv(parent, a, bayRadius * size)
    box(station, bone, 4.566 * size, 2.91, 0.157, 0, 1.445, -0.043)
    // Fill the new span between bays without stretching their displays.
    if (size > 1) {
      const width = (size - 1) * 2.283
      for (const side of [-1, 1]) {
        const x = side * (2.283 + width / 2)
        box(station, pearl, width, 2.88, 0.26, x, 1.43, 0.12, 0.04)
        box(station, rim, width * 0.67, 2.58, 0.065, x, 1.43, 0.25, 0.025)
        box(station, graphite, width * 0.55, 2.52, 0.05, x, 1.43, 0.276, 0.017)
        for (let i = 0; i < 26; i++) box(station, steel, width * 0.49, 0.028, 0.036, x, 0.29 + i * 0.091, 0.3)
        box(station, milk, 0.019, 2.55, 0.025, x - side * width * 0.41, 1.43, 0.25)
      }
    }
    station.add(makeBay(type))
    shade(station, 0, 0.013, 0.631, 6.12, 1.663, 0.83)
    for (const s of [-1, 1]) {
      lights(station, s * 2.045, 2.35, 0.68, 0.85, 0xffda9f)
      place(station, makeChair('wall'), s * 0.86, 0.007, 1.373, -s * 0.098)
      shade(station, s * 0.86, 0.015, 1.373, 1.14, 1.1)
      shade(station, s * 0.86, 0.016, 1.373, 0.68, 0.69)
      const department = { 2: 'Engineering', 3: 'Science', 4: 'Communications', 5: 'Operations' }[type]
      addSeat(station, s * 0.86, 1.373, 'wall', department + (s < 0 ? ' 01' : ' 02'), -s * 0.098)
    }
    for (let i = -3; i <= 3; i += 3) lights(station, 0.392 * i, 2.662, 0.451, 0.26, 0xffdcad)
    batch(station)
  }
}
