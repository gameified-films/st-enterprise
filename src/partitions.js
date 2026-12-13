import * as T from 'three'
import {
  pi,
  tau,
  deg,
  lit,
  pearl,
  gray,
  rim,
  steel,
  chrome,
  graphite,
  rubber,
  milk,
  neon,
  amber,
  place,
  group,
  box,
  plane,
  cyl,
  rod,
  texture,
  decal,
  glow,
  shade,
  batch,
} from './parts.js'
import { panel } from './panels.js'
import { makeChair } from './chairs.js'
import { makePodium } from './helm.js'
import { level } from './deck.js'

// Fine engravings on float glass. The strokes remain transparent from the rear.
function etching(side, short = false) {
  const map = texture(768, 960, (c, w, h) => {
    c.lineWidth = 2
    c.lineCap = 'square'
    c.lineJoin = 'bevel'
    let r = short ? 1213 : side > 0 ? 203 : 763
    const rnd = () => ((r = Math.imul(1664525, r) + 1013904223) >>> 0) / 4294967296
    const line = (pts, col = '#86f2ffa6', width = 2) => {
      c.strokeStyle = col
      c.lineWidth = width
      c.beginPath()
      pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y))
      c.stroke()
    }
    const ice = '#dcffffce'
    const bracket = [
      [45, 112],
      [45, 72],
      [74, 43],
      [236, 43],
      [250, 29],
      [490, 29],
      [504, 43],
      [693, 43],
      [718, 68],
      [718, 128],
      [703, 144],
      [703, 270],
    ]
    line(bracket, ice, 3)
    c.save()
    c.translate(w, h)
    c.rotate(pi)
    line(bracket, ice, 3)
    c.restore()
    c.strokeStyle = '#eeffff90'
    c.lineWidth = 1.5
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.roundRect(18 + i * 7, 16 + i * 8, w - 36 - i * 14, h - 32 - i * 16, 34)
      c.stroke()
    }
    for (let i = 0; i < 65; i++) {
      c.fillStyle = i % 5 ? '#8adeffbf' : '#e6fbff'
      c.fillRect(107 + i * 8.61, 62, 3, i % 5 ? 8 : 17)
      c.fillRect(57, 92 + i * 8.9, i % 5 ? 7 : 16, 2.6)
      c.fillRect(696, 277 + i * 8.96, i % 5 ? 7 : 16, 2.6)
    }
    for (let i = 0; i < 30; i++) {
      const x = rnd() * 602 + 93,
        y = rnd() * 765 + 101
      const ex = x + (x > 380 ? -1 : 1) * rnd() * 145
      const ey = y + (y > 480 ? -1 : 1) * rnd() * 57
      const ex2 = ex + (x > 380 ? -1 : 1) * Math.abs(ey - y)
      line(
        [
          [x, y],
          [ex, y],
          [ex2, ey],
          [ex2 + (x > 380 ? -43 : 43), ey],
        ],
        i % 3 ? '#aeeaff78' : '#dfffffa8',
        i % 4 ? 1.5 : 2.5,
      )
      c.lineWidth = 1.4
      c.beginPath()
      c.arc(x, y, 5, 0, tau)
      c.stroke()
      if (i % 5 === 0) {
        c.fillStyle = '#d5f9ffbd'
        c.font = '14px monospace'
        c.fillText(('000' + Math.floor(rnd() * 900)).slice(-3), x + 8, y - 7)
      }
    }
    for (let j = 0; j < 12; j++) {
      const y = 704 + j * 9
      line(
        [
          [129, y],
          [192 + j * 6, y],
          [253 + j * 6, y + 61],
          [599 - j * 6, y + 61],
          [640 - j * 6, y + 102],
        ],
        j % 3 ? '#d3fbff93' : '#9bdfffbd',
        j % 4 ? 2 : 4,
      )
    }
    c.fillStyle = ice
    c.font = '700 17px monospace'
    c.fillText((short ? 'LOCAL  /  ' : 'OPTICAL  /  ') + (side > 0 ? '02' : '01'), 121, 116)
    c.fillRect(129, 131, 106, 4)
    c.fillRect(246, 131, 7, 4)
    c.font = '500 12px monospace'
    c.fillText('NCC–1701     001', 522, 884)
    if (short) return
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.arc(372, 394, 142 + 13 * i, 0.12 * i, tau - 0.26 * i)
      c.lineWidth = i === 1 ? 3 : 1.4
      c.strokeStyle = i % 2 ? '#c8fdffb5' : '#78deff93'
      c.stroke()
    }
    for (let i = 0; i < 72; i++) {
      const a = (i * tau) / 72,
        b = 195 + (i % 6 ? 6 : 13)
      line(
        [
          [372 + 192 * Math.sin(a), 394 + 192 * Math.cos(a)],
          [372 + b * Math.sin(a), 394 + b * Math.cos(a)],
        ],
        ice,
        2,
      )
    }
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.ellipse(372, 394, 128, 22 + i * 15, (side < 0 ? -0.48 : 0.48) + i * 0.27, 0, tau)
      c.lineWidth = 1.1
      c.stroke()
    }
    c.fillStyle = '#c2feffaf'
    c.font = '500 19px monospace'
    c.fillText(side > 0 ? 'STELLAR CARTOGRAPHY' : 'SUBSPACE TELEMETRY', 246, 646)
  })
  const m = decal(map, 0.72, T.AdditiveBlending)
  m.side = T.DoubleSide
  m.forceSinglePass = true
  return m
}

