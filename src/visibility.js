import * as T from 'three'

// The default bounding spheres overestimate the area of long, thin consoles
// and circular deck rings. Use tight boxes in each assembly's local space
// as a second test. The whole bridge is rigid, except for the lift.
export function bridgeVisibility(root, hud) {
  const groups = new Map()
  root.traverseVisible((mesh) => {
    if (!mesh.isMesh || !mesh.frustumCulled || mesh === hud || mesh.children.length) return
    const parent = mesh.parent
    if (!groups.has(parent)) groups.set(parent, [])
    const geo = mesh.geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    const box = geo.boundingBox.clone().applyMatrix4(mesh.matrix).expandByScalar(0.001)
    groups.get(parent).push({ mesh, box })
  })
  const view = new T.Matrix4(),
    clip = new T.Matrix4(),
    frustum = new T.Frustum()
  let previous = null
  return (camera) => {
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (previous?.equals(view)) return
    previous ??= new T.Matrix4()
    previous.copy(view)
    for (const [parent, items] of groups) {
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(view, parent.matrixWorld))
      for (const { mesh, box } of items) mesh.visible = frustum.intersectsBox(box)
    }
  }
}
