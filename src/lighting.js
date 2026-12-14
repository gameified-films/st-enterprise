import { threshold } from './layout.js'
import * as T from 'three'
import { texture, tau } from './parts.js'

function flareMap() {
  return texture(1536, 384, (c, w, h) => {
    c.translate(w / 2, h / 2)
    c.globalCompositeOperation = 'lighter'
    function spot(x, y, rx, ry, colors) {
      c.save()
      c.translate(x, y)
      c.scale(rx, ry)
      const fill = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      for (const [p, color] of colors) fill.addColorStop(p, color)
      c.fillStyle = fill
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    const haze = [
      [0, '#defbffb5'],
      [0.1, '#99d2ff74'],
      [0.23, '#659dff47'],
      [0.57, '#257bff19'],
      [1, '#0e70ff00'],
    ]
    const white = [
      [0, 'white'],
      [0.16, '#f5ffffda'],
      [0.38, '#d9ebff70'],
      [0.74, '#b0dfff28'],
      [1, '#b3cfff00'],
    ]
    spot(0, 0, 271, 179, haze)
    spot(0, 0, 146, 132, white)
    spot(0, 0, 677, 29, haze)
    spot(-341, 0, 296, 16, [
      [0, '#92bbff38'],
      [1, '#426dff00'],
    ])
    spot(432, -1, 108, 10, [
      [0, '#96ccff5d'],
      [1, '#426dff00'],
    ])
    spot(0, 0, 751, 8, [
      [0, '#efffffd2'],
      [0.26, '#87cfff9c'],
      [0.61, '#408cff52'],
      [1, '#317eff00'],
    ])
    spot(0, -1, 617, 2.08, white)
    spot(0, 7, 403, 2.35, [
      [0, '#419effbe'],
      [1, '#337aff00'],
    ])
    spot(0, -11, 232, 2.26, [
      [0, '#98f4ff7e'],
      [1, '#75e1ff00'],
    ])
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 12)
      spot(0, 0, i % 2 ? 112 : 138, 2.09, white)
    }
    spot(0, 0, 44, 44, white)
    spot(0, 0, 21, 21, white)
  })
}
function ghostMap() {
  return texture(192, 192, (c, w, h) => {
    const grad = c.createRadialGradient(96, 96, 2, 96, 96, 94)
    for (const [p, k] of [
      [0, '#df76ff05'],
      [0.3, '#59bdff10'],
      [0.72, '#35cafe17'],
      [0.89, '#48a5ff34'],
      [0.91, '#3971fb1d'],
      [1, '#444eff00'],
    ])
      grad.addColorStop(p, k)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
  })
}

export function flareRig(scene) {
  const points = [],
    map = flareMap(),
    ghost = ghostMap()
  const group = new T.Group()
  group.name = 'Optical flares'
  scene.add(group)
  const sprite = (map, color) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: false,
        toneMapped: false,
      }),
    )
    s.frustumCulled = false
    s.renderOrder = 10
    group.add(s)
    return s
  }
  const ghosts = Array.from({ length: 4 }, () => sprite(ghost, 0xa3dfff))
  function lights(node, x, y, z, power, color, helm = false) {
    const pos = node.localToWorld(new T.Vector3(x, y, z))
    const d = new T.Vector3(0, 0, 1).transformDirection(node.matrixWorld)
    const image = sprite(map, color)
    image.position.copy(pos).addScaledVector(d, 0.046)
    points.push({ pos, power, color, d, image, helm, phase: pos.x * 1.83 + pos.y * 0.79 - pos.z })
  }
  const projected = new T.Vector3(),
    diff = new T.Vector3(),
    brightest = new T.Vector3()
  function update(camera, time = 0, aperture = 1) {
    if (!group.visible) return
    if (aperture === 0 && camera.position.z > threshold) {
      for (const sprite of group.children) sprite.visible = false
      return
    }
    camera.updateMatrixWorld()
    let strongest = 0
    const factor = Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) * 2
    for (const f of points) {
      projected.copy(f.pos).project(camera)
      const radial = Math.max(Math.abs(projected.x), Math.abs(projected.y))
      const distance = diff.subVectors(camera.position, f.pos).length()
      const facing = f.d.dot(diff.normalize())
      const visible = projected.z < 1 && projected.z > 0 && radial < 1.15 && facing > 0.16 && distance > 0.18
      f.image.visible = visible
      if (!visible) continue
      const amount = Math.min(1, (1.15 - radial) * 3.85) * Math.min(1, (facing - 0.16) * 2.23)
      // Taper the streak away from the optical axis. The two helm bars
      // should brighten independently as the viewer crosses the centerline.
      const offAxis = Math.hypot(projected.x * camera.aspect, projected.y)
      const alignment = 1 / (1 + offAxis * offAxis * (f.helm ? 2.8 : 0.82))
      const glint = 0.91 + 0.058 * Math.sin(time * 0.86 + f.phase) + 0.032 * Math.sin(time * 1.49 - f.phase)
      const throughDoor = camera.position.z > threshold ? aperture * aperture : 1
      const power =
        f.power * amount * glint * (0.25 + 0.75 * alignment) * throughDoor * (f.helm ? 0.44 : 0.85)
      const scale =
        (0.28 + 0.715 * f.power) *
        factor *
        Math.min(1.23, Math.pow(4.96 / distance, 0.36)) *
        (0.68 + 0.32 * alignment) *
        (f.helm ? 0.68 : 0.94) *
        (0.95 + 0.05 * glint)
      f.image.scale.set(scale, scale * 0.25, 1)
      f.image.material.opacity = power * 0.665
      if (power > strongest && f.color !== 0xffdcad) {
        strongest = power
        brightest.copy(projected)
      }
    }
    for (let j = 0; j < ghosts.length; j++) {
      const s = ghosts[j]
      s.visible = strongest > 0.16
      if (!s.visible) continue
      const k = [-0.48, -0.73, -1.12, 0.67][j]
      s.position.set(brightest.x * k, brightest.y * k, -0.58).unproject(camera)
      s.material.opacity = (strongest - 0.16) * 0.7 * [0.24, 0.44, 0.37, 0.19][j]
      const span = [0.178, 0.092, 0.234, 0.061][j] * factor
      s.scale.set(span, span * 0.996, 1)
    }
  }
  return { lights, points, update, group }
}
