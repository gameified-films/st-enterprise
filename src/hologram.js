import * as T from 'three'
import { systems, ease, exitHit } from './course.js'

const tau = Math.PI * 2
const ice = '#9ceaff'

// Draw a small astronomical chart at the resolution of a close look at the
// window. Its silhouette identifies the destination even from the aft deck.
function chart(c, target) {
  const accent = systems[target].color
  function arc(x, y, r, ry, color, width = 3, a = 0, b = tau) {
    c.beginPath()
    c.ellipse(x, y, r, ry, 0, a, b)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function sun(x, y, r, color) {
    const glow = c.createRadialGradient(x, y, 0, x, y, r * 1.85)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(0.43, color)
    glow.addColorStop(0.58, color + '77')
    glow.addColorStop(1, color + '00')
    c.fillStyle = glow
    c.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r)
    arc(x, y, r, r, '#fff', 4)
  }
  c.save()
  c.translate(163, 150)
  arc(0, 0, 118, 118, ice + '88', 2)
  for (let i = 0; i < 64; i++) {
    const a = (tau * i) / 64
    arc(0, 0, 125, 125, ice, i % 8 ? 4 : 11, a, a + 0.021)
  }
  c.rotate(-0.35)
  arc(0, 0, 109, 109, ice, 5, 0.1, 1.9)
  arc(0, 0, 109, 109, accent, 5, 3.25, 5.06)
  if (systems[target].hostile) {
    // The hot planet, two satellites and a hazard marker span one tag.
    c.rotate(0.35)
    const gradient = c.createLinearGradient(0, -66, 0, 67)
    gradient.addColorStop(0, '#ffe39e')
    gradient.addColorStop(0.32, accent)
    gradient.addColorStop(1, '#602035aa')
    arc(-14, 4, 65, 65, accent, 5)
    c.fillStyle = gradient
    c.fill()
    for (let i = 0; i < 4; i++) {
      arc(-14, 4, 65, 10 + i * 13, '#ffc7a49c', 3)
    }
    sun(72, -39, 14, ice)
    sun(87, -7, 6, accent)
    c.beginPath()
    c.moveTo(-14, -45)
    c.lineTo(33, 39)
    c.lineTo(-61, 39)
    c.closePath()
    c.fillStyle = '#371321'
    c.fill()
    c.lineWidth = 5
    c.strokeStyle = '#fff3bd'
    c.stroke()
    c.fillStyle = '#fff6cd'
    c.fillRect(-18, -19, 8, 31)
    c.fillRect(-18, 19, 8, 8)
  } else if (target === 3) {
    arc(0, 0, 106, 43, ice, 3)
    arc(0, 0, 91, 32, ice + '88', 2)
    sun(-43, 0, 41, accent)
    sun(56, 0, 24, '#a3ebff')
  } else if (target === 4) {
    arc(0, 0, 57, 57, accent, 13)
    arc(0, 0, 52, 52, 'white', 3)
    arc(0, 0, 100, 20, accent, 7, 0, Math.PI)
    arc(0, 0, 92, 12, 'white', 3, 0, Math.PI)
  } else if (target === 5) {
    for (let arm = 0; arm < 5; arm++) {
      c.rotate(tau / 5)
      for (let i = 0; i < 39; i++) {
        const r = 18 + 2 * i,
          a = i * 0.064
        arc(r * Math.cos(a), r * Math.sin(a), 3, 3, accent, 8 - i * 0.16)
      }
    }
    sun(0, 0, 21, '#dfcfff')
  } else if (target === 6) {
    for (const side of [-1, 1]) {
      arc(0, 0, 87, 29, ice)
      arc(0, side * 30, 53, 17, accent, 4)
      arc(0, side * 58, 33, 11, accent, 4)
    }
    c.fillStyle = ice
    c.fillRect(-4, -104, 8, 208)
    sun(0, 0, 23, accent)
  } else {
    const r = target === 1 ? 60 : 80
    const light = c.createRadialGradient(-0.4 * r, -0.6 * r, 0, 0, 0, r)
    light.addColorStop(0, accent + 'd9')
    light.addColorStop(0.8, '#1762a066')
    light.addColorStop(1, accent + '99')
    arc(0, 0, r, r, ice, 4)
    c.fillStyle = light
    c.fill()
    for (const f of [0.32, 0.66]) {
      arc(0, 0, r * f, r, ice + 'b3', 2)
      arc(0, 0, r, r * f, ice + 'b3', 2)
    }
    if (target === 1) {
      arc(0, 0, 103, 23, accent, 10, 0, Math.PI)
      arc(0, 0, 94, 16, 'white', 3, 0, Math.PI)
    } else {
      arc(0, 0, 99, 32, ice, 4, 0, Math.PI)
      sun(91, -20, 9, accent)
    }
  }
  c.restore()
}

