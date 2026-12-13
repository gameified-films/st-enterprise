import { depart } from './return.js'
import * as T from 'three'
import { flagship } from './enterprise.js'
import { texture } from '../src/parts.js'
import { celestial } from '../src/celestial.js'

const vert = `
varying vec3 P,N;
varying vec2 tc;
void main(){
  tc=uv;
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=normalize(normalMatrix*normal)*mat3(viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
// Reflective enamel, pearl plate variation, warm grazing sunlight and blue
// scatter from Earth's disk. The object is rigid so the shadow is reusable.
const frag = `
varying vec3 P,N;
varying vec2 tc;
uniform vec3 tint,key;
uniform sampler2D paint,shadow;
#ifdef TOPSKIN
uniform sampler2D finishMap;

float stripe(float d,float w){
  float aa=max(.000001, fwidth(d)*.52);
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
#endif
uniform mat4 lightVP;
uniform float metal,emit,seconds;
float sq(float a){return a*a;}
float visibility(vec3 n){
  vec3 p=(lightVP*vec4(P+n*.064,1.)).xyz*.5+.5;
  float v=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float depth=texture2D(shadow,p.xy+vec2(float(i),float(j))/2304.).r;
    v+=smoothstep(-.00051,.00014,depth-p.z+.00039);
  }
  return v/9.;
}
void main(){
  vec3 n=normalize(N), eye=normalize(cameraPosition-P);
  float nv=max(0.,dot(n,eye));
  float fr=pow(1.-nv,3.);
#ifdef TOPSKIN
  fr*=.16;
#endif
  vec3 R=reflect(-eye,n);
  vec3 a=tint;
  float plate=0.;
  {
  #ifdef PAINT
    vec3 col=texture2D(paint,tc).rgb;

    #ifdef TOPSKIN
    // Reproject the bridge materials in the ship's reference frame.
    float r=length(P.xz);
    float radial=r*(70./27.1);
    float alpha=atan(abs(P.x),-P.z);
    float sect=alpha*22.91831,layer=radial*.48;
    float angle=min(alpha,3.14159265-alpha);
    vec2 hullUV=vec2(angle*.63661977,log(max(radial,6.)/6.)*.4024296);
    float surf=texture2D(finishMap,hullUV).r-.502;
    float mark=stripe(alpha-.18,.004);
    float lane=stripe(alpha,.046);
    float spine=stripe(alpha,.031);
    float registry=max((1.-smoothstep(1.51,2.15,abs(r-16.76)))*(1.-smoothstep(.72,.81,alpha)), (1.-smoothstep(.4,.72,abs(-P.z-10.9)))*(1.-smoothstep(6.1,6.48,abs(P.x))));
    float base=clamp((col.r-.16)*2.,0.,1.)*(1.-smoothstep(26.39,27.02,r));
    float neutral=smoothstep(.6,.737,col.r)*(1.-smoothstep(.936,.995,col.r));
    float lettering=1.-smoothstep(.048,.176,abs(col.r-col.g));
    float protect=base*lettering;
    vec3 coating=mix(col,vec3(.833,.848,.876),neutral*protect*.84);
    float rings=stripe(fract(layer+.5)-.5,.009);
    float frames=stripe(fract(sect*.25+.5)-.5,.003);
    float joints=stripe(fract(sect+.5)-.5,.008);
    float seam=stripe(fract(layer*.2+.5)-.5,.005);
    float panel=fract(sin(dot(floor(vec2(sect,layer)),vec2(34.15,83.6)))*452.49);
    coating*=1.+.066*(panel-.5)-(.114*rings+.11*joints+.24*frames+.155*seam);
    vec3 clean=coating;
    coating=mix(coating,vec3(.27,.324,.385),lane*.89);
    coating+=vec3(.175,.188,.204)*spine;
    coating+=stripe(alpha-.039,.0017)*vec3(.25,.33,.39);
    coating=mix(coating,vec3(.55,.147,.104),mark*.94);
    float bay=stripe(radial-52.2,.94)*stripe(fract(sect*.125)-.5,.24);
    float inset=stripe(radial-25.,1.42)*stripe(fract(sect*.0625)-.5,.25);
    bay*=1.-stripe(alpha-.18,.007);
    float cutout = max(inset,bay);
    coating*=1.-cutout*.71;
    coating+=bay*stripe(fract(sect*2.+.5)-.5,.28)*stripe(radial-52.2,.36)*vec3(.32,.39,.45);
    coating+=inset*stripe(fract(sect*1.5)-.5,.34)*stripe(radial-25.6,.24)*vec3(.47,.61,.72);
    coating+=vec3(.32,.57,.76)*stripe(alpha-.031,.002)*stripe(fract(layer*.25)-.5,.09);
    float mask=(1.-.90*cutout)*(1.-.85*mark)*(1.-.61*lane)*(1.-smoothstep(57.,70.,radial));
    float pearl=exp(-4.3*abs(eye.x+.086+atan(P.x,-P.z)*.24));
    coating+=surf*mask*(coating*1.22+vec3(.15,.19,.25)*pearl*.73)*1.12;
    {
      float ticks=stripe(fract(sect)-.225,.066)*stripe(fract(sect*28.)-.5,.26);
      float brass=ticks*stripe(fract(layer)-.74,.026)*stripe(fract(sect*.25)-.3125,.1);
      brass+=stripe(alpha-.173,.0011)*stripe(fract(layer*.333)-.5,.41);
      coating=mix(coating,vec3(.78,.54,.23),brass*.9*mask);
    }
    coating=mix(coating,mix(clean,col,.44),registry*.93);
    col=mix(col,coating,protect);
    #endif
    a*=col*col;
    #ifdef TOPSKIN
    a*=clamp(.945+.55*(col.r-.849),.68,1.22);
    #else
    a*=clamp(.98+1.11*(col.r-.849),.45,1.31);
    #endif
    plate=(col.r-.849);
  #endif
  #if MODE == 2
    vec2 uv=(P.xy-vec2(sign(P.x)*12.773,4.345))/3.27;
    if(P.z>75.)uv*=2.2;
    float r=length(uv);
    float theta=atan(uv.y,uv.x);
    float grid=(.5+.5*sin(157.*theta+8.*r))*(.5+.5*cos(r*286.));
    float plasmaMix=pow(.5+.5*sin(28.*theta-r*2.6+seconds*2.41),7.);
    float veins=pow(.5+.5*cos(37.*theta-r*4.8+seconds*3.85),5.);
    float spin=.45+.26*sin(12.*theta-r*4.+seconds*2.47)+.14*cos(50.*r+seconds*4.6+theta*5.);
    vec3 col=vec3(.014,.15,.54)*(.28+spin)+vec3(.12,.48,1.3)*veins*(1.-r*.79);
    col+=vec3(.25,.92,1.8)*exp(-r*r*5.65)+vec3(.53,1.03,1.5)*exp(-sq(r-.864)*2180.);
    col*=.31+.362*grid+plasmaMix*.45;
    col+=vec3(.76,.91,1.)*exp(-r*4.8)*2.41;
    col+=vec3(.062,.294,.77)*exp(-abs(r-.658)*91.);
    col+=vec3(.007,.17,.47)*exp(-abs(r-.444)*136.);
    col+=vec3(.43,.58,.71)*pow(max(0.,dot(R,normalize(vec3(-.57,.76,-.41)))),19.);
#ifdef DEPARTURE
    col*=vec3(.81,1.24,1.66);
#endif
    gl_FragColor=vec4(col,1.);
    return;
  #elif MODE == 3
    vec2 uv=vec2(P.x,P.y+12.09)/3.38;
    float r=length(uv),angle=atan(uv.y,uv.x);
    vec3 col=mix(vec3(2.,1.17,.29),vec3(.021,.13,.31),smoothstep(.02,.56,r));
    col+=vec3(.03,.53,.98)*exp(-sq(r-.63)*26.)*(.64+.23*sin(angle*44.));
    col*=.41+.58*pow(.5+.5*cos(44.*angle),2.);
    col+=vec3(.33,.8,1.21)*exp(-abs(r-.95)*73.);
    col+=vec3(.47,.67,.91)*exp(-abs(r-.33)*49.);
    col+=vec3(.9,.73,.34)*exp(-abs(r-.133)*60.);
    col+=vec3(.21,.489,.751)*exp(-abs(r-.467)*78.);
    gl_FragColor=vec4(col,1.);
    return;
  #endif
  }
  // A small slope at joints catches the grazing highlight. Derivatives
  // keep the bevel at pixel scale as the camera recedes.
  #ifdef PAINT
    vec3 px=dFdx(P),py=dFdy(P);
    float dx=dFdx(plate),dy=dFdy(plate);
    float ramp=1.-smoothstep(.12,.5,abs(plate));
    n=normalize(n-ramp*.448*(dx*normalize(px)+dy*normalize(py)));
    R=reflect(-eye,n);
  #endif
  float sun=dot(n,key);
  float vis=sun>-.1?visibility(n):0.;
  vec3 fill=normalize(vec3(-.66,.37,-.57));
  vec3 planet=normalize(vec3(-.36,-.83,-.42));
  float bounce=.5+.5*dot(n,planet);
  float shadowing=1.-.44*exp(-abs(P.y+3.)*.19)*(1.-smoothstep(13.,31.,length(P.xz)))*(1.-abs(n.y));
  vec3 indirect=vec3(.015,.019,.028)+vec3(.092,.158,.251)*bounce*bounce;
  indirect+=vec3(.142,.169,.201)*max(0.,dot(n,fill));
  vec3 sunlit=vec3(1.16,1.01,.845)*max(sun,0.)*vis;
  vec3 col=(indirect*shadowing+sunlit)*a*(1.-metal*.36);
#ifdef DEPARTURE
  col*=mix(vec3(.51,.66,.87),vec3(.67,.78,.945),smoothstep(35.,39.,seconds));
#else
  if(seconds>=30.)col*=vec3(.48,.62,.845);
#endif
  float gloss=clamp(142.+plate*663.,21.,410.);
  vec3 spec=vec3(2.98,2.39,1.87)*pow(max(0.,dot(key,R)),gloss)*vis;
  spec+=vec3(.52,.81,1.19)*pow(max(0.,dot(planet,R)),19.);
  spec+=vec3(1.,.96,.97)*pow(max(0.,dot(fill,R)),53.);
  #ifdef TOPSKIN
  spec*=.58;
  #endif
  col+=spec*(.14+metal*.52+fr*.74)*(.86+plate*2.05);
  col+=fr*vec3(.15,.24,.34)*(.25+metal);
  col+=fr*vis*vec3(.76,.6,.49)*max(.0,sun+.31);
  #if MODE == 1
    // Cones of light from the hull-mounted registration floods.
    float r=length(P.xz);
    float hot=exp(-sq((r-15.71)*.27));
    float spread=max(1.,(-P.z-6.)*.318);
    float decals=exp(-sq((abs(P.x)-7.15)/spread))+exp(-sq(P.x/spread));
    col+=a*vec3(.44,.55,.7)*hot*decals*max(n.y,0.)*smoothstep(6.,13.,-P.z);
    col+=a*vec3(.05,.32,.69)*exp(-abs(P.z-9.05)*.53)*max(-n.y,0.);
  #endif
  // Soft umbra on the neck, plus local grazing light across the
  // rising line of windows and under the raised upper deck.
  if(P.z>31. && P.y>-.2){
    float turbine=abs(P.x)-12.773;
    float shadow=1.-.49*exp(-abs(P.z-32.7)*.66)*max(.0,-turbine*.28);
    col*=shadow;

    float litBand=exp(-abs(P.y-5.98)*1.97);
    col+=vec3(.02,.08,.143)*a*litBand*exp(-abs(P.z-44.)*.11);
  }
  float neck=1.-.41*exp(-abs(P.y+6.)*.23)*(1.-smoothstep(2.,6.,abs(P.x)))*smoothstep(11.,16.,P.z);
  col*=neck;
  float rad=length(P.xz);
  float phi=atan(P.x,-P.z);
  float angles=abs(fract(phi*1.591549+.50)-.50)*6.283185;
  if(P.y<-.75 && P.y>-4.2 && rad<26.6){
    float sweep=exp(-sq((rad-20.65)*.307))*exp(-sq(angles*5.9));
    col+=vec3(.165,.213,.263)*sweep*a;
  }
  if(P.y>1.2 && P.y<4.1 && P.z<0.){
    float f=exp(-sq((rad-11.49)*.376));
    float angle=abs(phi);
    float width=.014+.033*max(0.,rad-8.95);
    float pool=exp(-sq((angle-.138)/width))+exp(-sq((angle-.46)/width))+exp(-sq((angle-.782)/width));
    col+=a*f*pool*vec3(1.38,1.251,1.178);
  }
  col+=a*emit;
#ifdef DEPARTURE
  // Rim from the white star above the port nacelle.
  col+=fr*vec3(.18,.34,.61)*max(0.,dot(vec3(.24,.24,1.),n)+.24);
  if (P.y > .85 && P.y < 4.1) {
    col *= mix(1.,.661,smoothstep(38.5,40.9,seconds));
  }
#endif
  gl_FragColor=vec4(col,1.);
}`

const flat = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`
const space = `
varying vec2 v;
uniform sampler2D stars,weather,surface,cities;
uniform mat3 spin;
uniform vec2 extent;
uniform float sec;
uniform vec3 sun;
${celestial}
const float pi=3.14159265;
vec2 mapUv(vec3 n){
  n.yz=mat2(.95824,.28595,-.28595,.95824)*n.yz;
  n.xy=mat2(.89,.456,-.456,.89)*n.xy;
  return vec2(.397+atan(n.x,n.z)/6.283185,.5+asin(clamp(n.y,-1.,1.))/pi);
}
vec3 orbit(vec3 dir, vec3 C, float h, float limit, float daylight){
  float ct=dot(dir,C);
  float depth=ct-sqrt(max(0.,(h+2.*limit)*h));
  vec3 n=normalize(dir*depth-C);
#ifdef DEPARTURE
  vec3 key=normalize(vec3(-.45,.51,-.837));
#else
  vec3 key=normalize(vec3(.34,.178,.923));
#endif
  vec2 uv=mapUv(n);
  vec3 albedo=texture2D(surface,uv).rgb;
  vec3 city=texture2D(cities,uv).rgb;
  float sea=smoothstep(.06,.22,albedo.b-albedo.r);
  // Two heights of clouds. Near the limb the clouds separate from
  // their shadows and the higher wisps cross in front of the low layer.
  vec2 wind=mapUv(normalize(dir*(ct-sqrt(max(.00001,(h+2.*limit)*h+.00134)))-C));
  wind+=vec2(.009,.011);
  float stratus=texture2D(weather,wind).r;
  float whitecaps=texture2D(weather,wind*vec2(4.67,3.99)+vec2(.21,.18)).r;
  float small=texture2D(weather,wind*vec2(14.7,9.6)-vec2(.156,.31)).r;
  float shadow=texture2D(weather,wind+vec2(-.00049,.00101)).r;
  float relief=texture2D(weather,wind+vec2(.00023,-.00032)).r;
  vec2 high=mapUv(normalize(dir*(ct-sqrt(max(.00001,(h+2.*limit)*h+.00342)))-C));
  float cirrus=texture2D(weather,high*vec2(2.737,2.45)+vec2(.072,.13)).r;
  float cloud=clamp(stratus*(1.06+whitecaps*.56+small*.51)+.12*small+.13*whitecaps,0.,1.);
  float scatter=pow(1.-max(0.,dot(-dir,n)),3.15);
  float light=smoothstep(-.079,.173,dot(n,key));
  float glint=pow(clamp(dot(reflect(dir,n),sun),.001,1.),140.);
  vec3 land=mix(albedo*albedo*vec3(.82,.93,.98),vec3(.003,.046,.142),sea);
  land+=sea*glint*vec3(.97,.758,.52);
  land*=max(.26,1.-shadow*.79);
  vec3 vapor=vec3(.82,.899,.99)*(.84+.39*small+.21*whitecaps);
  vapor+=vec3(.59,.584,.54)*(relief-shadow);
  vec3 result=mix(land,vapor,smoothstep(.04,.97,cloud));
  result=mix(result,vec3(.623,.784,.96),.244*cirrus);
  result*=vec3(.56,.699,.985)*(.067+1.14*light)*daylight;
  result+=max(city-vec3(.062,.069,.115),vec3(0.))*vec3(1.79,1.11,.452)*(1.-light)*(1.-cloud*.84);
  result+=vec3(.029,.093,.192)*scatter*light;
  result=mix(result,vec3(.06,.281,.761)*daylight,scatter*.53);
  return result;
}
void main(){
#ifdef DEPARTURE
  vec3 dir=spin*normalize(vec3((v*2.-1.)*extent,-1.));
#else
  vec3 dir=spin*normalize(vec3((v*2.-1.-(sec>=30.?vec2(.352,0.):vec2(0.)))*extent,-1.));
#endif
  vec2 ang=vec2(atan(dir.z,dir.x),asin(dir.y));
  vec2 st=ang*vec2(.583,1.18)+vec2(.165,.221);
#ifdef DEPARTURE
  // Feather the non-periodic dust texture into the fixed stellar field.
  vec2 edge=abs(fract(st)-.5);
  float band=1.-smoothstep(.335,.499,max(edge.x,edge.y));
#endif
  vec3 base=texture2D(stars,st).rgb;
  vec3 haze=textureLod(stars,st,4.3).rgb;
  vec3 points=starlight(ang);
  vec3 color=(base*base*.58+haze*haze*.16)*vec3(.41,.54,.83)+vec3(.001,.002,.004);
#ifdef DEPARTURE
  color=mix(vec3(.0015,.003,.008),color,band);
#endif
  color+=points*points*.523 + points*vec3(.082,.106,.124);
#ifdef DEPARTURE
  color=luna((ang-vec2(-1.207,.067))/.023,normalize(vec3(-.776,.34,-.79)),color);
  vec3 C=normalize(vec3(.135,-.856,-.511));
  const float limit=.488;
#else
  if(sec<30.) color=luna((ang-vec2(.753,.208))/.0155,normalize(vec3(-.776,.34,-.79)),color);
  vec3 C=normalize(vec3(.697,-.678,.259));
  const float limit=.679;
#endif
  float h=dot(dir,C)-limit;
  float ns=dot(dir,sun);
  float r=length(dir-sun);
  float daylight=.575+.425*smoothstep(.65,.981,ns);
  float width=max(fwidth(h)*.63,.00031);
  if(h>-.002){
    color=mix(color,orbit(dir,C,h,limit,daylight),smoothstep(-width,width,h));
  }
  color+=vec3(.004,.038,.114)*exp(-abs(h)*35.)*daylight;
  color+=vec3(.018,.177,.544)*exp(-abs(h)*147.)*daylight;
  color+=vec3(.177,.542,1.4)*exp(-abs(h)*359.)*daylight;
  color+=vec3(.75,.89,.96)*exp(-abs(h)*1299.)*daylight;
#ifdef DEPARTURE
  // A second distant star above the ship lights the rim during the turn.
  vec3 white=normalize(vec3(.205,.042,1.));
  float sr=length(white-dir);
  color+=vec3(.36,.52,.98)*exp(-sr*11.)*.021/(.002+sr);
  color+=vec3(2.24,2.41,3.3)*(1.-smoothstep(.0018,.0039,sr));
  color+=vec3(.39,.64,1.4)*exp(-abs(dir.y-white.y)*1138.)*exp(-sr*7.);
  color*=1.-.36*(1.-smoothstep(34.67,36.4,sec))*smoothstep(-.1,.14,h);
#endif
  color+=vec3(1.6,1.23,.95)*(1.-smoothstep(.004,.0055,r));
  color+=vec3(1.,.79,.583)*.0033/(r+.001)*exp(-r*13.);
  gl_FragColor=vec4(color,0.);
}`
const final = `
varying vec2 v;
uniform sampler2D frame;
uniform vec2 star;
uniform float aspect;
uniform float flare;
uniform float sec;
void main(){
  vec2 x=v-.5;
  float l=dot(x,x);
  vec2 shift=l*x*.0015;
  vec3 c=vec3(texture2D(frame,v+shift).r,texture2D(frame,v).g,texture2D(frame,v-shift).b);
  vec3 blur1=textureLod(frame,v,1.59).rgb, blur2=textureLod(frame,v,3.63).rgb;
  vec3 haze=textureLod(frame,v,5.65).rgb;
  vec3 glare=max(blur1-.36,vec3(.0))*.35+max(blur2-.23,vec3(.0))*.45+haze*.184;
  c+=glare*vec3(.88,.94,1.15);
  vec3 streak=vec3(0.);
  for (int i=1;i<=9;i++) {
    vec2 d=vec2(.0017*float(i*i),0.);
    streak+=max(textureLod(frame,v+d,2.9).rgb-.56,vec3(0.));
    streak+=max(textureLod(frame,v-d,2.9).rgb-.56,vec3(0.));
  }
  c+=streak*vec3(.011,.029,.074);
#ifdef DEPARTURE
  vec2 q=(v-star)*vec2(aspect,1.)*max(1.,1.21/aspect);
#else
  vec2 q=(v-star)*vec2(aspect,1.)*(aspect<=1.?2.14:1.);
#endif
  float r=length(q);
  vec2 d=abs(q);
  float glint=flare*(1.-smoothstep(.36,.75,r));
  c+=glint*vec3(1.,.81,.637)*exp(-r*21.)*1.88;
  c+=glint*vec3(.39,.62,1.)*(.036/(r+.008))*exp(-r*5.);
  c+=glint*vec3(.21,.409,1.)*exp(-d.x*2.4)*(1.51*exp(-d.y*385.)+.27*exp(-d.y*53.));
  for(int i=0;i<5;i++) {
    float k=float(i);
#ifdef DEPARTURE
    vec2 p=(v-.5+(.25*k-.13)*(star-.5))*vec2(aspect,1.);
#else
    vec2 p=(v-.5+(.25*k-.13)*(star-.5))*vec2(aspect,1.)*(aspect<=1.?2.14:1.);
#endif
    float radius=.017+.018*k;
    c+=flare*vec3(.084,.129,.22)*(.091*exp(-dot(p,p)/radius/radius)+.046*exp(-abs(length(p)-radius)*220.));
  }
  c*=max(.31,1.-l*1.039);
  c=pow(max(c,vec3(.0001)),vec3(1.08,1.069,1.055));
  c=vec3(1.)-exp(-c*1.266);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
const ease = (v) => v * v * (3 - 2 * v)
const mix = T.MathUtils.lerp
function cameraPath(c, t) {
  const p = new T.Vector3(),
    aim = new T.Vector3()
  if (t >= 30) {
    p.set(-79, -19, -104)
    aim.set(0, -9, 4)
    c.fov = 23
    c.up.set(0.21, 1, 0)
    c.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.176, 0, innerWidth, innerHeight)
  } else if (t < 4) {
    const k = t / 4
    p.set(-23.05 - k * 6.88, 6.94 + k * 2.71, 23.3 - k * 8.2)
    aim.set(-13.38 + k * 0.49, 4.063, 31.53 + 5.11 * k)
    c.fov = 21.7 + 3.29 * k
    c.up.set(0.126, 1, 0)
  } else if (t < 12.875) {
    // The first brass chord clears the silhouette. Drift from the bow
    // below the roll of the saucer and let the sun skim the pylons.
    const k = (t - 4) / 8.875,
      u = 0.62 * k + 0.38 * ease(k)
    const a = 0.545 + 0.566 * u
    const r = 135.68 + 17.16 * u
    const z = mix(21.22, 26.87, u)
    p.set(-Math.sin(a) * r, -9.4 - 18.11 * ease(u), z - Math.cos(a) * r)
    aim.set(0, -2.865 - 1.041 * k, z)
    c.fov = mix(22.1, 21.62, k)
    c.up.set(0.103 - 0.173 * k, 1, 0.031)
  } else {
    // Dive across the illuminated registration towards the command dome.
    const k = (t - 12.875) / 3.125
    p.set(-21 + k * 16.5, 17.86 - 5.08 * k, -41.16 + 16.8 * k)
    aim.set(0.136, 2.37 + 1.698 * k, -13.64 + 11.63 * k)
    c.fov = 24.84 - 1.6 * k
    c.up.set(0.149 - 0.14 * k, 1, 0)
  }
  if (c.aspect <= 1 && t < 30) {
    let xScale
    if (t < 4) {
      xScale = 1.397
      const k = t / 4
      const side = new T.Vector3().subVectors(aim, p).normalize().cross(c.up).normalize()
      aim.addScaledVector(side, -0.39 - 0.47 * k)
      aim.y += 0.36 * (1 - k)
    } else if (t < 12.875) {
      const k = (t - 4) / 8.875
      xScale = mix(1.865, 2.255, 0.675 * k + 0.325 * ease(k))
      const side = new T.Vector3().subVectors(aim, p).normalize().cross(c.up).normalize()
      aim.addScaledVector(side, 0.26 + 0.54 * k)
      aim.y -= 3.1
    } else {
      const k = (t - 12.875) / 3.125
      xScale = 1.925 + 0.18 * k
      const side = new T.Vector3().subVectors(aim, p).normalize().cross(c.up).normalize()
      aim.addScaledVector(side, 1.34 - 2.43 * k)
    }
    c.fov = (360 / Math.PI) * Math.atan((Math.tan((c.fov * Math.PI) / 360) * xScale) / c.aspect)
  }
  c.position.copy(p)
  c.lookAt(aim)
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
}
export async function setup({ departure = false } = {}) {
  const pass = departure ? { DEPARTURE: 1 } : {}
  const canvas = document.getElementById('negative')
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false })
  renderer.setSize(innerWidth, innerHeight)
  const scene = new T.Scene(),
    c = new T.PerspectiveCamera(27, innerWidth / innerHeight, 0.24, 620)
  const { ship, lamps } = flagship()
  scene.add(ship)
  const sun = new T.Vector3(0.81, 0.234, 0.646).normalize()
  const key = new T.Vector3(0.363, 0.301, 0.783).normalize()
  const time = { value: 0 }
  const shadow = new T.WebGLRenderTarget(3072, 3072, {
    depthTexture: new T.DepthTexture(3072, 3072, T.UnsignedIntType),
  })
  const eye = new T.OrthographicCamera(-62, 62, 62, -62, 0.1, 240)
  const origin = new T.Vector3(0, 0, 29)
  eye.position.copy(origin).addScaledVector(key, 117)
  eye.lookAt(origin)
  eye.updateMatrixWorld()
  const lightVP = new T.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
  scene.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide })
  renderer.setRenderTarget(shadow)
  renderer.render(scene, eye)
  scene.overrideMaterial = null
  const finishMap = await new T.TextureLoader().loadAsync('/space/drydock.webp')
  finishMap.anisotropy = 10
  const matCache = new Map()
  ship.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    const { emit, metal, zone } = m.userData
    if (!matCache.has(m)) {
      if (m.map) {
        m.map.colorSpace = T.NoColorSpace
        m.map.anisotropy = 4
      }
      const material = new T.ShaderMaterial({
        uniforms: {
          ...(m.userData.drydock ? { finishMap: { value: finishMap } } : {}),
          tint: { value: m.color },
          key: { value: key },
          paint: { value: m.map },
          metal: { value: metal },
          emit: { value: emit },
          seconds: time,
          lightVP: { value: lightVP },
          shadow: { value: shadow.depthTexture },
        },
        defines: {
          ...pass,
          ...(m.userData.drydock ? { TOPSKIN: 1 } : {}),
          MODE: zone,
          ...(m.map ? { PAINT: 1 } : {}),
        },
        vertexShader: vert,
        fragmentShader: frag,
      })
      matCache.set(m, material)
    }
    o.material = matCache.get(m)
  })
  const tex = new T.TextureLoader()
  async function load(url) {
    const m = await tex.loadAsync(url.startsWith('/') ? url : '/cinematic/maps/' + url)
    m.wrapS = m.wrapT = T.RepeatWrapping
    return { value: m }
  }
  const [stars, weather, surface, cities, milkyWay, moon] = await Promise.all(
    [
      '/space/galaxy.webp',
      '8k_earth_clouds.jpg',
      '8k_earth_daymap.jpg',
      '8k_earth_nightmap.jpg',
      '8k_stars_milky_way.jpg',
      '2k_moon.jpg',
    ].map(load),
  )
  const skyU = {
    stars,
    weather,
    surface,
    cities,
    milkyWay,
    moon,
    sun: { value: sun },
    sec: time,
    spin: { value: new T.Matrix3() },
    extent: { value: new T.Vector2() },
  }
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      defines: pass,
      vertexShader: flat,
      fragmentShader: space,
      uniforms: skyU,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 1
  scene.add(sky)
  const gleam = texture(512, 128, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2)
    ctx.globalCompositeOperation = 'lighter'
    for (const [x, y, a] of [
      [50, 45, 0.5],
      [29, 26, 0.85],
      [14, 13, 1],
      [252, 1.7, 0.96],
      [173, 5, 0.52],
    ]) {
      ctx.save()
      ctx.scale(x, y)
      const ramp = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      for (const [i, f] of [
        [0, 1],
        [0.175, 0.55],
        [0.47, 0.205],
        [1, 0],
      ])
        ramp.addColorStop(i, 'rgba(255,255,255,' + a * f + ')')
      ctx.fillStyle = ramp
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
  })
  for (const a of lamps) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: gleam,
        color: a.color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    a.sprite = s
    scene.add(s)
  }
  const buffer = new T.WebGLRenderTarget(innerWidth, innerHeight, {
    samples: 4,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  })
  const post = new T.Scene()
  const postU = {
    frame: { value: buffer.texture },
    star: { value: new T.Vector2() },
    flare: { value: 0 },
    sec: time,
    aspect: { value: c.aspect },
  }
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: flat,
      fragmentShader: final,
      defines: pass,
      uniforms: postU,
      depthTest: false,
      depthWrite: false,
    }),
  )
  quad.frustumCulled = false
  post.add(quad)
  const ray = new T.Raycaster()
  const solarSamples = [-0.003, 0, 0.003].flatMap((x) =>
    [-0.003, 0, 0.003].map((y) => new T.Vector3(x, y, 0)),
  )
  return (t) => {
    if (departure) {
      depart(c, t)
      time.value = t + 34 + 2 / 3
      sun.set(-0.088, -0.017, -1).normalize()
    } else {
      cameraPath(c, t)
      time.value = t
      if (t >= 30) sun.set(0.71, 0.214, 0.715).normalize()
    }
    for (const a of lamps) {
      const k =
        a.blink === 0
          ? 1
          : 0.12 + 0.88 * Math.exp(-Math.pow(((t % 1.79) - (a.blink === 1 ? 0.34 : 0.96)) / 0.126, 2))
      const p = a.power * k
      a.sprite.position.copy(a.pos).lerp(c.position, 0.0023)
      a.sprite.scale.set(21 * p, 5.25 * p, 1)
      a.sprite.material.opacity = 0.77 * k
    }
    const h = Math.tan((c.fov * Math.PI) / 360)
    skyU.extent.value.set(c.aspect * h, h)
    skyU.spin.value.setFromMatrix4(c.matrixWorld)
    const star = c.position.clone().addScaledVector(sun, 260).project(c)
    postU.star.value.set(star.x * 0.5 + 0.5, star.y * 0.5 + 0.5)
    let glare = 0
    if ((!departure || t < 2.8) && Math.abs(star.x) < 1.54 && Math.abs(star.y) < 1.58 && star.z < 1) {
      let visible = 0
      const offsets = t >= 9.8 && t < 12.875 ? solarSamples : [new T.Vector3()]
      for (const offset of offsets) {
        ray.set(c.position, sun.clone().add(offset).normalize())
        if (!ray.intersectObject(ship).length) visible++
      }
      glare =
        (0.025 + (0.975 * visible) / offsets.length) *
        Math.min(1, (1.58 - Math.max(Math.abs(star.x), Math.abs(star.y))) * 2.18)
    }
    postU.flare.value = glare
    renderer.setRenderTarget(buffer)
    renderer.render(scene, c)
    renderer.setRenderTarget(null)
    renderer.render(post, c)
  }
}
