// Eye path in deck coordinates. Smooth Hermite interpolation, distances in metres.
export async function setupWalk(frames) {
  const { deckY } = await import('/src/deck.js')
  const { constrain, obstacles } = await import('/src/navigation.js')
  const list = obstacles(tour.room.seats)
  const clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
  const path = [
    // seconds, x,z, lateral and forward velocities
    // Rise from the captain’s chair and pass the port end of the helm.
    [2.77, 0, 1.241, 0, 0],
    [3.56, -0.085, 0.469, -0.37, -0.59],
    [4.35, -0.71, 0.206, -0.99, -0.158],
    [5.54, -1.88, 0.022, -0.75, -0.385],
    [6.8, -2.47, -0.88, -0.085, -0.77],
    [8.55, -2.435, -1.865, 0, 0],
    [9.07, -2.435, -1.865, 0, 0],
    // Cross behind the helm as the stars begin to stretch.
    [10.59, -2.41, -0.923, 0.09, 0.811],
    [11.99, -1.865, 0.06, 0.782, 0.267],
    [13.77, -0.54, 0.225, 0.48, 0.006],
    [14.95, -0.235, 0.213, 0.115, -0.01],
    [15.62, -0.135, 0.202, 0.26, -0.017],
    [17.05, 0.78, 0.16, 0.895, -0.039],
    // Round the starboard end and settle near the glass.
    [18.46, 1.95, -0.084, 0.66, -0.442],
    [19.65, 2.425, -1.108, 0.092, -1.06],
    [20.89, 2.385, -2.39, -0.22, -0.891],
    [21.84, 1.91, -2.974, -0.617, -0.383],
    [23.27, 1.31, -3.228, -0.33, -0.133],
    [25.45, 0.401, -3.745, -0.37, -0.173],
    [27.7, -0.04, -3.95, 0, 0],
    [30, -0.04, -3.95, 0, 0],
  ]
  function at(t) {
    if (t <= path[0][0]) return path[0].slice(1, 3)
    let k = 1
    while (path[k][0] < t) k++
    let a = path[k - 1],
      b = path[k],
      dt = b[0] - a[0],
      u = clamp((t - a[0]) / dt),
      v = 1 - u
    return [1, 2].map(
      (j) =>
        a[j] * (1 - smooth(u)) + b[j] * smooth(u) + dt * (a[j + 2] * u * v * v - b[j + 2] * u * u * v),
    )
  }
  const route = Array.from({ length: frames }, (_, i) => at(i / 30))
  const level = route.map(([x, z]) => 1.712 + deckY(x, z))
  let stride = 0
  const poses = route.map(([x, z], i) => {
    const sec = i / 30
    const ease = (a, b) => smooth((sec - a) / (b - a))
    const stand = ease(2.767, 3.52)
    const [x0, z0] = route[Math.max(i - 1, 0)]
    const step = Math.hypot(x - x0, z - z0)
    const speed = Math.min(1, (step * 30) / 0.8) * ease(3.45, 4.14)
    const head = 0.02 * speed
    if (i > 104) stride += step * 5.55
    x += head * Math.sin(stride + 0.55)
    z += head * 0.28 * Math.sin(stride * 2)
    // Wait until the eyes are off the chair before enforcing walking limits.
    const safe = constrain({ x, z }, list)
    if (i >= 106 && Math.hypot(x - safe.x, z - safe.z) > 0.001)
      throw Error(`Bridge walk collides at frame ${i}`)
    // Ease eye height over the step between the upper and lower decks.
    let h = 0,
      sum = 0
    for (let j = -10; j <= 10; j++) {
      const w = Math.exp(-0.5 * (j / 4) ** 2)
      h += w * level[Math.min(frames - 1, Math.max(0, i + j))]
      sum += w
    }
    h = h / sum
    const y =
      1.626 +
      (h - 1.626) * stand +
      0.011 * speed * Math.sin(2 * stride) +
      0.0055 * stand * Math.sin(1.65 * sec) +
      0.033 * Math.sin(stand * Math.PI)
    // Look toward the glass, easing the pan as the helm passes the camera.
    const aim = 0.8 - 0.3 * ease(13.1, 17) + 0.02 * ease(20.12, 22.3) + 0.48 * ease(22.5, 27)
    const yaw = Math.atan2(aim * x, z + 6.228) + 0.0019 * speed * Math.sin(stride + 0.26)
    const pull =
      0.092 -
      0.045 * ease(3.2, 7.5) +
      0.019 * ease(8.5, 11) -
      0.068 * ease(11, 20.3) +
      0.049 * ease(22.7, 26)
    const pitch =
      Math.atan2(1.692 - y, Math.hypot(z + 6.228, x)) - pull + 0.0012 * speed * Math.sin(2 * stride + 0.5)
    const roll = 0.0029 * speed * Math.sin(stride) + 0.002 * stand * Math.sin(0.9 * sec)
    const fov =
      76 + 4 * ease(3.3, 6.9) - 10 * ease(9.6, 15.39) + 6 * ease(15.95, 21.3) - 12 * ease(22.5, 28.95)
    return [x, y, z, pitch, yaw, roll, fov]
  })
  window.walkPoses = poses
}