function paint(c, target, phase) {
  c.clearRect(0, 0, 1152, 300)
  const light = c.createLinearGradient(0, 0, 1152, 0)
  for (const [x, a] of [
    [0, 0],
    [0.13, 0.72],
    [0.78, 0.74],
    [1, 0],
  ])
    light.addColorStop(x, 'rgba(1,17,42,' + a + ')')
  c.fillStyle = light
  c.beginPath()
  c.moveTo(0, 150)
  c.lineTo(116, 31)
  c.lineTo(920, 31)
  c.lineTo(1152, 104)
  c.lineTo(1152, 210)
  c.lineTo(981, 263)
  c.lineTo(116, 263)
  c.fill()
  chart(c, target)
  const system = systems[target]
  c.shadowColor = '#249bff'
  c.shadowBlur = 10
  c.font = 'bold 38px monospace'
  c.fillStyle = ice
  c.fillText(phase.toUpperCase(), 323, 91)
  c.font = 'bold 73px sans-serif'
  c.letterSpacing = '6px'
  c.fillStyle = '#efffff'
  c.fillText(system.name.toUpperCase(), 318, 177, 442)
  c.letterSpacing = '1px'
  c.fillStyle = system.color
  c.font = 'bold 34px monospace'
  c.fillText(system.body.toUpperCase(), 788, 172, 254)
  c.fillStyle = ice
  c.font = 'bold 26px monospace'
  c.fillText(system.id, 789, 91)
  c.shadowBlur = 0
  c.strokeStyle = '#86eaffb3'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(247, 53)
  c.lineTo(294, 53)
  c.lineTo(317, 32)
  c.lineTo(728, 32)
  c.lineTo(768, 59)
  c.lineTo(980, 59)
  c.lineTo(1057, 113)
  c.stroke()
  for (let x = 327; x < 1027; x += 20) c.fillRect(x, 217, 3, x % 100 === 27 ? 17 : 7)
}

// The projection is part of the curved glass, including during the cached
// flight pass. Only a change of destination or flight phase uploads a texture.
export function courseProjection(glass, geometry) {
  const canvas = document.createElement('canvas')
  canvas.width = 1152
  canvas.height = 300
  const c = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const motion = new T.Vector4()
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { chart: { value: map }, motion: { value: motion } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D chart;
      uniform vec4 motion;
      void main(){
        vec2 p=vec2(vUv.x,1.-vUv.y)*vec2(1152.,300.);
        vec4 s=texture2D(chart,vUv);
        vec2 d=p-vec2(163.,150.);
        float sweep=fract(atan(d.y,d.x)*.159155-motion.x*.21);
        float radar=pow(sweep,6.)*(1.-smoothstep(96.,111.,length(d)))*motion.w;
        float progress=clamp(motion.y,0.,1.);
        vec2 offset=p-vec2(326.+progress*700.,208.);
        float needle=1.-smoothstep(8.,14.,abs(offset.x)+abs(offset.y));
        float path=smoothstep(321.,326.,p.x)*(1.-smoothstep(1026.,1032.,p.x));
        float line=path*(1.-smoothstep(2.,5.,abs(offset.y)))*mix(.22,.92,step(offset.x,0.));
        float glow=exp(-.026*length(offset));
        float signal=max(needle,line)+.51*glow+.34*radar;
        s.rgb+=vec3(.14,.86,1.)*signal;
        s.a=max(s.a,signal);
        s.a*=motion.z;
        gl_FragColor=s;
        #include <colorspace_fragment>
      }`,
  })
  material.userData.animatedPanel = true
  const node = new T.Mesh(geometry, material)
  node.position.y = 0.766
  node.renderOrder = 4
  node.name = 'Course hologram'
  node.visible = false
  glass.add(node)
  let last = null,
    label = ''
  return (warp, t, reduced) => {
    const target = warp.destination
    node.visible = target !== null
    if (!node.visible) return
    const frame = warp.frame
    const age = warp.arrivalAge
    const arriving = Number.isFinite(age) && age >= 0 && target === frame.system
    const phase = arriving ? 'Arrived' : frame.phase || 'Course plotted'
    if (target !== last || phase !== label) {
      paint(c, target, phase)
      map.needsUpdate = true
      last = target
      label = phase
    }
    const progress = arriving ? 1 : (frame.t || 0) / (exitHit + (frame.extra || 0))
    motion.set(reduced ? 0 : t, progress, arriving ? 1 - ease(5.7, 7, age) : 1, reduced ? 0 : 1)
  }
}
