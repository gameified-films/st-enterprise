// Shared by the curved viewscreen and the exterior model.
export const plating = /* glsl */ `
uniform vec4 batteryLight,plasmaLight,tubeLight,impactLight;
float footprint(vec3 p,vec4 lamp,vec3 falloff){
  vec3 d=(p-lamp.xyz)*falloff;
  return lamp.w/(1.+dot(d,d));
}
vec3 passingLight(vec3 p){
  vec3 narrow=vec3(.187,.152,.076);
  vec3 broad=vec3(.074,.107,.069);
  vec3 c=vec3(1.,.044,.037)*footprint(p,batteryLight,narrow);
  c+=vec3(.062,.95,.43)*footprint(p,plasmaLight,broad);
  c+=vec3(.094,.52,1.)*footprint(p,tubeLight,broad);
  c+=vec3(1.,.292,.054)*footprint(p,impactLight,broad);
  return c;
}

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
`
