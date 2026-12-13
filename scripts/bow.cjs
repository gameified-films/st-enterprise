// Offline Drydock material bake. Coordinates match the saucer in src/space.js.
const { createCanvas } = require('@napi-rs/canvas'),
  sharp = require('sharp')
const W = 4096,
  H = 2048,
  K = H / Math.log(12),
  M = W / (Math.PI / 2) / 22.91831
const y = (l) => Math.log((72 * 0.48) / Math.max(2.88, l)) * K
const atlas = createCanvas(W, H),
  c = atlas.getContext('2d')
let seed = 9341
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const g = (v) => {
  v = Math.max(0, Math.min(255, Math.round(v)))
  return 'rgb(' + v + ',' + v + ',' + v + ')'
}
const rect = (v, x, t, w, h) => {
  c.fillStyle = g(v)
  c.fillRect(x, t, w, h)
}
function poly(v, points, s = 0) {
  c.beginPath()
  for (const [x, t] of points) c.lineTo(x, t)
  c.closePath()
  if (s) {
    c.strokeStyle = g(v)
    c.lineWidth = s
    c.stroke()
  } else {
    c.fillStyle = g(v)
    c.fill()
  }
}
function plate(x, t, w, h, d, fill, s = 1) {
  const path = [
    [x + d, t],
    [x + w - d, t],
    [x + w, t + d],
    [x + w, t + h - d],
    [x + w - d, t + h],
    [x + d, t + h],
    [x, t + h - d],
    [x, t + d],
  ]
  c.save()
  c.translate(1.4 * s, 1.85 * s)
  poly(218, path, 2.2 * s)
  c.restore()
  if (fill) poly(fill, path)
  poly(58, path, 1.86 * s)
  poly(96, path, 0.69 * s)
}
function latch(x, t) {
  rect(197, x + 0.6, t + 0.95, 5.8, 3.1)
  rect(39, x, t, 5.8, 3.1)
  rect(94, x + 0.8, t + 0.5, 3.1, 1.6)
}
function aztec(x, t, w, h, level) {
  c.save()
  c.translate(x, t)
  c.scale(w / 10, h / 10)
  if (rand() > 0.5) {
    c.translate(10, 0)
    c.scale(-1, 1)
  }
  if (rand() > 0.53) {
    c.translate(0, 10)
    c.scale(1, -1)
  }
  const base = 128 + (rand() - 0.5) * level
  rect(base, 0, 0, 10.08, 10.1)
  const fill = 128 + Math.sign(128 - base) * level * (0.12 + rand() * 0.53)
  poly(fill, [
    [0, 2],
    [3, 2],
    [3, 0],
    [7, 0],
    [7, 2],
    [9, 2],
    [9, 5],
    [6, 5],
    [6, 7],
    [8, 7],
    [8, 10],
    [3, 10],
    [3, 8],
    [1, 8],
    [1, 6],
    [3, 6],
    [3, 4],
    [0, 4],
  ])
  rect(base + (rand() - 0.5) * level, 0, 8, 2, 2.1)
  rect((base + fill) / 2, 5, 4, 3, 1)
  if (rand() > 0.6) rect(base, 4, 2, 2, 2)
  for (let j = 0; j < 5; j++)
    rect(125 + (rand() - 0.5) * level, rand() * 8, rand() * 9.5, 0.2 + rand() * 2, 0.14 + rand() * 0.17)
  c.restore()
}
function vents(x, t, w, h) {
  plate(x, t, w, h, 3, 74, 1.1)
  for (let j = 4; j < w - 3; j += 4) {
    rect(35, x + j, t + 2, 2, h - 4)
    rect(175, x + j + 1, t + 2, 0.94, h - 4)
  }
  rect(198, x + 3, t + 1, w - 6, 0.9)
}
function stencils(x, t) {
  rect(49, x, t, 9, 2.7)
  rect(189, x, t + 3.8, 8, 1.7)
  rect(177, x + 11, t, 3, 5)
  for (let j = 0; j < 4; j++) rect(67, x + 16 + j * 2, t, 1, 5)
}
async function bake() {
  rect(128, 0, 0, W, H)
  for (let j = 3; j <= 34; j++) {
    const t = y(j + 1),
      h = y(j) - t
    for (let i = 0; i < 36; i++) {
      const x = i * M,
        w = M
      c.save()
      c.translate(x, t)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      const n = rand(),
        b = rand(),
        z = rand(),
        p = rand()
      // Mirrored Aztec paint within each radial frame.
      {
        const rows = Math.max(1, Math.round(h / 34)),
          cols = b > 0.7 ? 2 : 4
        for (let u = 0; u < cols; u++)
          for (let v = 0; v < rows; v++) aztec((w * u) / cols, (h * v) / rows, w / cols, h / rows, 32)
      }
      // Recesses, service markings and stencils.
      {
        const q = 0.78
        const cut = Math.min(12, h * 0.12)
        if (b > 0.72 || i === 1) plate(4, 5, w - 8, h - 10, cut, null, q)
        if (n > 0.78 && h > 65) {
          const left = z > 0.47 ? 12 : w * 0.57
          plate(left, h * 0.25, w * 0.32, h * 0.46, 6, 118 + 15 * p, q)
          if (z > 0.24) stencils(left + 5, h * 0.26 + 3)
          latch(left + 6, h * 0.71 - 9)
          latch(left + w * 0.32 - 12, h * 0.71 - 9)
          if (p > 0.5) rect(163, left + w * 0.32 - 6, h * 0.34, 2, h * 0.22)
        }
        if (p < 0.18 && h > 50) vents(22, h - 23, 38, 11)
        if (n < 0.3 && h > 45) stencils(14, 12)
        if (z > 0.62)
          for (let k of [12, w - 18]) {
            latch(k, 9)
            latch(k, h - 14)
          }
        if (i % 4 === 2 && j % 2 === 0) {
          rect(40, w - 9, 0, 4, h)
          rect(204, w - 5, 0, 2, h)
          for (let k = 6; k < h - 4; k += 16) rect(163, w - 9, k, 4, 8)
        }
        if (b > 0.51) {
          for (let k = 0; k < 4; k++) rect(193, w - 36 + k * 4, 12, 2, 5)
        }
      }
      if (i === 0) {
        for (let k = 12; k < h - 10; k += 30) {
          rect(54, 59, k, 13, 6)
          rect(204, 61, k + 6, 11, 1.8)
        }
      }
      if (j === 11 || j === 12) {
        rect(46, 0, j === 12 ? h - 4 : 0, w, 3)
        rect(204, 0, j === 12 ? h - 6 : 4, w, 2)
      }
      if (j % 4 === 0 && i % 4 === 1 && h > 44) vents(15, h * 0.42, 70, 12)

      {
        if (i % 4 === 0) {
          rect(68, 0, 0, 10, h)
          rect(174, 10, 0, 1.6, h)
          rect(50, 2, 0, 5, h)
          for (let k = 8; k < h - 3; k += 17) {
            rect(142, 2, k, 4, 8)
            rect(183, 2, k, 4, 1)
          }
        }
        if (j === 8 || j === 10 || j === 14 || j === 20) {
          rect(201, 0, 4, w, 1.8)
          rect(52, 0, 1, w, 3)
          rect(76, 0, 10, w, 1.8)
          rect(156, 0, 12, w, 1)
          for (let k = 9; k < w - 2; k += 12) {
            rect(55, k, 6, 4, 2)
          }
        }
        if (j === 10 && i % 4 === 2 && h > 28) {
          plate(10, 20, w - 20, h - 32, 6, 102, 1.08)
          vents(14, 25, w - 30, 14)
          for (let p = 20; p < w - 15; p += 12) rect(179, p, 45, 5, 2)
        }
        if (i % 4 === 3 && j % 3 === 1 && h > 75) {
          rect(72, w - 18, h * 0.17, 18, h * 0.62)
          rect(196, w - 19, h * 0.17, 2, h * 0.62)
          for (let r = 0; r < 5; r++) rect(151, w - 15, h * 0.2 + r * 8, 11, 3)
        }
      }
      {
        rect(72, 0, 0, w, 1.7)
        rect(188, 0, 1.7, w, 1.6)
        rect(65, 0, 0, 1.5, h)
        rect(183, 1.5, 0, 1.3, h)
      }
      c.restore()
    }
  }
  const pixels = c.getImageData(0, 0, W, H)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const delta = (rand() + rand() - 1) * 9
    data[i] = data[i + 1] = data[i + 2] = data[i] + delta
  }
  // All channels are identical. Preserve every shade for the specular response.
  await sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .webp({ lossless: true, effort: 4 })
    .toFile('public/space/drydock.webp')
}
bake()