const sheet = new T.MeshStandardMaterial({
  transparent: true,
  opacity: 0.092,
  color: 0x6598ad,
  metalness: 0.76,
  roughness: 0.078,
  envMapIntensity: 2.2,
  depthWrite: false,
  side: T.DoubleSide,
})
sheet.forceSinglePass = true
function partition(g, w, h, side, short) {
  const mid = h / 2
  const frame = group(g)
  for (const s of [-1, 1]) {
    const x = (s * w) / 2
    box(frame, steel, 0.046, h, 0.058, x, mid, 0, 0.009, 1)
    box(frame, chrome, 0.011, h - 0.05, 0.061, x, mid, 0.003)
    box(frame, lit(0xa3d4e9), 0.004, h - 0.12, 0.01, x - s * 0.025, mid, 0.006)
    box(frame, steel, w + 0.04, 0.044, 0.063, 0, mid + s * (mid - 0.022), 0, 0.011, 1)
    box(frame, graphite, w - 0.047, 0.008, 0.026, 0, mid + s * (mid - 0.047), 0)
    for (const y of [0.145, h - 0.145]) {
      box(frame, gray, 0.066, 0.099, 0.079, x - s * 0.011, y, 0, 0.007, 1)
      cyl(frame, chrome, 0.014, 0.013, 0.013, x - s * 0.013, y, 0.043, 12).rotation.x = pi / 2
      cyl(frame, rim, 0.008, 0.008, 0.014, x - s * 0.013, y, 0.046, 8).rotation.x = pi / 2
    }
  }
  const pane = plane(frame, sheet, w - 0.044, h - 0.08, 0, mid, 0)
  pane.renderOrder = 3
  const print = plane(frame, etching(side, short), w - 0.058, h - 0.087, 0, mid, 0.006)
  print.renderOrder = 4
  return frame
}

export const scienceX = 2.752,
  auxRadius = 3.66,
  auxAngle = 68.7 * deg
