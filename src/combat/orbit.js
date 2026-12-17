import * as T from 'three'
import { flagship } from '../../cinematic/enterprise.js'
import { shellMap, skinMap } from '../../cinematic/paint.js'
import { celestial } from '../celestial.js'
import { voyage } from '../voyage.js'
import { maxScars } from './encounter.js'
import { plating } from './plating.js'

// Both ships, all projectiles and the debris field occupy the same space
// used by the glass. The orbit camera renders directly to the canvas in
// the skirmish shaders' display space. No second bridge or sky render.
export function* orbitView(renderer, scene, uniforms) {
  // Paint and upload the three maps in separate idle periods on approach.
  const top = shellMap(true, 1536)
  renderer.initTexture(top)
  yield
  const body = skinMap('drive', 0.25)
  renderer.initTexture(body)
  yield
  const drive = skinMap('engine', 1 / 3)
  renderer.initTexture(drive)
  yield
  const { ship } = flagship({ top, body, drive })
  ship.scale.setScalar(70 / 27.1)
  ship.position.y = -10.9
  const camera = new T.PerspectiveCamera(44, 1, 1.5, 4200)
  const cache = new Map()
  const grain = `
    uniform sampler2D uGrain;
    vec4 fog(vec2 p){return texture(uGrain,(p+.5)/256.);}
  `
  ship.traverse((o) => {
    if (!o.isMesh) return
    const mat = o.material
    if (!cache.has(mat)) {
      const m = new T.ShaderMaterial({
        uniforms: {
          ...uniforms,
          paint: { value: mat.map },
          pigment: { value: mat.color },
          metal: { value: mat.userData.metal },
          emission: { value: mat.userData.emit },
          mapped: { value: mat.userData.drydock ? 2 : mat.map ? 1 : 0 },
        },
        vertexShader: `
          varying vec3 P,N;
          varying vec2 st;
          void main(){
            st=uv;
            P=(modelMatrix*vec4(position,1.)).xyz;
            N=normalize(mat3(modelMatrix)*normal);
            gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
          }`,
        fragmentShader: `
          varying vec3 P,N;
          varying vec2 st;
          uniform sampler2D paint,bow;
          uniform vec3 pigment;
          uniform float metal,emission,mapped,battleTime;
          uniform int wounds;
          #define MAX_SCARS ${maxScars}
          uniform vec4 scars[MAX_SCARS];
          ${grain}
          ${plating}
          void main(){
            vec3 n=normalize(N),v=normalize(cameraPosition-P);
            vec3 key=normalize(vec3(-.58,.72,-.42));
            vec3 rim=normalize(vec3(.62,.42,.19));
            vec3 albedo=pigment;
            if(mapped>.5)albedo*=texture2D(paint,st).rgb;
            if(mapped>1.5){
              float angle=atan(abs(P.x),-P.z);
              float radial=length(P.xz);
              vec2 hullUV=vec2(min(angle,3.14159265-angle)*.63661977,log(max(radial,6.)/6.)*.4024296);
              float dry=texture2D(bow,hullUV).r-.502;
              float seam=abs(fract(radial*.48+.5)-.5);
              float aa=max(.004,fwidth(radial)*.35);
              float band=1.-smoothstep(.018-aa,.018+aa,seam);
              float lane=1.-smoothstep(.033,.046,angle);
              float paintLine=1.-smoothstep(.002,.007,abs(angle-.18));
              float mask=smoothstep(.19,.55,albedo.r);
              albedo*=1.+mask*(1.5*dry-.19*band-.62*lane);
              albedo=mix(albedo,vec3(.5,.066,.036),mask*paintLine*.89);
            }
            vec3 col=sqrt(max(vec3(.0),albedo))*(vec3(.051,.084,.141)+max(0.,dot(n,key))*vec3(.39,.46,.57)
                        +max(0.,dot(n,rim))*vec3(.2,.16,.16));
            float limb=pow(max(0.,dot(n,normalize(vec3(-.14,.92,-.32)))),6.);
            col*=.69+.31*limb;
            col+=vec3(.42,.58,.74)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.57,.38,-.73)))),28.);
            col+=vec3(.051,.091,.153)*exp(-abs(abs(P.x)-33.)*.13-abs(P.z-82.)*.051);
            float f=pow(1.-clamp(dot(n,v),0.,1.),3.);
            vec3 ref=reflect(-v,n);
            col+=vec3(.44,.67,.98)*(.29*f+pow(max(0.,dot(ref,key)),34.)*.71);
            col+=vec3(.98,.48,.29)*pow(max(0.,dot(ref,rim)),24.)*metal*.73;
            col+=vec3(.191,.065,.039)*max(0.,-n.y)*(.56+.51*f);
            if(emission>0.)col=mix(col,pigment*(.97+.49*emission),min(1.,emission));
            if(P.y>-10.2 && P.z<0.){
              float hull=1.;
              breakPlating(P.xz,col,hull);
              if(hull<.5)discard;
            }
            col+=passingLight(P)*(.54+albedo*.79);
            gl_FragColor=vec4(col,1.);
          }`,
      })
      cache.set(mat, m)
    }
    o.material = cache.get(mat)
  })
  scene.add(ship)
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      vertexShader: `
      varying vec3 dir;
      void main(){
        vec3 d=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
        dir=d*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      varying vec3 dir;
      uniform float t,flares;
      uniform sampler2D night,clouds;
      const float PI=3.14159265;
      mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      ${grain}
      ${celestial}
      ${voyage}
      void main(){
        vec3 n=normalize(dir);
        vec2 angle=vec2(atan(n.x,-n.z),asin(n.y));
        vec3 c=kharon(angle);
        gl_FragColor=vec4(c*.82,1.);
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 20
  scene.add(sky)
  ship.visible = sky.visible = false
  if (renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(scene, camera)
  return function frame(s, aspect, mode, reduced) {
    sky.visible = ship.visible = !!mode
    if (!mode) return
    const wide = mode === 2
    const t = reduced ? 0 : s.time
    const track = s.target
    const portrait = Math.max(0, 1.23 / aspect - 1)
    const lens = wide ? 41 : 44
    camera.fov = lens
    camera.aspect = aspect
    const a = Math.sin(t * 0.194)
    if (wide) {
      // Swing towards the stern in portrait, so the two silhouettes
      // stack vertically and leave the safe areas for telemetry and orders.
      const vertical = T.MathUtils.smoothstep(1 / aspect, 0.93, 1.99)
      const h = Math.min(3, Math.max(1, 1.69 / aspect) * (1 - 0.55 * vertical))
      camera.position.set(
        (370 + a * 33 - 287 * vertical) * h,
        (108 + 11 * Math.sin(t * 0.36) + 192 * vertical) * h,
        (193 - a * 32 + 173 * vertical) * h + 34,
      )
      camera.lookAt(track.x * 0.25, -5, 23 + 36 * vertical)
      camera.fov += vertical * 11
    } else {
      camera.position.set(-43 - 7 * a, 19 + 3 * Math.cos(0.38 * t), 13 + 9 * a)
      camera.lookAt(track.x * 0.64, 0.12, -100)
      camera.fov += Math.min(32, portrait * 22)
    }
    if (!reduced) camera.rotateZ((wide ? 0.048 : -0.041) + 0.036 * a - 0.71 * s.roll)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return camera
  }
}
