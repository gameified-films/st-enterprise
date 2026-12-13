import * as T from 'three'

// On machines that render WebGL on the CPU, use a coarser index buffer
// only while walking. Share the original UVs, normals, colors, and positions.
function coarseIndex(geometry, scale) {
  const { position } = geometry.attributes
  const src = geometry.index?.array
  const n = src?.length || position.count
  const remap = new Uint32Array(position.count)
  const verts = new Map()
  for (let i = 0; i < position.count; i++) {
    const x = Math.round(position.getX(i) * scale)
    const y = Math.round(position.getY(i) * scale)
    const z = Math.round(position.getZ(i) * scale)
    const hash = (x * 2048 + y) * 2048 + z
    let index = verts.get(hash)
    if (index === undefined) {
      index = i
      verts.set(hash, index)
    }
    remap[i] = index
  }
  const ArrayType = position.count < 65535 ? Uint16Array : Uint32Array
  const indices = new ArrayType(n)
  let used = 0
  for (let i = 0; i < n; i += 3) {
    const a = remap[src ? src[i] : i],
      b = remap[src ? src[i + 1] : i + 1],
      c = remap[src ? src[i + 2] : i + 2]
    if (a === b || b === c || a === c) continue
    indices[used++] = a
    indices[used++] = b
    indices[used++] = c
  }
  const proxy = new T.BufferGeometry()
  proxy.setIndex(new T.BufferAttribute(indices.slice(0, used), 1))
  for (const [key, attribute] of Object.entries(geometry.attributes)) proxy.setAttribute(key, attribute)
  return proxy
}

export function movementDetail(room, software) {
  if (!software) return () => {}
  const proxies = []
  room.traverse((o) => {
    if (
      !o.isMesh ||
      o.parent.userData.preserve ||
      o.material.map ||
      o.material.transparent ||
      o.material.uniforms?.mapped?.value === 1
    )
      return
    const geo = o.geometry
    if ((geo.index?.count || geo.attributes.position.count) < 504) return
    const simple = coarseIndex(geo, 29)
    proxies.push([o, geo, simple])
  })
  let on = false
  return (active) => {
    if (on === active) return
    on = active
    for (const [o, geo, simple] of proxies) o.geometry = on ? simple : geo
  }
}
