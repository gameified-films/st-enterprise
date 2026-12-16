// A combat pass and the deck intersection must share a physical eye.
// All wounds are in hull XZ. Looking sideways never moves a scar.
uniform sampler2D skirmish, combatDepth;
uniform vec2 combatClip;
uniform vec2 combatFov;
uniform float battleTime, defense, indicators;
uniform vec4 raider;
uniform vec3 attack;
uniform vec4 scars[MAX_SCARS]; // hull X, Z, blast scale, age
uniform int wounds;
uniform vec4 shock; // shield contact XYZ + age

void breakPlating(vec2 hit, inout vec3 paint, inout float coverage){
  if(wounds==0 || coverage<=0.)return;
  float closest=9.;
  float age=0.;
  float atRim=0.;
  for(int i=0;i<MAX_SCARS;i++){
    if(i>=wounds)break;
    vec4 scar=scars[i];
    vec2 axial=normalize(scar.xy);
    vec2 delta=hit-scar.xy;
    vec2 local=vec2(dot(delta,vec2(-axial.y,axial.x)),dot(delta,axial));
    float radius=length(scar.xy);
    float rim=smoothstep(56.,62.,radius);
    vec2 section=local*vec2(.203,mix(.099,.064,rim))/scar.z;
    float d=mix(length(section),max(abs(section.x),abs(section.y)),.29);
    if(d<closest){closest=d;age=scar.w;atRim=rim;}
  }
  if(closest>2.)return;
  vec2 cell=floor(hit*vec2(3.8,1.65));
  vec3 charred=fog(hit*1.21).rgb;
  vec2 distortion=(charred.gb-.5)*1.43;
  float metal=.38*fog(cell).r+.62*fog(hit*vec2(5.31,2.21)+distortion).g;
  float cut=closest-.29*(metal-.5)-.36*(charred.g-.5)-.11*charred.b;
  float heat=.21+.79*exp(-age*.57);
  float flicker=.76+.24*sin(8.*battleTime+.6*hit.x+charred.r*3.);
  float edge=exp(-abs(cut-.76)*10.);
  vec3 hot=vec3(1.2,.21,.021)*edge*heat*(.7+1.27*charred.x);
  hot+=vec3(.85,.59,.16)*edge*edge*heat*metal*flicker;
  hot*=.52+.97*smoothstep(.23,.81,metal);
  paint=mix(paint,vec3(.037,.023,.044)+.16*metal*paint,1.-smoothstep(.89,1.54,cut));
  // The torn edge exposes a second deck with snapped ribs and lit conduits.
  vec2 frame=abs(fract(hit*vec2(.66,.46))-.5);
  float rib=smoothstep(.378,.488,max(frame.x,frame.y))*(.12+.54*metal);
  vec3 deck=vec3(.045,.023,.035)+vec3(.38,.49,.62)*rib;
  deck+=vec3(.96,.189,.023)*smoothstep(.68,.88,metal)*flicker;
  paint=mix(deck,paint,smoothstep(.79,1.19,cut))+hot;
  paint+=vec3(1.6,.55,.22)*exp(-age*2.7-closest*1.32);
  // Only a missing rim exposes sky straight through to space. Interior
  // punctures look down through carbonized framework to a lower deck.
  float hole=1.-smoothstep(.47,.62,cut);
  float deep=hole*(1.-atRim);
  paint=mix(paint,vec3(.014,.018,.033)+deck*vec3(.2,.25,.34),deep);
  coverage*=1.-hole*atRim;
}

vec3 deflector(vec3 color,vec3 ray) {
  bool collision=shock.w<.95;
  if(defense<=0.&&!collision) return color;
  vec2 aim=ray.xy/max(.01,-ray.z);
  vec3 dir=shock.xyz-cameraPosition;
  vec2 q=aim-dir.xy/max(.01,-dir.z);
  float age=shock.w;
  float d=length(q);
  float ring=collision?exp(-abs(d-.44*age)*88.-age*3.):0.;
  float hit=collision?exp(-d*7.-age*3.45):0.;
  float a=defense*(.16+.53*smoothstep(.1,.44,length(aim*vec2(.6,1.2))));
  vec2 p=(aim-aim*dot(aim,aim)*.13)*32.;
  vec2 tile=vec2(1.,1.732);
  vec2 hex1=mod(p,tile)-.5*tile,hex2=mod(p+.5*tile,tile)-.5*tile;
  vec2 cell=abs(dot(hex1,hex1)<dot(hex2,hex2)?hex1:hex2);
  float edge=max(cell.x,dot(cell,vec2(.5,.866)));
  float line=smoothstep(.446,.491,edge);
  color+=vec3(.093,.62,1.)*(ring*.49+hit*1.1+a*.18);
  color+=vec3(.34,.9,1.)*line*(hit*.82+a*.56+ring);
  return color;
}

