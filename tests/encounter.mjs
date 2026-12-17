import assert from 'node:assert/strict'
import {
  encounter,
  clearance,
  charging,
  deck,
  impactPoint,
  maxScars,
  reload,
  brace,
  recharge,
  torpedoTime,
} from '../src/combat/encounter.js'

function moveTo(sim, time, input) {
  assert(time >= sim.state.time)
  sim.advance(time - sim.state.time, input)
}
// Check audible releases against the physical projectiles. The second wing
// must wait for its own launch, even when both shots share an intercept.
const log = []
const run = encounter(0.3, (e) => log.push(e))
run.advance(1.84, { fire: true })
assert.equal(run.state.pulses.length, 2)
assert.equal(run.state.enemyShield, 100)
run.advance(3.5, { fire: true })
const banks = log.filter((e) => e.kind === 'phaser')
assert.equal(new Set(banks.map((e) => e.point.x)).size, 6)
const spacing = banks.slice(1).map((e, i) => e.born - banks[i].born)
assert(Math.min(...spacing) > 0.17 && Math.min(...spacing) < 0.21)
assert(Math.max(...spacing) > 0.4 && Math.max(...spacing) < 0.47)
const firstHit = log.find((e) => e.kind === 'strike')
assert(firstHit.born >= banks[0].born + banks[0].duration)
assert(firstHit.born - banks[0].born - banks[0].duration <= 1 / 60)
const [lead, trail] = run.state.incoming
assert(lead.origin && !trail.origin && lead.lock === trail.lock)
const launch = { ...lead.origin }
run.advance(0.25, { x: 1 })
assert.deepEqual(lead.origin, launch)
assert(trail.origin && Math.abs(trail.origin.x - lead.origin.x) > 20)
assert.equal(log.filter((e) => e.kind === 'plasma').length, 2)
run.advance(35, { fire: true })
assert(log.some((e) => e.kind === 'secondary' && e.local))
assert(log.some((e) => e.kind === 'secondary' && !e.local))

const fresh = encounter(0.3)
const s = fresh.state
assert.equal(s.phase, 'contact')
fresh.order('fire')
fresh.order('torpedo')
assert(!s.heat && !s.torpedo)
moveTo(fresh, 2.5)
assert(s.lock)
fresh.order('fire')
const heat = s.heat
assert(heat && s.enemyShield === 100 && s.pulses.length === 1)
fresh.advance(0.15)
assert.equal(s.enemyShield, 100)
fresh.order('fire')
assert.equal(s.heat, heat)
fresh.order('torpedo')
assert.equal(s.torpedo, reload)
fresh.order('torpedo')
assert.equal(s.shots.length, 1)
fresh.advance(0.9, { fire: true })
assert.equal(s.shots.length, 0)
assert(s.enemyShield < 100 && s.hits >= 3)
assert.equal(s.enemyHull, 100)
fresh.advance(2.5, { fire: true })
assert(s.overheat)
const first = s.hits
fresh.advance(0.8, { fire: true })
assert.equal(s.hits, first)
fresh.advance(3.6)
assert(!s.overheat && !s.torpedo && s.heat < 2)
assert(s.shield < 100 && s.hull === 100 && s.scars.length === 0)
moveTo(fresh, 15)
assert(!s.lock && s.visibility === 0)
fresh.order('torpedo')
assert.equal(s.torpedo, 0)
fresh.order('fire')
assert.equal(s.hits, first)
moveTo(fresh, 18.3)
assert(s.lock && s.incoming.length > 0)
moveTo(fresh, 19.2)
assert.equal(s.shield, 0)
assert.equal(s.hull, 100)
const hole = impactPoint(s, s.incoming[0])
moveTo(fresh, 19.4)
assert.equal(s.hull, 85)
assert.equal(s.scars.length, 1)
assert.equal(s.scars[0].x, hole.x)
assert.equal(s.scars[0].z, hole.z)
assert.equal(hole.y, deck(hole.x, hole.z))
const scar = { ...s.scars[0] }
fresh.advance(0.8, { x: -1, forward: 1 })
assert(s.x < -8 && s.forward > 6)
assert.deepEqual(s.scars[0], scar)
fresh.advance(90)
assert.equal(s.phase, 'defeat')
assert.equal(s.hull, 0)
assert(s.scars.length > 1 && s.scars.length <= maxScars)
assert.equal(s.events.length, 0)
fresh.order('escape')
fresh.order('boost')
assert(!s.escape && !s.guard)

