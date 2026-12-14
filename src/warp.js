import './warp.css'
import { approachFor } from './approach.js'
import { arrivalRoll, settleSeconds } from './inertia.js'
import { systems, duration, drop, exitHit, transitDelay, recovery, bearing, flightFrame } from './course.js'
import { fadeEntryCue, playAction, flightTime, engageSound, releaseSound, endFlightSound } from './sound.js'

export function createWarp(ui, reduced, manual) {
  const el = (id) => document.getElementById(id)
  const panel = el('course'),
    status = el('courseStatus'),
    engage = el('engage'),
    abort = el('abort')
  const view = el('view'),
    tray = el('interface')
  let nav,
    current = 0,
    target = null,
    aboard = false,
    running = false,
    elapsed = 0,
    cancelled = null
  let previousPhase = '',
    dirty = false,
    pointerBack = false
  // A short bank can outlast the flight controls. Keep it on the paused
  // flight clock so standing up or plotting another course cannot reset it.
  const roll = { angle: 0, seconds: Infinity }
  let extra = 0, nextRoll = 0
  const visits = new Uint32Array(systems.length)
  let orbit = null, inbound = null, arrivalAge = Infinity
  let frame = { system: 0 },
    baseBearing = 84
  const options = systems.map((system, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'system'
    b.setAttribute('aria-pressed', 'false')
    b.dataset.system = i
    b.innerHTML =
      '<i class="planet" aria-hidden="true"></i><span>' +
      system.name +
      '<small>' +
      system.body +
      '</small></span>'
    b.onclick = () => select(i)
    b.style.setProperty('--planet', system.color)
    el('destinations').append(b)
    return b
  })
  function announce(message) {
    if (status.textContent !== message) status.textContent = message
  }
  // The voyage belongs to the ship. Only the controls belong to the seat.
  const playing = () => !el('experience').inert && !document.hidden
  const isOpen = () => aboard && playing()
  function updateCancel() {
    abort.disabled = !aboard || !running || cancelled !== null || elapsed >= drop + extra
    abort.hidden = abort.disabled
  }
  function update() {
    dirty = true
    panel.hidden = !aboard
    tray.classList.toggle('captain', aboard)
    tray.classList.toggle('travelling', running)
    el('replay').disabled = running
    updateCancel()
    el('setCourse').hidden = running
    el('transit').hidden = !running
    el('location').textContent = systems[current].name
    for (const [i, b] of options.entries()) {
      b.hidden = i === current
      b.disabled = !aboard || i === current || running
      b.setAttribute('aria-pressed', String(target === i))
    }
    engage.disabled = !aboard || running || target === null || target === current
    if (!running) announce(target === null ? 'Select destination' : 'Course to ' + systems[target].name)
  }
  function select(i) {
    if (!isOpen() || running || !systems[i] || i === current) return
    if (i === target) return cancel()
    if (target === null) fadeEntryCue()
    target = i
    ui.enableEntryAudio()
    playAction('route')
    update()
  }
  function command(inChair) {
    if (aboard === inChair) return
    aboard = inChair
    if (!running) target = null
    if (aboard) {
      ui.escape()
      pointerBack = document.pointerLockElement === view
      nav?.unlock()
      ui.enableEntryAudio()
      playAction('sit')
    } else {
      if (!el('experience').inert) {
        playAction('rise')
        if (pointerBack) nav?.requestLook()
      }
      pointerBack = false
    }
    update()
  }
  function engageWarp() {
    if (!isOpen() || running || target === null || target === current) return
    ui.dismiss()
    ui.notice('')
    nav.reset()
    nav.unlock()
    nav.aimForward()
    inbound = approachFor(current, target, visits[target])
    arrivalAge = Infinity
    nextRoll = reduced ? 0 : arrivalRoll()
    running = true
    elapsed = 0
    cancelled = null
    previousPhase = ''
    extra = transitDelay(current, target)
    engageSound(extra)
    el('routeFrom').textContent = systems[current].name
    el('routeTo').textContent = systems[target].name
    view.focus({ preventScroll: true })
    update()
    sample()
  }
  function cancel() {
    if (!isOpen()) return
    if (!running && target !== null) {
      target = null
      playAction('cancel')
      update()
      return
    }
    if (running && !manual) syncTime()
    if (!running || cancelled !== null || elapsed >= drop + extra) return
    cancelled = elapsed
    releaseSound()
    sample()
    view.focus({ preventScroll: true })
  }
  function finish() {
    const aborted = cancelled !== null
    running = false
    if (!aborted) {
      current = target
      orbit = inbound
      visits[current]++
      arrivalAge = Math.max(0, elapsed - exitHit - extra)
      baseBearing = bearing(baseBearing, current, 0, true)
    }
    target = null
    elapsed = 0
    cancelled = null
    frame = { system: current, bearing: baseBearing }
    endFlightSound()
    dirty = true
    update()
    ui.notice(aborted ? 'Course cancelled · ' + systems[current].name : 'Arrived · ' + systems[current].name)
  }
  function sample() {
    if (!running) return
    if (elapsed >= (cancelled === null ? duration + extra : cancelled + recovery(cancelled))) return finish()
    frame = flightFrame(current, target, elapsed, reduced, cancelled, extra)
    frame.bearing = bearing(baseBearing, target, frame.heading, frame.arrival)
    frame.compass = frame.arrival ? frame.bearing : baseBearing + (frame.heading * 180) / Math.PI
    const readout = 'HDG ' + String(frame.bearing).padStart(3, '0') + '°'
    if (el('heading').textContent !== readout) el('heading').textContent = readout
    if (frame.phase !== previousPhase) {
      previousPhase = frame.phase
      announce(frame.phase)
      updateCancel()
    }
    const p =
      cancelled === null
        ? elapsed / (duration + extra)
        : (cancelled / (duration + extra)) * (1 - (elapsed - cancelled) / recovery(cancelled))
    el('progress').style.transform = 'scaleX(' + Math.max(0, p) + ')'
  }
  function advance(dt) {
    if (!playing()) return
    dt = Math.max(0, dt)
    if (arrivalAge < 7) {
      arrivalAge += dt
      dirty = true
    }
    if (roll.seconds < settleSeconds + 0.5) roll.seconds += dt
    if (!running) return
    elapsed += dt
    if (cancelled === null && !reduced && elapsed >= drop + extra) {
      roll.seconds = elapsed - exitHit - extra
      roll.angle = nextRoll
    }
    sample()
  }
  function syncTime() {
    advance(flightTime() - elapsed)
  }
  function tick(dt) {
    if (!manual) {
      if (running) syncTime()
      else if (roll.seconds < settleSeconds + 0.5 || arrivalAge < 7) advance(dt)
    }
    const refresh = running || dirty
    dirty = false
    return refresh
  }
  function reset() {
    if (running) endFlightSound()
    running = false
    target = null
    aboard = false
    pointerBack = false
    current = 0
    orbit = inbound = null
    arrivalAge = Infinity
    visits.fill(0)
    baseBearing = 84
    roll.seconds = Infinity
    frame = { system: 0 }
    dirty = true
    update()
  }
  function shortcut(e) {
    if (!isOpen()) return false
    const k = e.code
    const focus = panel.contains(e.target)
    const next = k === 'BracketRight' || (focus && k === 'ArrowRight')
    const prev = k === 'BracketLeft' || (focus && k === 'ArrowLeft')
    if (
      !running &&
      (next || prev || k === 'KeyJ') &&
      !tray.classList.contains('off') &&
      el('views').hidden &&
      el('help').hidden
    ) {
      if (e.repeat) return true
      if (k === 'KeyJ') {
        if (target === null) ui.notice('Select a destination first')
        else engageWarp()
      } else {
        let i = target ?? current
        do i = (i + (next ? 1 : -1) + systems.length) % systems.length
        while (i === current)
        select(i)
        if (focus) options[i].focus({ preventScroll: true })
      }
      return true
    }
    if ((running || target !== null) && k === 'KeyX') {
      if (!e.repeat) cancel()
      return true
    }
    if (focus && e.repeat && ['Space', 'Enter', 'NumpadEnter'].includes(k)) return true
    return false
  }
  engage.onclick = engageWarp
  abort.onclick = cancel
  update()
  return {
    bind(n) {
      nav = n
    },
    roll,
    command,
    reset,
    tick,
    shortcut,
    beforePause() {
      if (running && !manual) syncTime()
    },
    get running() {
      return running
    },
    get active() {
      return aboard
    },
    get view() {
      return frame.arrival ? inbound : orbit
    },
    get destination() {
      return cancelled !== null ? null : target ?? (arrivalAge < 7 ? current : null)
    },
    get arrivalAge() {
      return frame.arrival ? elapsed - exitHit - extra : arrivalAge
    },
    get frame() {
      return frame
    },
    ...(manual ? { advance } : {}),
  }
}
