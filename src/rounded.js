import { BoxGeometry, BufferAttribute } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Three rounds the box after expanding its six grids into triangle lists.
// Restore the original face-local indices. Edges between faces remain split,
// so normals, UV seams and the order of every triangle are unchanged.
const grids = new Map()
export function roundedBox(w, h, d, segments, r) {
  const box = new RoundedBoxGeometry(w, h, d, segments, r)
  if (box.index) return box
  if (!grids.has(segments)) {
    const n = segments * 2 + 1
    const grid = new BoxGeometry(1, 1, 1, n, n, n)
    const source = new Uint32Array(grid.attributes.position.count)
    grid.index.array.forEach((vertex, i) => {
      source[vertex] = i
    })
    grids.set(segments, { source, index: grid.index })
  }
  const { source, index } = grids.get(segments)
  for (const [name, a] of Object.entries(box.attributes)) {
    const data = new Float32Array(source.length * a.itemSize)
    for (let i = 0; i < source.length; i++) {
      for (let j = 0; j < a.itemSize; j++) data[i * a.itemSize + j] = a.array[source[i] * a.itemSize + j]
    }
    box.setAttribute(name, new BufferAttribute(data, a.itemSize))
  }
  return box.setIndex(index.clone())
}
