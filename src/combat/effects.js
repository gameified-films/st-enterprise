import * as T from 'three'
import { ease } from '../course.js'
import { impactPoint, deck, charging, chargeTime } from './encounter.js'

// All beams, pressure waves, hot sparks and light sources share one stream.
// Light adds RGB, never alpha, over the transparent offscreen sky.
const green = [0.24, 1, 0.38],
  blue = [0.14, 0.69, 1],
  amber = [1, 0.29, 0.056],
  red = [1, 0.116, 0.042]
const white = [1, 0.85, 0.69],
  teal = [0.11, 1, 0.72]
function rand(i) {
  const v = Math.sin(i * 549.47 + 1.1) * 12892.7
  return v - Math.floor(v)
}
function point(p, dx, dy, dz = 0) {
  return { x: p.x + dx, y: p.y + dy, z: p.z + dz }
}
function lerp(a, b, u) {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }
}
function stream(scene) {
  const capacity = 1600
  const array = () => new T.BufferAttribute(new Float32Array(12 * capacity), 3).setUsage(T.DynamicDrawUsage)
  const positions = array(),
    colors = array(),
    data = array()
  const index = []
  for (let i = 0; i < capacity; i++) {
    const j = i * 4
    index.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', positions)
  geo.setAttribute('glow', colors)
  geo.setAttribute('shape', data)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    vertexShader: `
      attribute vec3 glow,shape;
      varying vec3 power,tc;
      void main(){
        tc=shape;power=glow;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tc,power;
      void main(){
        float a=abs(tc.x), b=abs(tc.y);
        float f=0.;
        vec3 color=power;
        if(tc.z<.5){
          float r=length(tc.xy);
          f=exp(-r*5.4)*.56+1.2*exp(-r*r*68.);
          f+=exp(-abs(r-.166)*37.)*.081;
          color+=max(max(power.r,power.g),power.b)*vec3(.74,.76,.88)*exp(-r*r*425.);
        }else if(tc.z<1.5){
          // Light core inside an ionized sheath.
          f=(.5*exp(-b*3.8)+1.34*exp(-b*b*61.))*(1.-smoothstep(.89,1.,a));
          color+=vec3(.64,.64,.60)*max(power.r,power.g)*exp(-b*b*180.);
        }else if(tc.z<2.5){
          float r=length(tc.xy);
          f=exp(-abs(r-.854)*32.)+.16*exp(-abs(r-.74)*7.);
        }else if(tc.z<3.5){
          f=exp(-b*6.-a*3.4);
        }else{
          f=exp(-b*b*4.)*(1.-a*a);
        }
        gl_FragColor=vec4(color*f,0.);
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  scene.add(mesh)
  let count = 0
  function quad(a, b, dx, dy, color, strength, kind) {
    if (count >= capacity || strength < 0.001) return
    const i = count++ * 4
    positions.setXYZ(i, a.x - dx, a.y - dy, a.z)
    positions.setXYZ(i + 1, b.x - dx, b.y - dy, b.z)
    positions.setXYZ(i + 2, b.x + dx, b.y + dy, b.z)
    positions.setXYZ(i + 3, a.x + dx, a.y + dy, a.z)
    for (let j = 0; j < 4; j++) {
      data.setXYZ(i + j, j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, kind)
      colors.setXYZ(i + j, color[0] * strength, color[1] * strength, color[2] * strength)
    }
  }
  function glow(p, w, color, strength, kind = 0, h = w) {
    quad(point(p, -w, 0), point(p, w, 0), 0, h, color, strength, kind)
  }
  const eye = new T.Vector3()
  function line(a, b, width, color, strength, kind = 1) {
    const scale = (b.z - eye.z) / (a.z - eye.z)
    const dx = b.x - eye.x - (a.x - eye.x) * scale
    const dy = b.y - eye.y - (a.y - eye.y) * scale
    const k = width / Math.max(0.0001, Math.hypot(dx, dy))
    quad(a, b, -dy * k, dx * k, color, strength, kind)
  }
  return {
    glow,
    line,
    begin(camera) {
      count = 0
      eye.copy(camera.position)
    },
    flush() {
      for (const attr of [positions, data, colors]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, Math.max(1, count * 12))
        attr.needsUpdate = true
      }
      geo.setDrawRange(0, count * 6)
    },
  }
}

// A second draw carries the solid pieces of the saucer. Small plates, long
// beams and edge panels tumble on different axes, with a glowing cut face.
function wreckage(scene) {
  // A bent strip of skin with a serrated cut, wrapped sides and a fold
  // down its length. Reuse it at different angles for ribs and fragments.
  const outline = new T.Shape()
  outline.moveTo(-0.5, -0.47)
  for (const [x, z] of [
    [-0.08, -0.43],
    [0.21, -0.5],
    [0.41, -0.32],
    [0.32, -0.23],
    [0.48, -0.11],
    [0.29, 0.05],
    [0.51, 0.19],
    [0.39, 0.24],
    [0.46, 0.4],
    [-0.14, 0.5],
    [-0.39, 0.36],
    [-0.5, 0.31],
  ])
    outline.lineTo(x, z)
  outline.closePath()
  const geo = new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -0.5, 0)
  const verts = geo.attributes.position
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i)
    verts.setY(i, verts.getY(i) * 0.42 + Math.max(0, x + 0.11) * 1.2 - 0.34)
  }
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 tint,n,p;
      void main(){
        tint=instanceColor;
        p=position;
        mat3 m=mat3(instanceMatrix);
        vec3 len=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        n=normalize(m*(normal/len));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tint,n,p;
      void main(){
        float light=.31+.69*max(0.,dot(normalize(n),vec3(-.3,.75,.61)));
        vec3 c=tint*light;
        c*=.78+.22*step(.05,fract(p.x*3.));
        c+=vec3(.59,.096,.018)*smoothstep(.25,.52,p.x)*(.5+.5*cos(p.z*47.));
        c+=vec3(.22,.24,.32)*step(.72,n.y)*smoothstep(.21,.46,p.z);
        c+=vec3(.12,.16,.26)*pow(max(0.,n.z),7.);
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const mesh = new T.InstancedMesh(geo, mat, 280)
  mesh.frustumCulled = false
  // Allocate the per-instance attribute even before the first breach.
  mesh.setColorAt(0, new T.Color())
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const obj = new T.Object3D(),
    color = new T.Color()
  function register(r, g, b) {
    obj.updateMatrix()
    mesh.setMatrixAt(mesh.count, obj.matrix)
    mesh.setColorAt(mesh.count++, color.setRGB(r, g, b))
  }
  return {
    begin() {
      mesh.count = 0
    },
    fracture(scar, age) {
      // On the forward slope the vertical faces of torn ribs remain
      // visible even when the gap between them is foreshortened.
      const seed = scar.x * 3.5 + scar.z
      const angle = Math.atan2(scar.x, -scar.z)
      const radius = Math.hypot(scar.x, scar.z)
      const span = scar.scale
      for (let i = 0; i < 12 && mesh.count < 280; i++) {
        const h = seed + i * 3.72
        const side = i % 2 ? 1 : -1
        const a = angle + side * (0.045 + 0.03 * rand(h)) * span
        const r = radius + span * (rand(h + 1) - 0.5) * 14
        if (r > 69.5) continue
        const x = Math.sin(a) * r,
          z = -Math.cos(a) * r
        const w = (0.51 + 1.36 * rand(h + 2)) * span
        const rise = 0.1 + rand(h + 3) ** 2 * 0.52
        obj.position.set(x, deck(x, z) + rise * 0.26, z)
        obj.rotation.set(
          0.12 + 0.28 * rand(h + 4),
          -a + (side > 0 ? Math.PI : 0) + 0.81 * (rand(h + 7) - 0.5),
          rise,
          'YXZ',
        )
        obj.scale.set(w, 0.15 + 0.32 * rand(h) * span, 0.21 + 1.72 * rand(h + 5))
        const shade = 0.07 + 0.21 * rand(h + 6)
        register(shade * (1 + 0.94 * Math.exp(-age * 0.41)), shade * 1.08, shade * 1.21)
      }
    },
    piece(p, a, seed, size, heat) {
      if (mesh.count >= 280 || size <= 0.001) return
      obj.position.copy(p)
      obj.rotation.set(a * (2.1 + rand(seed) * 6), a * 3.66 + seed, seed + a * (rand(seed + 41) - 0.5) * 11)
      obj.scale.set(size, size * (0.15 + 0.44 * rand(seed + 1)), size * (0.32 + 0.54 * rand(seed + 2)))
      const shade = 0.15 + 0.56 * rand(seed + 3)
      register(shade + 0.56 * heat, shade * 1.11 + 0.12 * heat, shade * 1.34)
    },
    flush() {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    },
  }
}

export function effects(scene, model) {
  const light = stream(scene),
    debris = wreckage(scene)
  const { glow, line } = light
  const p = new T.Vector3()
  function spray(at, age, id, n, radius, color, solid = 0) {
    for (let i = 0; i < n; i++) {
      const h = i + id * 118
      const life = (0.24 + 0.96 * rand(h + 21)) * (i < solid ? 3.8 : 1)
      if (age >= life) continue
      const dir = rand(h) * Math.PI * 2
      const v = radius * (0.26 + 0.92 * rand(h + 1))
      const x = Math.cos(dir) * v,
        y = (solid ? 0.21 + rand(h + 3) * 0.83 : Math.sin(dir)) * v
      const z = (rand(h + 4) - 0.45) * v * 1.3
      const phase = age / life
      const fade = 1 - ease(0.55, 1, phase)
      const dt = age * (1 - 0.23 * phase)
      const pos = point(at, x * dt, y * dt, z * dt)
      if (i < solid) {
        const size = (i === 0 ? 3.07 : 0.25 + rand(h + 1) ** 2 * 1.4) * fade
        debris.piece(pos, age, h, size, Math.exp(-age * 1.8))
        if (i % 4 === 1) glow(pos, size * 3, color, fade * 0.47)
      } else {
        line(
          point(pos, -x * 0.064, -y * 0.064, -z * 0.064),
          pos,
          0.036 + 0.11 * rand(h + 6),
          color,
          fade * 1.67,
          4,
        )
      }
    }
  }
  function burst(at, t, id, scale, panels = false) {
    const peak = Math.exp(-t * 4)
    if (t < 1.75) {
      glow(at, scale * (5 + 12 * t), amber, 3.5 * peak)
      glow(at, scale * (12 + 6 * t), white, 1.94 * Math.exp(-t * 7.5), 3, scale * 1.28)
      glow(at, scale * (0.3 + 11 * t), amber, 0.81 * peak, 2)
      for (let k = 0; k < 13; k++) {
        const i = k + id
        const age = t - 0.26 * rand(i + 2)
        if (age < 0) continue
        const radius = scale * (0.94 + rand(i + 6) * 1.75) * (1 + age * 0.58)
        const off = scale * (0.52 + 0.85 * age)
        const q = point(at, (rand(i + 92) - 0.5) * off * 6, (rand(i) - 0.27) * off * 4, rand(i + 11) * off)
        glow(q, radius, rand(i) < 0.4 ? red : amber, 1.15 * Math.exp(-age * 3.6))
      }
    }
    spray(at, t, id, panels ? 89 : 33, scale * 12, amber, panels ? 24 : 0)
  }
  function projectile(a, b, u, color, size) {
    const q = lerp(a, b, u),
      tail = lerp(a, b, Math.max(0, u - 0.23))
    line(tail, q, size * 0.64, color, 0.91)
    glow(q, 5.7 * size, color, 1.51)
    glow(q, 2.2 * size, white, 0.86)
    glow(q, size * 9, color, 1.37, 3, size * 0.66)
  }
  return function draw(s, cam, flare) {
    light.begin(cam)
    debris.begin()
    const t = s.time
    const energy = s.end ? 0 : 1 - ease(0, 1.2, s.nextVolley - t)
    const { uniforms: u } = model.material
    u.clock.value = t
    u.damage.value = 1 - s.enemyHull / 100
    u.reveal.value = s.visibility * (s.phase === 'retreat' ? 1 - ease(0.1, 1.38, t - s.end) : 1)
    u.pulse.value = energy
    u.fracture.value = s.phase === 'victory' ? t - s.end : 0
    model.visible = u.reveal.value > 0.01 && u.fracture.value < 2.5
    const target = s.target
    model.position.copy(target)
    if (s.phase === 'retreat') model.position.z -= 65 * (t - s.end) ** 2
    model.rotation.set(target.pitch, target.yaw, target.bank, 'YXZ')
    model.updateMatrix()
    if (model.visible && u.fracture.value === 0 && s.phase !== 'retreat') {
      for (const side of [-1, 1]) {
        p.set(side * 22.32, -2, 10.2).applyMatrix4(model.matrix)
        glow(p, 5.4, teal, 0.72 * s.visibility)
        glow(p, 11.2, teal, 0.46 * s.visibility * flare, 3, 0.74)
      }
      p.set(0, -0.61, 12.52).applyMatrix4(model.matrix)
      glow(p, 4.6 + energy * 10, green, (0.68 + energy) * s.visibility)
      glow(p, 13 + energy * 9, green, (0.51 + energy) * s.visibility * flare, 3, 1.4)
      if (charging(s)) {
        // The inward-moving rings converge at release. A broken charge
        // reverses the animation and runs sparks along the wings.
        const eta = s.nextVolley - t
        const power = 1 - eta / chargeTime
        glow(p, 4 + 17 * power, green, 0.28 + 0.44 * power)
        for (let i = 0; i < 2; i++) {
          const r = eta / chargeTime + i * 0.22
          glow(p, 1 + 14 * r, teal, 0.68 * (1 - ease(0.86, 1.18, r)), 2)
        }
      }
      if (s.enemyHull < 46) {
        p.set(4.1, 3.7, 8).applyMatrix4(model.matrix)
        glow(p, 6, amber, (0.72 + 0.23 * Math.sin(t * 18)) * s.visibility)
        spray(p, t % 1, 41, 18, 9, amber)
      }
    }
    for (const bolt of s.incoming) {
      const u = (t - bolt.born) / bolt.duration
      if (u < 0) continue
      const impact = impactPoint(s, bolt)
      const origin = point(bolt.origin, 0, 0, 10)
      projectile(origin, impact, u, green, bolt.heavy ? 2.95 : 1.5)
    }
    for (const shot of s.shots) {
      const u = (t - shot.born) / shot.duration
      projectile(shot.origin, point(target, 0, 0, 10), u, blue, 2.09)
    }
    for (const e of s.events) {
      const age = t - e.born
      const at = e.point
      if (e.kind === 'phaser' && age < 0.25) {
        const life = 1 - ease(0.074, 0.24, age)
        const x = e.side * 10,
          z = -49
        const origin = { x, y: deck(x, z) + 0.24, z }
        const end = point(target, 5 * e.side, 0, 10)
        line(origin, end, 1.22, red, 0.38 * life)
        line(origin, end, 0.41, amber, life * 1.48)
        glow(origin, 4.4, amber, life * 1.57)
        glow(origin, 10, red, life * flare * 0.87, 3, 0.32)
        glow(end, 7, amber, life)
      }
      if (e.kind === 'strike' && age < 0.91) {
        const b = point(at, 0, 0, 12)
        if (e.shielded) {
          const radius = e.torp ? 15 : 8
          glow(b, radius, teal, 1.39 * Math.exp(-7 * age))
          glow(b, radius * (0.21 + age * 2.8), teal, 0.66 * Math.exp(-age * 5.75), 2)
        } else burst(b, age, e.id, e.torp ? 2.05 : 0.83)
      }
      if (e.kind === 'disrupt' && age < 1.45) {
        const core = point(target, 0, 0, 13)
        glow(core, 10 + age * 44, teal, 1.55 * Math.exp(-age * 3.77), 2)
        glow(core, 22, blue, 1.17 * Math.exp(-age * 3.9))
        spray(core, age, e.id, 46, 24, teal)
        for (const sign of [-1, 1]) {
          let start = core
          for (let j = 1; j < 11; j++) {
            const r = j * 0.1,
              amp = 1.08 * Math.sin(Math.PI * r)
            const y = Math.sin(r * 3.87) * 4 + amp * Math.sin(j * 9.4 + t * 15)
            p.set(sign * 22.35 * r, y, 13).applyMatrix4(model.matrix)
            const end = { x: p.x, y: p.y, z: p.z }
            line(start, end, 0.66, blue, 1.74 * Math.exp(-2.8 * age))
            start = end
          }
        }
      }
      if (e.kind === 'miss' && age < 0.44) {
        const sign = Math.sign(e.shot.lock - s.x)
        const end = point(at, sign * 44, 5, 32)
        projectile(at, end, age / 0.44, green, e.shot.heavy ? 2.95 : 1.5)
      }
      if (e.kind === 'shield' && age < 0.89) {
        glow(at, 10, green, 1.4 * Math.exp(-age * 7))
        spray(at, age, e.id, 36, 10, blue)
      }
      if (e.kind === 'breach') burst(at, age, e.id, e.heavy ? 1.58 : 1, true)
      if (e.kind === 'victory') {
        burst(at, age, e.id, 5, true)
        if (age > 0.26) burst(point(at, -16, -1, 9), age - 0.26, e.id + 1, 3.8)
        if (age > 0.46) burst(point(at, 19, 4, 6), age - 0.46, e.id + 2, 3.5)
        glow(at, 145, white, 2.94 * Math.exp(-age * 2.2), 3, 6.2)
        glow(at, 96 * age, amber, Math.exp(-age * 1.9), 2)
      }
      if (e.kind === 'defeat') {
        for (const k of [-1, 0, 1]) {
          const a = age - 0.24 * (k + 1)
          if (a >= 0) burst({ x: k * 14, y: -5, z: -54 }, a, e.id + k, 1.75, true)
        }
      }
    }
    for (const scar of s.scars) {
      const a = t - scar.born
      debris.fracture(scar, a)
      const warm = 0.26 + 0.12 * Math.sin(6.55 * a) + 0.07 * Math.sin(18.1 * a)
      glow(point(scar, 0, 0.45, 0), scar.scale * 5, amber, warm * (0.52 + Math.exp(-a * 0.48)))
      for (let i = 0; i < 7; i++) {
        const age = (a * (0.36 + 0.18 * rand(scar.x + i)) + rand(i + 12 + scar.z)) % 1
        const at = point(scar, (rand(i + 4) - 0.5) * (6 + age * 3), 0.29 + age * 3.1, age * 3)
        glow(at, 0.13 + rand(i + 34) * 0.63, amber, 0.94 * (1 - age))
      }
    }
    light.flush()
    debris.flush()
  }
}
