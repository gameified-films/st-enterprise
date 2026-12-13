import * as T from 'three'
import {
  pi,
  tau,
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
  group,
  box,
  plane,
  cyl,
  pipe,
  lathe,
  arc,
  texture,
  decal,
  glow,
  batch,
} from './parts.js'

export function buildCeiling(parent, lights) {
  const g = group(parent)
  // A continuous cove, satin outer canopy and segmented blue light seams.
  lathe(
    g,
    bone,
    [
      [4.03, 3.174],
      [4.06, 3.156],
      [4.23, 3.15],
      [4.9, 3.191],
      [6.8, 3.2],
    ],
    176,
  )
  lathe(
    g,
    rim,
    [
      [4.82, 3.183],
      [4.86, 3.181],
      [4.96, 3.182],
      [5, 3.19],
    ],
    160,
  )
  lathe(
    g,
    gray,
    [
      [4.84, 3.177],
      [4.9, 3.176],
      [4.942, 3.18],
    ],
    160,
  )
  lathe(
    g,
    pearl,
    [
      [3.56, 3.352],
      [3.64, 3.35],
      [3.69, 3.33],
      [3.915, 3.183],
      [3.989, 3.151],
      [4.064, 3.15],
      [4.16, 3.153],
    ],
    176,
  )
  lathe(
    g,
    gray,
    [
      [3.56, 3.371],
      [3.56, 3.342],
      [3.6, 3.338],
    ],
    160,
  )
  const diffuse = texture(64, 512, (c, w, h) => {
    const grad = c.createLinearGradient(0, h, 0, 0)
    for (const [y, color] of [
      [0, '#c4d3e4'],
      [0.19, '#ecfcff'],
      [0.37, '#faffff'],
      [0.62, '#edfeff'],
      [0.82, '#d6f1ff'],
      [1, '#9faeb8'],
    ])
      grad.addColorStop(y, color)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
  })
  const luminous = new T.MeshBasicMaterial({ map: diffuse })
  lathe(
    g,
    luminous,
    [
      [2.1, 3.94],
      [2.48, 3.935],
      [2.88, 3.91],
      [3.12, 3.85],
      [3.42, 3.74],
      [3.55, 3.6],
      [3.58, 3.44],
      [3.59, 3.35],
    ],
    160,
  )
  lathe(
    g,
    rim,
    [
      [2.033, 3.94],
      [2.058, 3.912],
      [2.13, 3.9],
      [2.174, 3.902],
      [2.2, 3.942],
    ],
    144,
  )
  lathe(
    g,
    pearl,
    [
      [1.36, 4.034],
      [1.55, 4.01],
      [1.97, 3.921],
      [2.086, 3.917],
    ],
    144,
  )
  arc(g, steel, 2.14, 3.901, 0.009)
  arc(g, milk, 1.908, 3.92, 0.012)
  arc(g, lit(0xb8eeff), 3.598, 3.38, 0.018)
  for (let i = 0; i < 12; i++) {
    const slat = group(g, 0, 0, 0, ((i + 0.5) * tau) / 12)
    const route = [
      [0, 3.912, 2.17],
      [0, 3.9, 2.828],
      [0, 3.84, 3.129],
      [0, 3.721, 3.418],
      [0, 3.58, 3.532],
      [0, 3.4, 3.572],
      [0, 3.342, 3.574],
      [0, 3.329, 3.665],
      [0, 3.163, 3.915],
      [0, 3.143, 4.083],
      [0, 3.176, 4.802],
    ]
    pipe(slat, gray, route, 0.012, false, 6, 40)
    pipe(
      slat,
      lit(0x94abff, 1.35),
      route.map(([x, y, z]) => [x, y - 0.01, z - 0.006]),
      0.0075,
      false,
      6,
      40,
    )
    box(slat, gray, 0.011, 0.006, 1.7, 0, 3.192, 5.86)
    const bar = glow(slat, 0, 3.335, 3.41, 2.85, 1.36, 0xa4ecff, 0.18)
    bar.rotation.x = pi / 2
  }

  // Recessed command light, ribbed diffuser and jeweled glass at its centre.
  lathe(
    g,
    pearl,
    [
      [0.98, 2.971],
      [1.087, 2.979],
      [1.098, 2.989],
      [1.11, 3.026],
      [1.106, 3.059],
      [1.093, 3.07],
      [1.058, 3.08],
      [1.056, 3.202],
      [1.11, 3.214],
      [1.174, 3.239],
      [1.22, 3.266],
      [1.27, 3.31],
      [1.376, 3.51],
      [1.43, 3.622],
      [1.46, 3.794],
      [1.44, 4.035],
    ],
    144,
  )
  lathe(
    g,
    steel,
    [
      [1.134, 3.22],
      [1.185, 3.236],
      [1.234, 3.27],
    ],
    128,
  )
  lathe(
    g,
    gray,
    [
      [1.407, 3.551],
      [1.434, 3.607],
      [1.464, 3.651],
      [1.477, 3.809],
      [1.481, 3.832],
      [1.451, 3.874],
    ],
    144,
  )
  lathe(
    g,
    lit(0x008aaa),
    [
      [1.064, 3.07],
      [1.063, 3.204],
    ],
    144,
  )
  for (const [r, y, d, m] of [
    [1.077, 3.07, 0.008, chrome],
    [1.068, 3.191, 0.009, neon],
    [1.08, 3.21, 0.01, steel],
    [1.45, 3.662, 0.02, pearl],
    [1.466, 3.78, 0.015, pearl],
    [1.46, 3.83, 0.015, chrome],
    [1.464, 3.86, 0.011, milk],
    [1, 2.974, 0.01, steel],
    [0.938, 2.982, 0.014, neon],
  ])
    arc(g, m, r, y, d)
  const cyan = metal(0x0082ac, 0.15, 0.53)
  cyan.emissive.set(0x007998)
  lathe(
    g,
    cyan,
    [
      [0.004, 2.879],
      [0.16, 2.882],
      [0.346, 2.891],
      [0.717, 2.925],
      [0.89, 2.963],
      [0.972, 2.976],
      [1.012, 2.977],
    ],
    144,
  )
  const lens = texture(1024, 1024, (c) => {
    c.translate(512, 512)
    const wash = c.createRadialGradient(0, 0, 40, 0, 0, 502)
    for (const [pct, col] of [
      [0, '#23aedd'],
      [0.18, '#124376'],
      [0.41, '#11cedf'],
      [0.85, '#007992'],
      [1, '#0a445a'],
    ])
      wash.addColorStop(pct, col)
    c.fillStyle = wash
    c.beginPath()
    c.arc(0, 0, 501, 0, tau)
    c.fill()
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24)
      c.fillStyle = '#052d4475'
      c.fillRect(90, -2, 413, 4)
      if (i % 2) continue
      c.shadowColor = '#edffff'
      c.shadowBlur = 20
      c.fillStyle = '#7decff'
      c.fillRect(117, -3, 386, 6)
      for (let j = 125; j < 495; j += 10) {
        c.fillStyle = 'white'
        c.beginPath()
        c.arc(j, 0, 2.65, 0, tau)
        c.fill()
      }
      c.shadowBlur = 0
    }
    for (const r of [95, 121, 410, 488, 503]) {
      c.strokeStyle = '#dfffff99'
      c.lineWidth = 2
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.stroke()
    }
  })
  const lensMap = decal(lens, 0.78, T.AdditiveBlending)
  plane(g, lensMap, 1.91, 1.91, 0, 2.876, 0, pi / 2)
  cyl(g, steel, 0.211, 0.176, 0.089, 0, 2.854, 0, 72)
  cyl(g, lit(0x94faff), 0.16, 0.134, 0.021, 0, 2.808, 0, 72)
  arc(g, chrome, 0.147, 2.801, 0.012)
  glow(g, 0, 2.788, 0, 3.97, 3.97, 0x44dbff, 0.23).rotation.x = pi / 2

  for (let i = 0; i < 36; i++) {
    const socket = group(g, 0, 0, 0, (i * tau) / 36)
    box(socket, steel, 0.019, 0.126, 0.016, 0, 3.133, 1.062)
    box(socket, i % 3 ? rim : graphite, 0.052, 0.102, 0.012, 0, 3.72, 1.477)
    box(socket, pearl, 0.007, 0.095, 0.014, 0, 3.721, 1.481)
    const led = group(socket, 0, 3.43, 1.348)
    led.rotation.x = 0.524
    const major = i % 6 === 0,
      medium = i % 3 === 0
    const r = major ? 0.159 : medium ? 0.083 : 0.043
    for (const [m, k, z, d] of [
      [chrome, 1.02, -0.01, 0.05],
      [graphite, 0.967, 0.011, 0.035],
      [steel, 0.801, 0.033, 0.009],
      [rubber, 0.72, 0.037, 0.01],
      [medium ? milk : amber, 0.655, 0.042, 0.008],
    ]) {
      cyl(led, m, k * r, k * r, d, 0, 0, z, major ? 48 : 18).rotation.x = pi / 2
    }
    glow(led, 0, 0, 0.052, r * 5, r * 5, major ? 0x96c6ff : 0xffca87, 0.31)
    if (major) lights(led, 0, 0, 0.062, 0.88, 0x8fc9ff)
    const screw = group(socket, 0, 3.299, 1.275)
    screw.rotation.x = 0.62
    cyl(screw, steel, 0.018, 0.019, 0.009, 0, 0, 0, 10).rotation.x = pi / 2
    cyl(screw, i % 4 === 0 ? neon : rim, 0.01, 0.011, 0.009, 0, 0, 0.003, 10).rotation.x = pi / 2
    cyl(socket, steel, 0.012, 0.013, 0.01, 0, 2.978, 1.045, 8)
  }
  return batch(g)
}
