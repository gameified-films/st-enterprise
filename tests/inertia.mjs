import assert from 'node:assert/strict'
import { arrivalRoll, coastSeconds, drift, orbitRoll, runout, settleSeconds } from '../src/inertia.js'
const deg = 180 / Math.PI
for (const sign of [0.1, 0.9]) {
  for (const value of [0, 0.1, 0.5, 0.9, 1]) {
    const stream = [sign, value]
    const angle = arrivalRoll(() => stream.shift())
    assert.equal(Math.sign(angle), sign < 0.5 ? -1 : 1)
    assert(Math.abs(angle * deg) >= 10 && Math.abs(angle * deg) <= 15)
    const sky = {}, eye = {}
    drift(40, sky, eye, 0.5, { seconds: 0, angle })
    assert(Math.abs(sky.z - angle) < 1e-12)
    for (let i = 0; i <= 540; i++) {
      const seconds = i / 60
      drift(40 + seconds, sky, eye, 0.5, { seconds, angle })
      assert(Math.abs(eye.z * deg) <= 2.33)
      if (seconds > settleSeconds) assert.equal(sky.z, orbitRoll(40 + seconds, 0.5))
    }
  }
}
let max = 0
for (let i = 1; i < 90000; i++) {
  const a = orbitRoll(i / 60, 0.35)
  max = Math.max(max, Math.abs(a * deg))
  assert(Math.abs(a - orbitRoll((i - 1) / 60, 0.35)) * 60 * deg < 1.5)
}
assert(max > 5 && max < 7)
assert.equal(runout(0).speed, 1)
assert.equal(runout(coastSeconds).distance, 0)
assert(runout(2.24).speed > 0.04)
console.log('Arrival banks, delayed lean, drift limits and deceleration passed')