// Counterplay depends on time of impact. A late launch must not erase
// a salvo already on its way to the Enterprise.
for (const early of [false, true]) {
  const counter = encounter(0.3)
  const a = counter.state
  moveTo(counter, 11)
  assert(charging(a))
  const release = a.nextVolley
  if (!early) moveTo(counter, release - 0.25)
  assert.equal(release - a.time > torpedoTime(a), early)
  counter.order('torpedo')
  moveTo(counter, release + 0.04)
  assert.equal(a.interrupted, early ? 1 : 0)
  assert.equal(a.incoming.length, early ? 0 : 1)
  assert.equal(a.disruption > 0, early)
  if (early) assert(a.enemyShield < 75 && a.enemyHull === 100)
  else assert(a.incoming[0].heavy)
}

const shield = encounter(0.21)
shield.advance(5.55)
shield.order('boost')
assert.equal(shield.state.guard, brace)
assert.equal(shield.state.recharge, recharge)
shield.advance(1.5)
assert.equal(shield.state.blocked, 2)
assert.equal(shield.state.shield, 100)
shield.advance(1.3)
shield.order('boost')
assert.equal(shield.state.guard, 0)
shield.advance(8)
assert.equal(shield.state.recharge, 0)
const avoid = encounter(0.16)
avoid.advance(5.4)
const bolt = avoid.state.incoming[0]
assert(clearance(avoid.state, bolt) < 0)
avoid.advance(0.98, { x: 1 })
assert(clearance(avoid.state, bolt) > 0)
const v = avoid.state.vx
avoid.advance(0.25)
assert(avoid.state.vx > 0 && avoid.state.vx < v)
avoid.advance(0.55)
assert.equal(avoid.state.dodged, 2)
assert.equal(avoid.state.shield, 100)
avoid.order('escape')
avoid.advance(0.9)
avoid.order('escape')
assert.equal(avoid.state.escape, 0)
avoid.order('escape')
avoid.advance(5)
assert.equal(avoid.state.phase, 'retreat')

// Check fixed-step invariance across desktop, mobile, and intermittent
// callbacks. All impulses, plasma locks and scars must land on the same tick.
function replay(parts) {
  const sim = encounter(0.7)
  for (const input of [{ forward: 1, fire: true }, { x: 1 }, { x: -1, fire: true }, { fire: true }, {}]) {
    for (let j = 0; j < parts; j++) sim.advance(5 / parts, input)
    sim.order('torpedo')
  }
  return sim.state
}
for (const parts of [1, 17, 60, 144, 300, 720]) assert.deepEqual(replay(parts), replay(40))

// Exercise many paths and both phases, checking outcomes via actual orders.
for (let i = 0; i < 30; i++) {
  let sawCloak = false,
    sawRush = false
  const sim = encounter(i / 30)
  const s = sim.state
  for (let frame = 0; frame < 800 && !s.end; frame++) {
    if (s.enemyShield === 0) sim.order('torpedo')
    const bolt = s.incoming[0]
    if (bolt?.heavy) sim.order('boost')
    const x = bolt && !s.guard ? (bolt.lock < 0 ? 1 : -1) : 0
    sim.advance(0.1, { x, forward: 1, fire: true })
    sawCloak ||= s.phase === 'cloak'
    sawRush ||= s.phase === 'frenzy'
    assert([s.hull, s.shield, s.heat, s.enemyShield, s.enemyHull].every((n) => n >= 0 && n <= 100))
    assert(Math.abs(s.x) <= 40 && s.forward <= 38 && s.forward >= -34)
    assert(s.incoming.length <= 3 && s.shots.length <= 1 && s.events.length < 95)
    assert(s.pulses.length <= 2 && s.burns.length <= 6)
    assert(Object.values(s.target).every(Number.isFinite))
  }
  assert(sawCloak && sawRush)
  assert.equal(s.phase, 'victory')
  assert.equal(s.enemyHull, 0)
  assert(s.dodged > 0)
  assert(!s.incoming.length && !s.shots.length)
  assert(s.end > 15 && s.end < 70)
  const idle = encounter(i / 30)
  idle.advance(70)
  assert.equal(idle.state.phase, 'defeat')
  assert(idle.state.scars.length && idle.state.scars.length <= maxScars)
}
console.log(
  'Kharon simulation passed across 30 approaches, including impacts, shields, heat, evasion, cloak, retreat, victory, loss and frame pacing.',
)
