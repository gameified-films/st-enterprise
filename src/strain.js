import * as T from 'three'

// The camera stretches actual geometry. Add a brief trailing edge to lights
// in the completed image, including consoles, the ceiling and the aft wall.
// This pass never sees the HTML controls and sleeps outside the jump.
export function createStrain(renderer) {
  const target = new T.WebGLRenderTarget(1, 1)
  const screen = new T.Scene()
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const size = new T.Vector2()
  const uniforms = {
    frame: { value: target.texture },
    focus: { value: new T.Vector2() },
    power: { value: 0 },
    axis: { value: new T.Vector3() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 tc;
      void main() {
        tc=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D frame;
      uniform vec3 axis;
      uniform vec2 focus;
      uniform float power;
      varying vec2 tc;
      void main(){
        vec2 p=tc-.5-focus;
        float r=min(dot(p,p),.5);
        float facing=axis.z*axis.z;
        // With the helm abeam the highlights
        // draw along the length of the ship instead of radiating in a circle.
        vec2 flow=p*facing+dot(p,axis.xy)*axis.xy;
        vec2 uv=tc-flow*(.34*r*power);
        float amount=power*power*smoothstep(.003,.31,r);
        vec2 span=(.04+.144*amount)*power*flow;
        vec3 body=texture2D(frame,uv).rgb;
        vec3 tail=vec3(0.);
        for(int i=1;i<=12;i++) {
          float a=float(i)/12.;
          vec3 c=texture2D(frame,uv-a*span).rgb;
          tail+=c*(1.-.65*a);
        }
        tail/=7.775;
        vec3 light=mix(body,tail,.29*amount)+tail*vec3(.14,.23,.32)*amount;
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`,
  })
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  return (amount, fore, focus, draw) => {
    if (amount < 0.004) return draw()
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    uniforms.power.value = amount
    uniforms.axis.value.copy(fore)
    uniforms.focus.value.copy(focus)
    const output = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    try {
      draw()
    } finally {
      renderer.setRenderTarget(output)
    }
    renderer.render(screen, ortho)
  }
}
