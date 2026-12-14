import * as T from 'three'
import { span, threshold } from '../src/layout.js'

// Knots at the threshold, the two side stations, and the exact first-person
// starting pose. Cubic interpolation preserves velocity at the interior knots.
const track = [
  [0, 0, 1.862, threshold + 1.331, 0, -0.067, 53],
  [1.5, 0, 1.87, threshold + 1.132, 0, -0.061, 53],
  [3, 0, 1.933, threshold + 0.19, 0, -0.074, 54],
  [4.5, -0.58, 2.041, 4.45, -0.292, -0.118, 55],
  [6, -1.245, 2.107, 2.765 * span, -0.748, -0.133, 55],
  [7.5, -0.265, 2.16, 2.745 * span, -0.093, -0.139, 54],
  [9, 1.035, 2.06, 3.12 * span, 0.664, -0.109, 54],
  [10.5, 0.717, 2.01, 4.079 * span, 0.275, -0.089, 52],
  [12, 0, 2.122, 4.55 * span, 0, -0.111, 49.583],
]
function spline(t, j) {
  const n = track.length - 1,
    idx = Math.min(n - 1, Math.floor(t / 1.5)),
    x = t / 1.5 - idx
  const b = track[idx][j],
    c = track[idx + 1][j]
  const m = idx === 0 ? 0 : (c - track[idx - 1][j]) * 0.5
  const k = idx >= n - 1 ? 0 : (track[idx + 2][j] - b) * 0.5
  return b + x * (m + x * (3 * (c - b) - 2 * m - k + x * (2 * (b - c) + m + k)))
}
export function setup(tour) {
  const doors = tour.room.door
  const { camera: c, render } = tour
  return (sec) => {
    doors(sec)
    const [x, y, z, a, b, f] = [1, 2, 3, 4, 5, 6].map((i) => spline(sec, i))
    c.position.set(x * span, y, z)
    c.rotation.set(b, a, -0.006 * Math.sin(a * 2), 'YXZ')
    if (c.aspect <= 1) {
      const k = T.MathUtils.smoothstep(sec, 0.69, 3.63)
      const pass = T.MathUtils.smoothstep(sec, 2.38, 4.5) * (1 - T.MathUtils.smoothstep(sec, 9.27, 11.45))
      c.rotation.x -= 0.092 * pass
      c.fov = f + 36 + 10 * k - 7.25 * pass
    } else c.fov = f
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    render(sec + 1.55)
  }
}
