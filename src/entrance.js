import { span, threshold } from './layout.js'
import * as T from 'three'
import { applyFinishes } from './optics.js'
import {
  batch,
  box,
  cyl,
  decal,
  glow,
  group,
  lit,
  metal,
  plane,
  texture,
  graphite,
  pearl,
  chrome,
  steel,
  gray,
  rim,
  milk,
  neon,
} from './parts.js'
import { panel } from './panels.js'

function lettering(s) {
  const map = texture(1024, 2048, (c, w) => {
    c.translate(s < 0 ? w : 0, 0)
    const print = (s, size, y, spacing, color) => {
      c.font = '600 ' + size + 'px Arial, sans-serif'
      c.fillStyle = color
      c.textAlign = 'center'
      for (let i = 0; i < s.length; i++) c.fillText(s[i], (i - (s.length - 1) * 0.5) * spacing, y)
    }
    print('BRIDGE', 100, 837, 118, '#152b3d')
    c.save()
    c.translate(-138, 0)
    print('DECK', 35, 700, 43, '#2a3c50')
    c.translate(239, 0)
    print('01', 35, 700, 43, '#2a3c50')
    c.restore()
    for (let i of [-1, 1]) {
      c.fillStyle = '#1a303f'
      c.fillRect(i * 455 - 360, 887, 720, 7)
      c.fillStyle = '#a42b1b'
      c.fillRect(i * 455 - 360, 900, 720, 3)
      c.fillRect(i * 455 - 360, 912, 720, 3)
      c.fillStyle = '#405069'
      c.fillRect(i * 470 - 196, 696, 390, 2)
      for (let j = 0; j < 14; j++) c.fillRect(i * (620 + j * 12), 927, 6, 10)
      c.save()
      c.translate(i * 750, 1028)
      print('1701', 25, 0, 18, '#1e3249')
      c.restore()
    }
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.moveTo(177 * s + i * s * 54, 1397)
      c.lineTo(192 * s + i * s * 54, 1397)
      c.lineTo(170 * s + i * s * 54, 1429)
      c.lineTo(192 * s + i * s * 54, 1461)
      c.lineTo(177 * s + i * s * 54, 1461)
      c.lineTo(154 * s + i * s * 54, 1429)
      c.fill()
    }
  })
  return decal(map)
}
export function airlock(scene, playable = false) {
  // The doors stay parallel to the threshold as they slide into the
  // wall pockets. The bridge push-in starts after the center seals clear.
  const set = group(scene, 0, 0.32, playable ? threshold : 4.02)
  const surround = group(set),
    leaves = []
  const alloy = metal(0xa1adbb, 0.285, 0.59),
    enamel = metal(0xd4d8df, 0.29, 0.35)
  const ceramic = metal(0x424958, 0.28, 0.47),
    seal = metal(0x101926, 0.24, 0.32)
  const latch = lit(0xff9728, 1.6).clone()
  for (let s of [-1, 1]) {
    const leaf = group(set, s * 0.445, 0, 0)
    leaves.push(leaf)
    box(leaf, graphite, 0.891, 2.58, 0.086, 0, 1.291, 0, 0.008)
    box(leaf, alloy, 0.862, 2.569, 0.05, 0, 1.29, 0.055, 0.009)
    box(leaf, enamel, 0.798, 2.55, 0.018, -s * 0.024, 1.287, 0.085, 0.009)
    box(leaf, chrome, 0.008, 2.56, 0.055, -s * 0.424, 1.29, 0.074, 0.003)
    for (let [x, w, m] of [
      [0.323, 0.018, gray],
      [0.339, 0.013, ceramic],
      [0.355, 0.012, steel],
      [0.394, 0.05, rim],
    ]) {
      box(leaf, m, w, 2.55, 0.017, x * s, 1.29, 0.093)
    }
    for (let y of [0.18, 2.36]) {
      box(leaf, graphite, 0.795, 0.004, 0.01, -s * 0.023, y, 0.092)
      box(leaf, steel, 0.795, 0.003, 0.01, -s * 0.023, y + 0.005, 0.092)
    }
    for (let i = 0; i < 12; i++) {
      const dot = cyl(
        leaf,
        i % 4 ? graphite : rim,
        0.007,
        0.007,
        0.008,
        0.392 * s,
        0.2 + i * 0.191,
        0.102,
        16,
      )
      dot.rotation.x = Math.PI / 2
    }
    plane(leaf, lettering(s), 0.86, 2.106, -0.003 * s, 1.217, 0.1)
    // Dark edge gasket, inset release rail and a pair of lit status marks.
    box(leaf, seal, 0.018, 2.57, 0.119, -s * 0.433, 1.29, 0.019, 0.004)
    box(leaf, rim, 0.016, 2.53, 0.021, -s * 0.392, 1.29, 0.09, 0.004)
    for (const y of [1.156, 1.913]) {
      box(leaf, graphite, 0.052, 0.131, 0.025, -s * 0.352, y, 0.092, 0.009)
      for (let i = 0; i < 3; i++)
        box(
          leaf,
          i === 2 ? milk : latch,
          0.022,
          0.021,
          0.011,
          -s * 0.352,
          y - 0.032 + 0.032 * i,
          0.108,
          0.003,
        )
    }
    if (playable) {
      box(leaf, enamel, 0.849, 2.54, 0.027, 0, 1.29, -0.052, 0.009)
      box(leaf, steel, 0.02, 2.54, 0.01, -s * 0.412, 1.29, -0.067)
      for (const y of [0.28, 2.29]) box(leaf, rim, 0.84, 0.007, 0.008, 0, y, -0.068)
    }
    batch(leaf)
    const g = surround
    box(g, ceramic, 2.65, 3.4, 0.19, 2.204 * s, 1.31, -0.158)
    // Recess the backing behind the panel bezels and illuminated jambs.
    box(g, rim, 1.58, 2.94, 0.225, 1.726 * s, 1.372, playable ? 0.15 : 0.239, 0.041)
    box(g, seal, 0.143, 2.839, 0.118, 0.943 * s, 1.325, 0.19, 0.022)
    box(g, steel, 0.096, 2.751, 0.169, 0.96 * s, 1.317, 0.218, 0.029)
    box(g, graphite, 0.069, 2.677, 0.16, 0.98 * s, 1.317, 0.24, 0.018)
    box(g, milk, 0.025, 2.47, 0.025, 0.98 * s, 1.27, 0.324, 0.009)
    glow(g, 0.98 * s, 1.25, 0.34, 0.58, 3.91, 0x98d4ff, 0.36)
    box(g, pearl, 0.55, 2.84, 0.172, 1.312 * s, 1.33, 0.201, 0.054)
    box(g, rim, 0.014, 2.687, 0.06, 1.491 * s, 1.33, 0.269)
    box(g, ceramic, 0.304, 2.687, 0.06, 1.78 * s, 1.33, 0.269)
    box(g, steel, 0.29, 0.577, 0.09, 1.227 * s, 1.455, 0.307, 0.032)
    box(g, graphite, 0.254, 0.542, 0.052, 1.227 * s, 1.455, 0.343, 0.026)
    plane(g, panel('vertical', s === 1 ? 0 : 1), 0.19, 0.379, 1.227 * s, 1.49, 0.374)
    for (let j = -1; j <= 1; j++)
      box(g, j === 0 ? latch : neon, 0.047, 0.014, 0.007, 1.227 * s + 0.068 * j, 1.247, 0.375)
    for (let i = 0; i < 28; i++)
      box(g, i % 2 ? graphite : rim, 0.23, 0.019, 0.033, 1.78 * s, 0.397 + 0.073 * i, 0.327, 0.004, 1)
    for (let j of [-1, 1]) {
      box(g, chrome, 0.458, 0.026, 0.032, 1.3 * s, 1.422 + 0.535 * j, 0.281, 0.009)
      box(g, steel, 1.56, 0.36, 0.079, 1.776 * s, 1.365 + 1.13 * j, 0.3, 0.032)
    }
  }
  box(surround, graphite, 4, 1, 0.3, 0, 3.07, 0)
  box(surround, pearl, 2.71, 0.306, 0.43, 0, 2.739, 0.09, 0.044)
  box(surround, steel, 2.08, 0.112, 0.128, 0, 2.575, 0.267, 0.029)
  box(surround, graphite, 1.95, 0.08, 0.08, 0, 2.565, 0.312, 0.023)
  box(surround, milk, 1.831, 0.018, 0.021, 0, 2.564, 0.353, 0.008)
  box(surround, rim, 2.11, 0.05, 0.445, 0, 0.012, 0.152, 0.016)
  if (playable) buildLift(surround, latch)
  batch(surround)
  applyFinishes(set, playable ? span : 1)
  return (sec) => {
    set.visible = playable || sec < 3.45
    // Rapid pickup, constant travel through the middle, then cushion
    // the stop. The opening is centered on the 17.36 s downbeat.
    const u = T.MathUtils.clamp((sec - 0.83) / 1.06, 0, 1)
    const ramp = 0.258
    const travel = (t) => (t < ramp ? (0.5 * t * t) / ramp : t - ramp / 2) / (1 - ramp)
    const k = u <= 0.5 ? travel(u) : 1 - travel(1 - u)
    leaves.forEach((v, i) => {
      v.position.x = (i * 2 - 1) * (0.445 + 0.927 * k)
    })
    latch.color.set(sec < 0.639 ? 0xffa127 : 0x40ffd4)
    return k
  }
}

