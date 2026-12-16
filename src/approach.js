import { systems } from './course.js'

// Arrival sights are fixed for the whole visit, including a cancelled departure.
// The first track depends on the approach route. Revisits cycle the elevation.
const tracks = [
  [
    [-0.094, 0.019],
    [0.085, 0.058],
    [-0.21, -0.013],
  ], // Earth
  [
    [0.172, 0.02],
    [-0.312, 0.077],
    [0.012, -0.018],
  ],
  [
    [-0.115, 0.04],
    [0.272, 0.108],
    [-0.042, 0.012],
  ],
  [
    [0, 0],
    [-0.136, 0.085],
    [0.069, 0.035],
  ],
  [
    [-0.212, 0.026],
    [0.186, 0.069],
    [-0.052, -0.014],
  ],
  [
    [0.217, 0.041],
    [-0.135, 0.074],
    [0.04, -0.019],
  ],
  [
    [-0.23, 0.055],
    [0.176, 0.019],
    [-0.056, -0.024],
  ],
  [
    [0, 0],
    [-0.092, 0.035],
    [0.063, -0.014],
  ], // Kharon
]
export function approachFor(from, to, visits) {
  const [yaw, pitch] = tracks[to][(from + visits) % 3]
  // Only routes into a nebula can pass through a foreground cloud bank.
  const cloud = systems[to].nebula && (2 * from + to + visits) % 3 === 2
  return { yaw, pitch, cloud: cloud ? 1 : 0 }
}
