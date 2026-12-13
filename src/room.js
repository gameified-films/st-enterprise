import { span } from './layout.js'
import { airlock } from './entrance.js'
import { applyFinishes } from './optics.js'
import * as T from 'three'
import { group, place, shade, batch } from './parts.js'
import { level, buildDeck, commandZ, helmZ } from './deck.js'
import { buildViewer } from './viewer.js'
import { buildCeiling } from './ceiling.js'
import { buildBulkheads } from './bulkheads.js'
import { makeChair } from './chairs.js'
import { buildInners } from './partitions.js'
import { makeHelm } from './helm.js'
import { flareRig } from './lighting.js'

export function buildRoom(scene, entry = true) {
  const room = group(scene)
  const seats = []
  function addSeat(node, x, z, type, name, angle = 0) {
    const world = node.localToWorld(new T.Vector3(x, 0, z))
    seats.push({ x: world.x, z: world.z, yaw: node.rotation.y + angle, type, name })
  }
  const effects = flareRig(scene)
  const { lights } = effects
  scene.background = new T.Color(0x11192a)
  const size = entry ? span : 1
  const shell = group(room)
  shell.scale.set(size, 1, size)
  const viewer = buildViewer(shell)
  viewer.userData.preserve = true
  effects.hud = viewer.getObjectByName('Window HUD')
  buildDeck(shell).userData.preserve = true
  buildCeiling(shell, lights).userData.preserve = true
  buildBulkheads(room, lights, addSeat, entry, size)
  const helm = group(room, 0, level.helm + 0.004, helmZ * size)
  helm.add(makeHelm())
  shade(helm, 0, 0.004, 0, 3.92, 1.8, 0.48)
  shade(helm, 0, 0.006, 0, 1.593, 1.547, 0.81)
  for (const side of [-1, 1]) {
    place(helm, makeChair('crew'), side * 0.994, 0, 0.939, -side * 0.079)
    shade(helm, side * 0.994, 0.004, 0.939, 1.1, 1.04)
    shade(helm, side * 0.994, 0.006, 0.939, 0.72, 0.68)
    addSeat(helm, side * 0.994, 0.939, 'crew', side < 0 ? 'Helm' : 'Navigation', -side * 0.079)
    lights(helm, side * 0.765, 1.259, -0.219, 0.835, 0x90d7ff, true)
  }
  batch(helm).userData.preserve = true
  const captain = group(room, 0, level.command + 0.022, commandZ * size)
  captain.add(makeChair('captain'))
  shade(captain, 0, 0.002, 0, 1.929, 1.84, 0.46)
  shade(captain, 0, 0.005, 0, 1.09, 0.88, 0.7)
  addSeat(captain, 0, 0, 'captain', 'Captain’s chair')
  batch(captain)
  buildInners(room, lights, addSeat, size)
  applyFinishes(room, size)
  // All motion is in display shaders, optical sprites and the camera.
  // Discard empty modeling groups and cache every rigid transform.
  function freeze(node) {
    for (const child of [...node.children]) {
      freeze(child)
      if (child.isGroup && !child.children.length) node.remove(child)
    }
    node.matrixAutoUpdate = false
    node.matrixWorldAutoUpdate = false
  }
  room.updateMatrixWorld(true)
  freeze(room)
  const door = entry ? airlock(scene, true) : null
  return { effects, seats, room, door }
}