// The lift has a continuous floor and a recessed frame on both sides of the threshold.
function buildLift(g, latch) {
  const dark = metal(0x172538, 0.44, 0.32)
  const floor = metal(0x364459, 0.32, 0.58)
  box(g, graphite, 3.9, 0.14, 3.78, 0, -0.05, 1.81)
  box(g, floor, 3.6, 0.032, 3.45, 0, 0.016, 1.91)
  box(g, pearl, 3.95, 0.16, 3.9, 0, 2.82, 1.8)
  box(g, graphite, 2.36, 0.04, 2.42, 0, 2.73, 1.94, 0.018)
  box(g, milk, 2.26, 0.036, 2.31, 0, 2.717, 1.94, 0.016)
  box(g, graphite, 3.9, 2.95, 0.18, 0, 1.37, 3.6)
  box(g, steel, 3.43, 0.07, 0.058, 0, 1.06, 3.34, 0.018)
  for (const s of [-1, 1]) {
    // Bridge-side door reveal and return around the opening.
    box(g, graphite, 0.116, 2.64, 0.378, s * 0.943, 1.312, -0.196, 0.018)
    box(g, steel, 0.074, 2.606, 0.372, s * 0.914, 1.303, -0.213, 0.016)
    box(g, milk, 0.025, 2.392, 0.038, s * 0.92, 1.295, -0.404, 0.008)
    box(g, pearl, 0.127, 2.67, 0.278, s * 1.018, 1.32, -0.266, 0.033)
    box(g, graphite, 1.44, 2.74, 0.105, s * 1.62, 1.32, 0.065)
    box(g, gray, 1.29, 2.78, 0.13, s * 0.673, 1.368, 3.457, 0.033)
    box(g, rim, 0.48, 2.76, 0.14, s * 1.551, 1.365, 3.46, 0.042)
    box(g, milk, 0.028, 2.38, 0.018, s * 1.345, 1.4, 3.375)
    box(g, dark, 0.19, 2.93, 3.43, s * 1.87, 1.37, 1.91)
    box(g, neon, 0.025, 0.007, 3.34, s * 1.37, 0.034, 1.84)
    box(g, rim, 0.052, 0.007, 3.34, s * 1.44, 0.034, 1.84)
    box(g, graphite, 0.022, 0.006, 3.36, s * 0.81, 0.035, 1.84)
    for (let j = 0; j < 3; j++) {
      const z = 0.88 + 1.022 * j
      box(g, gray, 0.122, 2.39, 0.992, s * 1.772, 1.406, z, 0.042)
      box(g, pearl, 0.075, 1.48, 0.948, s * 1.733, 1.84, z, 0.035)
      box(g, steel, 0.036, 0.108, 0.98, s * 1.674, 1.02, z, 0.014)
      box(g, neon, 0.021, 0.012, 0.96, s * 1.651, 1.066, z)
      box(g, milk, 0.045, 0.054, 0.978, s * 1.72, 0.187, z, 0.016)
      for (let i = 0; i < 10; i++) box(g, rim, 0.013, 0.011, 0.75, s * 1.706, 0.385 + i * 0.041, z)
    }
    box(g, chrome, 0.069, 0.069, 3.13, s * 1.58, 1.02, 1.915, 0.031)
    box(g, graphite, 0.098, 2.59, 0.145, s * 1.589, 1.342, 0.385, 0.027)
    box(g, milk, 0.038, 2.38, 0.038, s * 1.589, 1.36, 0.47, 0.012)
    box(g, steel, 0.19, 0.039, 2.77, s * 1.242, 2.73, 1.889)
    box(g, neon, 0.014, 0.01, 2.73, s * 1.23, 2.707, 1.88)
  }
  box(g, pearl, 2.26, 0.246, 0.481, 0, 2.655, -0.173, 0.028)
  box(g, graphite, 1.82, 0.085, 0.19, 0, 2.555, -0.336, 0.019)
  box(g, latch, 1.58, 0.017, 0.023, 0, 2.548, -0.44)
  box(g, steel, 1.85, 0.041, 0.87, 0, 0.02, -0.039, 0.009)
  for (const z of [-0.39, -0.29, 0.17, 0.29]) box(g, dark, 1.74, 0.003, 0.02, 0, 0.042, z)
  const sign = texture(1024, 256, (c, w, h) => {
    c.fillStyle = '#102134'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#d4efff'
    c.font = 'bold 97px Arial'
    c.textAlign = 'center'
    c.fillText('T U R B O L I F T', w / 2, 163)
  })
  plane(g, decal(sign), 1.06, 0.265, 0, 1.66, 3.33).rotation.y = Math.PI
}