function auxiliary(g, side, lights, addSeat) {
  const ledge = group(g, 0, 0.862, 0.12)
  ledge.rotation.x = -0.285
  for (let i = -1; i <= 1; i++) {
    const part = group(ledge, i * 0.963, 0, Math.abs(i) * 0.11, -i * 0.223)
    box(part, pearl, 0.998, 0.115, 0.625, 0, -0.067, 0, 0.048)
    box(part, steel, 0.988, 0.019, 0.615, 0, -0.008, 0, 0.009)
    box(part, graphite, 0.952, 0.027, 0.591, 0, 0.011, 0, 0.012)
    plane(
      part,
      panel(i === 0 ? 'helm' : 'square', (side === 1 ? 3 : 4) + i),
      0.774,
      0.433,
      0,
      0.027,
      -0.042,
      -pi / 2,
    )
    for (const s of [-1, 1]) {
      box(part, steel, 0.057, 0.032, 0.414, 0.43 * s, 0.022, -0.043, 0.007, 1)
      for (let j = 0; j < 9; j++)
        box(part, j % 4 ? rubber : neon, 0.037, 0.015, 0.028, 0.43 * s, 0.046, j * 0.043 - 0.21, 0.003, 1)
      cyl(part, chrome, 0.04, 0.04, 0.027, s * 0.382, 0.036, 0.227, 20)
      cyl(part, graphite, 0.032, 0.034, 0.017, s * 0.382, 0.056, 0.227, 20)
      box(part, amber, 0.007, 0.014, 0.014, s * 0.382, 0.061, 0.208)
    }
    plane(part, panel('keys', side > 0 ? 1 : 3), 0.62, 0.088, 0, 0.027, 0.226, -pi / 2)
    box(part, steel, 0.93, 0.026, 0.022, 0, 0.043, -0.288)
    if (i === 0) {
      for (const s of [-1, 1]) rod(part, chrome, [0.47 * s, 0.063, -0.283], [0.47 * s, 0.32, -0.182], 0.012)
      rod(part, steel, [-0.47, 0.32, -0.182], [0.47, 0.32, -0.182], 0.021)
      rod(part, milk, [-0.432, 0.308, -0.175], [0.432, 0.308, -0.175], 0.016)
    }
  }
  for (const s of [-1, 1]) {
    const leg = group(g, s * 1.267, 0, 0.177)
    box(leg, gray, 0.1, 0.774, 0.392, 0, 0.395, 0, 0.027)
    box(leg, pearl, 0.136, 0.334, 0.449, 0, 0.662, 0, 0.044)
    box(leg, steel, 0.139, 0.096, 0.488, 0, 0.052, 0, 0.019)
    box(leg, graphite, 0.102, 0.47, 0.093, 0, 0.29, 0.157, 0.024)
    box(leg, neon, 0.037, 0.3, 0.01, 0, 0.31, 0.208)
    shade(leg, 0, 0.007, 0, 0.577, 0.87)
    const x = s * 0.542
    place(g, makeChair('crew'), x, 0, 0.708, -s * 0.139)
    shade(g, x, 0.007, 0.708, 1.13, 1.036)
    shade(g, x, 0.01, 0.708, 0.691, 0.69)
    const station = side > 0 ? 'Sensor array' : 'Signal analysis'
    addSeat(g, x, 0.708, 'crew', station + (s < 0 ? ' 01' : ' 02'), -s * 0.139)
  }
  box(g, pearl, 0.141, 0.83, 0.253, 0, 0.415, 0.13, 0.035)
  box(g, steel, 0.151, 0.088, 0.281, 0, 0.044, 0.13, 0.016)
  shade(g, 0, 0.008, 0.19, 4.674, 1.478, 0.53)
  const pane = group(g, 0, 0.91, -0.239)
  partition(pane, 2.586, 1.342, side, true)
  for (const s of [-1, 1]) {
    const post = group(g, s * 1.379, 0, -0.213, -s * 0.238)
    const jamb = box(post, pearl, 0.11, 3.228, 0.205, 0, 1.586, 0, 0.026)
    jamb.rotation.z = s * 0.043
    box(post, rim, 0.124, 0.181, 0.223, -s * 0.054, 0.101, 0, 0.021)
    box(post, steel, 0.154, 0.06, 0.222, s * 0.064, 3.129, 0, 0.013)
    box(post, milk, 0.029, 0.72, 0.032, -s * 0.011, 1.65, 0.102)
    cyl(post, chrome, 0.061, 0.068, 0.06, 0, 2.412, 0.101, 18).rotation.x = pi / 2
    cyl(post, amber, 0.043, 0.049, 0.04, 0, 2.412, 0.14, 18).rotation.x = pi / 2
    glow(post, 0, 2.412, 0.17, 0.802, 0.802, 0xffc68e, 0.52)
    lights(post, 0, 2.412, 0.188, 0.83, 0xaeccff)
  }
}

export function buildInners(parent, lights, addSeat, size) {
  for (const side of [-1, 1]) {
    const a = auxAngle * side
    const aux = group(parent, auxRadius * size * Math.sin(a), 0, -auxRadius * size * Math.cos(a), -a)
    auxiliary(aux, side, lights, addSeat)
    batch(aux)
    const podium = group(parent, side * scienceX * size, level.command + 0.01, 1.559 * size, -side * 2.048)
    podium.add(makePodium())
    shade(podium, 0, 0.011, 0, 1.72, 1.12)
    shade(podium, 0, 0.012, 0, 1.02, 1.01, 0.82)
    const wall = group(podium, 0, 0.012, -0.447)
    partition(wall, 1.782, 2.22, side, false)
    box(wall, steel, 1.853, 0.06, 0.112, 0, 0.022, 0, 0.016)
    box(wall, gray, 1.797, 0.051, 0.059, 0, 0.973, 0, 0.011)
    box(wall, chrome, 1.797, 0.009, 0.065, 0, 0.984, 0.001)
    box(wall, pearl, 0.067, 0.072, 0.146, -side * 0.793, 1.018, 0.04, 0.012)
    box(wall, pearl, 0.067, 0.072, 0.146, side * 0.793, 1.018, 0.04, 0.012)
    batch(podium)
  }
}
