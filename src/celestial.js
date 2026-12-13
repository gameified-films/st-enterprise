// Shared by the 3D window and the exterior camera. The camera direction
// determines star positions, so they do not drift across the image on a pan.
export const celestial = /* glsl */ `
  uniform sampler2D milkyWay;
  uniform sampler2D moon;
  vec3 hashStar(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.xxy+v.yzz)*v.zyx);
  }
  vec3 starLayer(vec2 p, float pitch, float density){
    vec2 uv=p*pitch;
    vec3 seed=hashStar(floor(uv));
    vec2 offset=fract(uv)-(.16+.68*seed.xy);
    float px=max(.018,length(dFdx(uv))+.03*length(dFdy(uv)));
    float dist=length(offset)/px;
    float flux=pow(clamp(1.-seed.z/density,0.,1.),3.);
    vec3 tint=mix(vec3(.59,.77,1.),vec3(1.,.815,.59),smoothstep(.34,.96,fract(seed.x*53.)));
    float core=exp(-dist*dist*(1.65-.91*flux));
    float glow=.069*flux*exp(-dist*.64);
    return tint*(core+glow)*flux;
  }
  vec3 starlight(vec2 angle){
    vec2 uv=mat2(.89,-.456,.456,.89)*angle;
    vec3 milky=texture2D(milkyWay,uv*vec2(.205,.41)+vec2(.595,.504)).rgb;
    vec3 points=starLayer(uv,92.,.53)*.61 + starLayer(uv,39.7,.23);
    return 1.86*milky+points;
  }
  // A shaded lunar globe. Project the mare texture onto a sphere and
  // compute phase and earthshine in the same space as the observer.
  vec3 luna(vec2 local, vec3 light, vec3 bg) {
    float r2=dot(local,local);
    float aa=max(fwidth(r2),.00025);
    if(r2>1.+aa) return bg;
    vec3 n=vec3(local,sqrt(max(0.,1.-r2)));
    vec2 uv=vec2(.50+atan(n.x,n.z)/6.283185,.5+asin(clamp(n.y,-1.,1.))/3.14159);
    float albedo=texture2D(moon,uv).r;
    float sunlight=max(0.,dot(light,n));
    vec3 rock=albedo*albedo*(vec3(.085,.155,.248)+vec3(1.98,1.91,1.85)*sqrt(sunlight));
    return mix(bg,rock,1.-smoothstep(1.-aa,1.+aa,r2));
  }
`
