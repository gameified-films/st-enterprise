import { ease } from '../course.js'

// Simulation coordinates are the bridge's coordinates. Forward is -Z.
// Step independently of the renderer so a skipped frame cannot lose a hit.
const dt = 1 / 60
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const reload = 5.8
export const recharge = 10
export const brace = 2.15
export const jump = 5
export const chargeTime = 1.95
export const maxScars = 10
export const limits = { left: -40, right: 40, ahead: 38, astern: -34 }
export const dangerWidth = (shot) => (shot.heavy ? 15 : 12)
export const distance = (s) => -s.target.z
export const torpedoTime = (s) => distance(s) / 230
export const charging = (s) => !s.end && s.lock && s.heavy && s.nextVolley - s.time <= chargeTime

export function deck(x, z) {
  return -1.12 - 0.105 * Math.hypot(x, z) - 0.00085 * x * x
}

// A salvo leaves its last known intercept when the green flash appears.
// Lateral movement after that flash can slip the entire salvo.
export function encounter(seed = 0, sound = () => {}) {
  const s = {
    time: 0,
    phase: 'contact',
    end: 0,
    x: 0,
    forward: 0,
    vx: 0,
    speed: 0,
    shield: 100,
    hull: 100,
    heat: 0,
    overheat: false,
    nextPulse: 0,
    torpedo: 0,
    recharge: 0,
    guard: 0,
    escape: 0,
    lastHit: -10,
    shake: 0,
    roll: 0,
    enemyShield: 100,
    enemyHull: 100,
    visibility: 0,
    target: { x: 0, y: 0, z: -174, yaw: 0, bank: 0, pitch: 0 },
    lock: false,
    nextVolley: 5.3,
    volley: 0,
    heavy: false,
    incoming: [],
    shots: [],
    events: [],
    scars: [],
    dodged: 0,
    blocked: 0,
    interrupted: 0,
    disruption: 0,
    hits: 0,
    message: '',
    expires: 0,
  }
  let ticks = 0,
    clock = 0,
    id = 0,
    side = -1
  let nextVeil = 13,
    veil = -100,
    counter = 0
  let enrage = false,
    warning = false
  let thrust = 0,
    throttle = 0
  let patrol = Math.floor(seed * 4294967296)
  function random() {
    patrol = (Math.imul(1664525, patrol) + 1013904223) >>> 0
    return patrol / 4294967296
  }
  const shift = seed * Math.PI * 2
  const mirror = seed < 0.5 ? 1 : -1
  const playing = () => !s.end
  const tell = (msg, sec = 1.2) => {
    s.message = msg
    s.expires = s.time + sec
  }
  function emit(kind, point = null, extra = {}) {
    const event = { kind, point, born: s.time, id: ++id, ...extra }
    s.events.push(event)
    sound(event)
  }
  function end(result) {
    s.phase = result
    s.end = s.time
    s.shots.length = s.incoming.length = 0
    s.lock = false
    s.escape = s.guard = 0
    s.shake = result === 'retreat' ? 0 : 1
    emit(result, { ...s.target })
  }
  function maneuver(input) {
    const damp = 1 - Math.exp(-dt * 3.3)
    const dx = playing() ? input.x || 0 : 0
    const dz = playing() ? input.forward || 0 : 0
    s.vx += (dx * 22 - s.vx) * damp
    s.speed += (dz * 20 - s.speed) * damp * 0.66
    s.x = clamp(s.x + dt * s.vx, limits.left, limits.right)
    s.forward = clamp(s.forward + dt * s.speed, limits.astern, limits.ahead)
    if (s.x <= limits.left || s.x >= limits.right) s.vx = 0
    if (s.forward <= limits.astern || s.forward >= limits.ahead) s.speed = 0
    s.roll += ((0.065 * s.vx) / 22 - s.roll) * damp
    // Fire a short engine surge on acceleration and reversal, never while
    // pushing against an orbital limit or drifting with the controls up.
    const active = (dx * s.vx > 0 ? Math.sign(dx) : 0) + (dz * s.speed > 0 ? 3 * Math.sign(dz) : 0)
    if (active && active !== thrust && s.time >= throttle) {
      emit('impulse', null, { side: dx })
      throttle = s.time + 0.85
    }
    thrust = active
  }
  function track() {
    const t = s.time
    const close = ease(0, 4, t)
    const crossing = t * 0.39 + shift + 1.48 * Math.max(0, counter - 1 + ease(0, 1.8, t - veil))
    const angle = mirror * (0.131 * Math.sin(crossing) + 0.052 * Math.sin(0.77 * t) - 0.26 * (1 - close))
    const range = 164 + 24 * Math.cos(0.44 * t) + 62 * (1 - close) - s.forward
    s.target.z = -range
    s.target.x = (angle - 0.125 * Math.tanh(s.x * 0.036)) * range
    s.target.y = 1.6 + (0.037 + 0.035 * Math.sin(0.61 * t + 0.5 * shift)) * range
    s.target.yaw =
      -Math.atan2(s.target.x, range) + mirror * (0.57 * Math.cos(crossing) + 0.18 * Math.cos(0.77 * t))
    s.target.pitch = 0.15 + 0.16 * Math.sin(0.52 * t)
    s.target.bank = mirror * (0.28 * Math.cos(crossing) + 0.13 * Math.sin(0.87 * t))
    if (!enrage && s.enemyHull <= 47) {
      enrage = true
      nextVeil = Math.min(nextVeil, t + 0.8)
      s.heavy = true
      tell('Raider diverting power', 1.7)
      emit('alert')
    }
    if (t >= nextVeil && !s.incoming.length) {
      veil = t
      nextVeil = t + 13.9 + 2.2 * random()
      s.nextVolley = Math.max(s.nextVolley, t + 3.8)
      counter++
      emit('cloak')
      tell('Cloaking field detected')
    }
    const age = t - veil
    s.visibility = ease(0.4, 2.35, t) * (1 - ease(0, 0.65, age) + ease(1.76, 2.58, age))
    if (s.visibility < 0.44 && age < 3) s.enemyShield = Math.min(100, s.enemyShield + dt * (enrage ? 24 : 14))
    const lock = s.visibility > 0.66
    if (lock && !s.lock) emit('lock')
    s.lock = lock
    if (charging(s) && !warning) {
      warning = true
      emit('charging', { ...s.target })
    }
    if (t < 2.35) s.phase = 'contact'
    else if (age < 2.58) s.phase = 'cloak'
    else s.phase = s.enemyHull <= 46 ? 'frenzy' : 'attack'
  }
  function strike(type, point) {
    const torp = type === 'torpedo'
    const ratio = clamp((215 + s.target.z) / 105, 0, 1)
    const shielded = s.enemyShield > 0
    // Timing a torpedo to land inside the heavy charge discharges the
    // raider's field. Even a shielded ship loses its pending salvo.
    const interrupt = torp && charging(s)
    const power = torp
      ? shielded
        ? interrupt
          ? 35
          : 9
        : 19
      : (shielded ? 7.45 : 1.52) * (0.66 + 0.61 * ratio)
    if (shielded) {
      s.enemyShield = Math.max(0, s.enemyShield - power)
      if (!s.enemyShield) tell('Shields breached · Fire torpedo', 2)
    } else s.enemyHull = Math.max(0, s.enemyHull - power)
    emit('strike', point, { shielded, torp })
    s.hits++
    if (!s.enemyHull) end('victory')
    else if (interrupt) {
      s.nextVolley = s.time + 3.7
      s.disruption = 1.65
      s.interrupted++
      s.heavy = warning = false
      emit('disrupt', { ...s.target })
      tell('Heavy plasma interrupted', s.disruption)
    }
  }
  function pulse() {
    if (!s.lock || s.overheat || s.time < s.nextPulse || !playing()) return
    side *= -1
    s.nextPulse = s.time + 0.3
    s.heat = Math.min(100, s.heat + 11.4)
    const tip = { ...s.target }
    tip.x += side * 5
    tip.z += 4
    emit('phaser', tip, { side })
    strike('phaser', tip)
    if (s.heat >= 100) {
      s.overheat = true
      tell('Phasers overheated', 1.9)
      emit('hot')
    }
  }
  function order(action) {
    if (!playing()) return
    if (action === 'fire') pulse()
    if (action === 'torpedo' && s.torpedo <= 0) {
      if (!s.lock) return tell('Waiting for target lock')
      s.torpedo = reload
      const shot = { born: s.time, duration: torpedoTime(s), origin: { x: 0, y: -3.3, z: -38 }, id: ++id }
      s.shots.push(shot)
      emit('torpedo', shot.origin)
    }
    if (action === 'boost' && s.recharge <= 0) {
      s.guard = brace
      s.recharge = recharge
      s.shield = Math.min(100, s.shield + 14)
      emit('boost')
    }
    if (action === 'escape') {
      s.escape = s.escape ? 0 : jump
      tell(s.escape ? 'Warp core charging' : 'Withdrawal cancelled')
      emit('route')
    }
  }
  function fireVolley() {
    warning = false
    s.volley++
    const heavy = s.heavy
    // A raider on its second pass starts leading an already moving ship.
    // A fresh course change after the launch still defeats the lock.
    const lead = s.phase === 'frenzy' ? 0.88 : 0.38
    const lock = s.x + s.vx * lead
    const count = heavy ? 1 : s.phase === 'frenzy' || s.volley % 3 === 2 ? 3 : 2
    const duration = (heavy ? 1.62 : 1.27) + 0.0026 * (distance(s) - 160)
    const power = 1 + 0.39 * (1 - ease(112, 148, distance(s)))
    for (let i = 0; i < count; i++) {
      const side = (s.volley + i) % 2 ? 1 : -1
      const x = side * (6 + ((s.volley * 11 + counter * 7 + i * 5) % 12))
      // Alternate deep rim notches and interior penetrations so surviving
      // several salvos leaves a readable pattern rather than one trench.
      const radius = heavy
        ? 62
        : i === 0 || (s.volley % 2 === 0 && i === 1)
          ? 64 + 3 * random()
          : 37 + 14 * random()
      const z = -Math.sqrt(radius * radius - x * x)
      const origin = { ...s.target }
      origin.x += heavy ? 0 : side * 11
      origin.z += 5
      const born = s.time + i * 0.23
      s.incoming.push({
        id: ++id,
        born,
        origin,
        point: { x, y: deck(x, z), z },
        heavy,
        lock,
        duration,
        radius,
        power,
      })
    }
    s.nextVolley = s.time + (s.phase === 'frenzy' ? 2.32 : 3.35) + 0.55 * random()
    s.heavy = s.phase === 'frenzy' ? !heavy : (s.volley + 1) % 3 === 0
    emit(heavy ? 'heavy' : 'plasma', { ...s.target }, { count, heavy })
  }
  function hit(shot) {
    const heavy = shot.heavy
    if (clearance(s, shot) > 0) {
      s.dodged++
      tell('Evasive maneuver', 0.8)
      emit('miss', impactPoint(s, shot), { shot })
      return
    }
    const guarded = s.guard > 0
    // A shield absorbs the full bolt that breaks it. Only the following
    // hits can actually tear away material on the hull.
    if (guarded || s.shield > 0) {
      const contact = impactPoint(s, shot)
      if (guarded) {
        s.blocked++
        s.shield = Math.min(100, s.shield + 4)
      } else {
        s.shield = Math.max(0, s.shield - Math.round((heavy ? 42 : 16) * shot.power))
        s.lastHit = s.time
      }
      if (!s.shield) tell('Shields down · Hull exposed', 1.6)
      s.shake = guarded ? 0.12 : heavy ? 0.83 : 0.43
      emit('shield', contact, { heavy, guarded })
    } else {
      s.hull = Math.max(0, s.hull - Math.round((heavy ? 36 : 15) * shot.power))
      s.lastHit = s.time
      s.shake = heavy ? 1.35 : 0.96
      const p = impactPoint(s, shot)
      const scale = heavy ? 1.42 : 1
      if (s.scars.length === maxScars) s.scars.shift()
      s.scars.push({ ...p, scale, born: s.time })
      emit('breach', p, { heavy })
      tell((p.x > 0 ? 'Starboard' : 'Port') + ' hull breach', 1.6)
      if (!s.hull) end('defeat')
    }
  }
  function step(input) {
    s.time = ++ticks * dt
    s.shake *= Math.exp(-5.9 * dt)
    maneuver(input)
    while (s.events.length && s.time - s.events[0].born > 6) s.events.shift()
    if (!playing()) return
    track()
    for (const key of ['torpedo', 'recharge', 'guard', 'escape', 'disruption']) {
      if (s[key] > 0) {
        s[key] = Math.max(0, s[key] - dt)
        if (s[key] < 0.00001) s[key] = 0
        if (key === 'escape' && s.escape === 0) return end('retreat')
      }
    }
    if (s.time > s.nextPulse + 0.07 || s.overheat) s.heat = Math.max(0, s.heat - dt * (s.overheat ? 23 : 39))
    if (s.overheat && s.heat < 24) {
      s.overheat = false
      emit('ready')
    }
    if (s.time - s.lastHit > 4.5) s.shield = Math.min(100, s.shield + dt * 4)
    if (input.fire) pulse()
    if (!playing()) return
    if (s.shots.length && s.time - s.shots[0].born >= s.shots[0].duration) {
      s.shots.shift()
      if (s.lock) strike('torpedo', { ...s.target })
      else tell('Torpedo lost in cloak')
    }
    if (!playing()) return
    if (s.nextVolley <= s.time) fireVolley()
    while (s.incoming.length && s.time - s.incoming[0].born >= s.incoming[0].duration) hit(s.incoming.shift())
  }
  return {
    state: s,
    order,
    advance(seconds, input = {}) {
      clock += Math.max(seconds, 0)
      while (ticks + 1 <= clock * 60 + 0.000001) step(input)
    },
  }
}

// Run the same projection in both the flight renderer and impact resolver.
// A shielded bolt stops several metres above and ahead of the rim.
export function clearance(s, shot) {
  return Math.abs(s.x - shot.lock) - dangerWidth(shot)
}
export function impactPoint(s, shot) {
  const offset = s.x - shot.lock
  const x = shot.point.x - offset * 0.63
  const z = -Math.sqrt(Math.max(1, shot.radius * shot.radius - x * x))
  const shields = s.guard > 0 || s.shield > 0
  const slip = ease(0, 15, clearance(s, shot))
  // Follow the lost intercept away over the rim, without jumping to a
  // new endpoint on the first frame outside the hit radius.
  return {
    x: x - offset * 0.86 * slip,
    y: (shields ? -2.6 : deck(x, z)) + 11 * slip,
    z: shields ? shot.point.z - 14 : z,
  }
}
