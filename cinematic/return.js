import * as T from 'three'
import { span } from '../src/layout.js'

// Timed Hermite keys. The end keys hold briefly to give the editor a clean cut.
// The interior takes the camera from the port side of the glass, looks aft
// over the two helm positions, then turns to follow the ship's heading.
const aft = [
  // time, x, height, z, yaw, pitch, roll, horizontal fov, portrait fov
  [0, -1.83, 1.52, -3.38, 2.29, -0.031, 0.012, 85, 91],
  [1.22, -1.03, 1.595, -4.07, 2.777, -0.044, 0.008, 88, 94],
  [2.32, 0, 1.71, -4.31, Math.PI, -0.065, 0, 90, 96],
  [3.45, 1.03, 1.835, -3.98, 3.62, -0.086, -0.018, 88, 94],
  [4.34, 1.43, 1.93, -3.29, 4.26, -0.096, -0.055, 89, 94],
  [5.19, 0.91, 1.907, -2.81, 5.48, -0.082, -0.094, 92, 92],
  [5.99, 0.155, 1.724, -3.395, 6.21, -0.063, -0.018, 88, 88],
  [6.35, 0.04, 1.706, -4.065, 6.267, -0.071, 0, 86, 86],
  [6.65, 0, 1.701, -4.949, 2 * Math.PI, -0.089, 0, 84, 84],
  [6.71, 0, 1.701, -5.119, 2 * Math.PI, -0.097, 0, 84, 84],
]
function sample(rows, t) {
  t = T.MathUtils.clamp(t, rows[0][0], rows.at(-1)[0])
  let i = 0
  while (i + 2 < rows.length && rows[i + 1][0] < t) i++
  const a = rows[i],
    b = rows[i + 1],
    prev = rows[i - 1],
    next = rows[i + 2]
  const h = b[0] - a[0],
    u = (t - a[0]) / h
  const result = []
  for (let j = 1; j < a.length; j++) {
    const d = (b[j] - a[j]) / h
    function velocity(left, right) {
      if (left * right <= 0) return 0
      return (2 * left * right) / (left + right)
    }
    const v0 = prev ? velocity((a[j] - prev[j]) / (a[0] - prev[0]), d) : d * 0.558
    const v1 = next ? velocity(d, (next[j] - b[j]) / (next[0] - b[0])) : 0
    result.push(a[j] + u * h * (v0 + u * (3 * d - 2 * v0 - v1 + u * (v0 + v1 - 2 * d))))
  }
  return result
}
function lens(c, widthFov, verticalFov) {
  c.fov =
    c.aspect > 1 ? (360 / Math.PI) * Math.atan(Math.tan((widthFov * Math.PI) / 360) / c.aspect) : verticalFov
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
}

export function reverse(tour) {
  const { camera: c, render } = tour
  tour.room.door(0)
  return (t) => {
    const [x, y, z, yaw, pitch, roll, hf, vf] = sample(aft, t)
    c.position.set(x * span, y, z * span)
    c.rotation.set(pitch, yaw, roll, 'YXZ')
    lens(c, hf, vf)
    render(13.55 + t)
  }
}

// World units are in saucer coordinates. The first position is immediately
// outside the forward glass. As the lens passes the registry it banks and
// turns through pi, removing the last of the roll at the final chord.
const course = [
  // time, x, height, z, yaw, pitch, roll, wide hfov, vertical hfov
  [0, 0, 4.85, -3.35, 0, -0.09, 0, 84, 53.8],
  [0.67, -0.25, 5.27, -7.3, -0.012, -0.16, 0.018, 86, 56],
  [1.5, -1.8, 6.68, -14.4, -0.145, -0.28, 0.079, 92, 60],
  [2.15, -4.7, 8.27, -23.2, -0.6, -0.37, 0.185, 96, 63],
  [2.8, -7.5, 10.94, -34.3, -1.65, -0.46, 0.263, 100, 69],
  [3.45, -9.6, 12.89, -47.6, -2.64, -0.355, 0.192, 94, 70],
  [4.08, -9.75, 12.05, -62.1, -2.966, -0.238, 0.103, 80, 56.5],
  [4.92, -5, 9.48, -81.85, -3.082, -0.153, 0.038, 58.45, 44.4],
  [5.82, -0.61, 7.95, -99.1, -3.135, -0.109, 0.004, 44.4, 36.1],
  [6.36, 0, 7.49, -104.2, -Math.PI, -0.099, 0, 40, 34.25],
  [7.34, 0, 7.22, -106.6, -Math.PI, -0.095, 0, 38.85, 33.55],
]
export function depart(c, t) {
  const [x, y, z, yaw, pitch, roll, hf, vf] = sample(course, t)
  c.position.set(x, y, z)
  c.rotation.set(pitch, yaw, roll, 'YXZ')
  lens(c, hf, (360 / Math.PI) * Math.atan(Math.tan((vf * Math.PI) / 360) / c.aspect))
}
