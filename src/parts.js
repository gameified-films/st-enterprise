import * as T from 'three'
import { roundedBox } from './rounded.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const pi = Math.PI,
  tau = 2 * pi,
  deg = pi / 180
const cache = new Map()
export function metal(color, shine = 0.32, metalness = 0.21) {
  const key = [color, shine, metalness].join(':')
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, roughness: shine, metalness }))
  return cache.get(key)
}
export function lit(color, strength = 1) {
  const key = color + '_' + strength
  if (!cache.has(key))
    cache.set(
      key,
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), toneMapped: false }),
    )
  return cache.get(key)
}
export const pearl = metal(0xf1f3f6, 0.26, 0.22),
  bone = metal(0xdbdfe6, 0.32, 0.3),
  gray = metal(0xbac2ca, 0.34, 0.47),
  rim = metal(0x848e9c, 0.27, 0.65),
  steel = metal(0xc5ced9, 0.18, 0.86),
  chrome = metal(0xf8fdff, 0.11, 0.97),
  graphite = metal(0x252832, 0.34, 0.4),
  rubber = metal(0x101219, 0.4, 0.1),
  milk = lit(0xfcffff, 1.2),
  amber = lit(0xffe1b1, 1.3),
  neon = lit(0x68bdff, 1.7),
  blue = lit(0x374df9, 1.4)

export function place(parent, item, x = 0, y = 0, z = 0, ry = 0) {
  parent.add(item)
  item.position.set(x, y, z)
  if (ry) item.rotation.y = ry
  return item
}
export const group = (g, ...p) => place(g, new T.Group(), ...p)
export const mesh = (g, geometry, material, ...p) => place(g, new T.Mesh(geometry, material), ...p)
const boxGeo = new T.BoxGeometry(),
  planeGeo = new T.PlaneGeometry()
export function box(g, m, w, h, d, x = 0, y = 0, z = 0, r = 0, s = 2) {
  if (r) return mesh(g, roundedBox(w, h, d, s, r), m, x, y, z)
  const o = mesh(g, boxGeo, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function plane(g, m, w, h, x = 0, y = 0, z = 0, rx = 0) {
  const o = mesh(g, planeGeo, m, x, y, z)
  o.scale.set(w, h, 1)
  o.rotation.x = rx
  return o
}
export function cyl(g, m, rt, rb, h, x, y, z, n = 40) {
  return mesh(g, new T.CylinderGeometry(rt, rb, h, n), m, x, y, z)
}
export function rod(g, m, a, b, r, n = 10) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b)
  const mid = start.clone().lerp(end, 0.5)
  const o = cyl(g, m, r, r, start.distanceTo(end), ...mid, n)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
  return o
}
export function pipe(g, m, points, r, closed = false, sides = 8, steps = points.length * 2) {
  const path = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    closed,
  )
  return mesh(g, new T.TubeGeometry(path, steps, r, sides, closed), m)
}
export function lathe(g, m, points, n = 96) {
  return mesh(
    g,
    new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      n,
    ),
    m,
  )
}
export function arc(g, m, r, y, d, a = 0, b = tau) {
  const o = mesh(g, new T.TorusGeometry(r, d, 8, Math.max(16, Math.ceil((b - a) * 21)), b - a), m, 0, y, 0)
  o.rotation.order = 'YXZ'
  o.rotation.set(pi / 2, -a, 0)
  return o
}
// Slices of the concentric decks, angles measured clockwise from the viewscreen.
export function sector(g, m, ri, ro, a, b, y, h = 0.003, segments = Math.ceil((b - a) * 22)) {
  const path = new T.Shape()
  for (let i = 0; i <= segments; i++) {
    const u = a + ((b - a) * i) / segments
    path[i ? 'lineTo' : 'moveTo'](ro * Math.sin(u), ro * Math.cos(u))
  }
  for (let i = segments; i >= 0; i--) {
    const u = a + ((b - a) * i) / segments
    path.lineTo(ri * Math.sin(u), ri * Math.cos(u))
    if (!ri) break
  }
  path.closePath()
  return horizontal(g, m, path, y, h)
}
export function horizontal(g, m, path, y, h, bevel = 0) {
  const o = mesh(
    g,
    new T.ExtrudeGeometry(path, {
      depth: h,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 16,
    }),
    m,
    0,
    y - h,
    0,
  )
  o.rotation.x = -pi / 2
  return o
}
export function texture(width, height, draw) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  draw(c.getContext('2d', { willReadFrequently: true }), width, height)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function decal(map, opacity = 1, blend = T.NormalBlending) {
  return new T.MeshBasicMaterial({
    map,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: blend,
    toneMapped: false,
  })
}
let radial
export function glow(g, x, y, z, w, h, color, intensity = 0.4, add = true) {
  if (!radial)
    radial = texture(256, 256, (ctx) => {
      const c = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      for (const [t, a] of [
        [0, 1],
        [0.15, 0.85],
        [0.4, 0.5],
        [0.68, 0.17],
        [1, 0],
      ])
        c.addColorStop(t, 'rgba(255,255,255,' + a + ')')
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 256, 256)
    })
  const key = [color, intensity, add].join('-')
  if (!cache.has(key)) {
    const material = decal(radial, intensity, add ? T.AdditiveBlending : T.NormalBlending)
    material.color.set(color)
    cache.set(key, material)
  }
  return plane(g, cache.get(key), w, h, x, y, z)
}
export function shade(g, x, y, z, w, d, a = 0.65) {
  const o = glow(g, x, y, z, w, d, 0x100c15, a, false)
  o.rotation.x = -pi / 2
  o.renderOrder = 1
  return o
}

// Bake each stationary subassembly into batches, keeping spatial bounds local for frustum culling.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert(),
    bins = new Map()
  const items = []
  root.traverse((o) => {
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      Array.isArray(o.material) ||
      o.material.isShaderMaterial ||
      o.userData.dynamic ||
      o.morphTargetInfluences
    )
      return
    if (!o.geometry.attributes.position || !o.visible) return
    items.push(o)
  })
  for (const o of items) {
    const key = [
      o.material.id,
      o.renderOrder,
      !!o.geometry.index,
      Object.keys(o.geometry.attributes).sort().join(','),
    ].join('_')
    if (!bins.has(key)) bins.set(key, [])
    bins.get(key).push(o)
  }
  for (const list of bins.values()) {
    if (list.length < 2) continue
    const geo = list.map((o) => {
      const g = o.geometry.clone()
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      return g
    })
    const all = mergeGeometries(geo)
    if (!all) continue
    const first = list[0]
    const combined = mesh(root, all, first.material)
    combined.renderOrder = first.renderOrder
    for (const o of list) {
      if (o.children.length > 0) for (const child of [...o.children]) root.attach(child)
      o.removeFromParent()
    }
  }
  return root
}