// Refract only distant light as the cloak sweeps the ship. At full cloak
// there is no shimmer or reticle to reveal the next attack position.
vec2 distortSky(vec3 ray){
  if(battleTime<0. || raider.w<=0. || raider.w>=1.)return vec2(0.);
  vec3 dir=raider.xyz-cameraPosition;
  vec2 offset=ray.xy/max(.005,-ray.z)*(-dir.z)-dir.xy;
  vec2 q=offset/vec2(39.,19.);
  float r=length(q);
  if(r>1.)return vec2(0.);
  vec2 noise=fog(5.*q+vec2(-battleTime,1.3*battleTime)).xy-.5;
  float bend=(1.-smoothstep(.42,1.,r))*4.*raider.w*(1.-raider.w);
  return bend*(noise*.012+.004*cos(q.yx*18.+battleTime*9.));
}

vec3 battleView(vec3 color,vec3 ray,vec2 deckHit){
  if(battleTime<0.) return color;
  vec2 aim=ray.xy/max(.005,-ray.z);
  vec2 uv=aim*combatFov+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))<.5){
    // The ship is opaque. Muzzle glows and sparks add light independently
    // of coverage, including where there is empty sky behind them.
    vec4 shot=texture2D(skirmish,uv);
    float edge=1.-smoothstep(.452,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
    // Use the actual exterior depth for the tumbling plates. A distant
    // wing fragment goes behind the saucer, a fresh shard crosses in front.
    if(shot.a>.003 && deckHit.y>0.){
      float depth=texture2D(combatDepth,uv).x;
      float z=combatClip.x*combatClip.y/(combatClip.y-depth*(combatClip.y-combatClip.x));
      if(depth<1. && z>deckHit.x+.45)edge*=1.-deckHit.y;
    }
    color=color*(1.-shot.a*edge)+shot.rgb*edge;
  }
  color=deflector(color,ray);
  if(indicators>0. && raider.w>.66){
    vec3 dir=raider.xyz-cameraPosition;
    float range=max(1.,-dir.z);
    vec2 px=aim-dir.xy/range;
    vec2 corner=abs(px)-vec2(29.,12.)/range;
    float aa=max(.00067,fwidth(px.x)*.67);
    float gap=max(corner.x,corner.y);
    float arm=smoothstep(-.021,-.008,min(corner.x,corner.y));
    float line=(1.-smoothstep(.0,aa*1.6,abs(gap)))*arm;
    // Only the active layer is shown below the lock. The lower strip
    // turns amber when the hull is exposed. A heavy charge closes in
    // from both sides above the target, synchronized to the warning.
    bool charging = attack.z>=0.;
    vec3 accent=charging?vec3(1.,.58,.23):vec3(.46,1.,.89);
    vec2 gauge=px*range;
    bool protectedHull=attack.x>0.;
    float width=protectedHull?attack.x:attack.y;
    float tick=fract(.5*gauge.x);
    float marks=smoothstep(.035,.18,tick);
    float edgeAA=max(.15,aa*range);
    float lower=1.-smoothstep(.14,.22+edgeAA,abs(gauge.y+13.3));
    float bar=lower*marks*(1.-smoothstep(-.1,.3,abs(gauge.x)-10.));
    float filled=1.-smoothstep(19.9*width,20.*width+.34,10.+gauge.x);
    vec3 strip=protectedHull?vec3(.19,1.,.77):vec3(1.,.44,.17);
    vec3 display=accent*line+strip*bar*(.13+.75*filled);
    if(charging){
      float upper=1.-smoothstep(.16,.25+edgeAA,abs(gauge.y-13.3));
      display+=accent*upper*(1.-smoothstep(0.,.36,abs(gauge.x)-attack.z*18.));
    }
    color+=display*indicators*smoothstep(.66,.9,raider.w);
  }
  return color;
}
