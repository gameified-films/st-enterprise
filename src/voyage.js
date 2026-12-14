// The ray is expressed in bridge space. Angular coordinates keep the sky
// fixed beyond the curved pane, including when the player looks sideways.
export const voyage = /* glsl */ `
  uniform vec4 flight; // coverage, visibility, pulse, charge
  uniform float driveTime,heading,destination,calm;
  uniform vec3 spill;

  // Use seamless noise for the gas instead of wrapping an Earth cloud
  // map over its poles. The stars stay independent of both moving layers.
  vec3 nebula(vec2 a, vec3 tone, float clock) {
    vec2 wind=vec2(.18,-.093)*clock;
    vec2 q=turn(.44*destination-.83)*a*vec2(15.,23.);
    vec2 curl=fog(q*.46+wind*.33).xy-.5;
    vec2 eddy=fog(q*.91+curl*.78-wind*.28).zw-.5;
    vec2 p=q+2.1*curl+.84*eddy;
    vec4 gas=fog(p+wind*.18);
    vec4 cloud=fog(p*2.42+gas.rg*.94-wind*.3);
    vec4 thread=fog(5.4*p+cloud.gr*1.7+wind*.57);
    vec4 grain=fog(12.9*p+thread.zw*2.+wind*.9);
    float mass=gas.x*.5+cloud.y*.28+thread.z*.15+grain.z*.07;
    float ridge=pow(max(0.,1.-abs(mass*2.-1.12)),5.);
    float dust=smoothstep(.22,.89,mass+.27*curl.x+.12*eddy.y);
    float veil=smoothstep(.27,.80,gas.w+.19*cloud.x+.11*curl.y);
    float radiance=(.025+dust*(.23+.18*ridge+.08*thread.x))*(.31+.69*veil);
    // A broad, infrequent pulse of light scattered inside the denser gas.
    float wave=sin(clock*.42+dot(p,vec2(.43,.36))+destination*2.);
    float glow=smoothstep(.8,1.,wave)*smoothstep(.52,.87,gas.z)*dust;
    return vec3(.014,.019,.052)+tone*radiance+mix(tone,vec3(.63,.75,1.),.4)*glow*.128;
  }
  float weather(vec2 p,float clock){
    float shift=.015*sin(clock*.31);
    float r=length((p-vec2(.31+shift,.07))*vec2(.68,1.));
    return exp(-r*r*56.)*smoothstep(.74,1.,sin(clock*.74+.4))*smoothstep(.33,.73,fog(p*11.).r);
  }
  vec3 starSun(vec2 q,vec3 light,float size) {
    float d=length(q);
    float g=size/max(.0005,d);
    vec3 halo=light*(g*.62+.11*exp(-d*7.)+1.26*exp(-d*1.36/size));
    halo+=vec3(1.,.94,.86)*(1.-smoothstep(size-.0015,size+.0015,d));
    halo+=flares*light*(.24*exp(-abs(q.y)*470.-d*6.)+.065*exp(-abs(q.y)*74.-d*8.));
    float phase=atan(q.y,q.x);
    float rays=.5+.5*sin(phase*11.+sin(phase*5.-t*.10)+t*.29);
    float corona=exp(-abs(d-size)*2.4/size)*(.12+.19*rays)*(.76+.24*sin(t*.67+phase*3.));
    return halo*(.98+.02*sin(t*.57+light.r*7.))+light*corona;
  }
  // Solve the ring plane in local planet coordinates. Occlude the far
  // half with the globe and put a moving shadow on the near-side bands.
  vec3 asterion(vec2 q,vec3 bg){
    vec2 x=(q-vec2(.104,-.008))/.147;
    x=mat2(.978,.209,-.209,.978)*x;
    float d=length(x);
    vec3 l=normalize(vec3(-.86,.47,-.36));
    vec3 n=vec3(x,sqrt(max(0.,1.-d*d)));
    float k=dot(n,l);
    float day=smoothstep(-.08,.66,k);
    // Only sample a surface on the globe. The ring can extend beyond it.
    float edge=exp(-abs(d-1.)*68.);
    bg+=vec3(.89,.47,.25)*(.21*exp(-abs(d-1.)*14.)+.36*edge)*smoothstep(-.13,.62,k);
    if(d<1.01) {
      float u=atan(n.x,max(n.z,.00001))*.159+t*.0018;
      float lat=asin(clamp(n.y*.963+n.z*.268,-1.,1.))*.32+.5;
      vec2 wind=vec2(u*1.8+.02*sin(35.*lat+t*.16),.5+.405*sin(lat*26.));
      float storm=texture2D(clouds,wind).r;
      float stripe=texture2D(clouds,vec2(.16*wind.x+1.2,.5+.38*sin(lat*48.+storm*.31))).r;
      float band=.39+.19*sin(lat*107.+1.52*storm)+.06*sin(lat*411.+stripe)+.56*stripe+.13*storm;
      vec3 dust=mix(vec3(.48,.26,.205),vec3(.98,.84,.69),clamp(band,0.,1.));
      vec3 disk=dust*(.16+day*.95)+vec3(.053,.042,.102)*(1.-day);
      disk*=1.-.46*(1.-smoothstep(.02,.062,abs(n.y+.279*n.z+.078)));
      disk+=vec3(.865,.56,.28)*(.43*pow(1.-n.z,3.)+.4*edge)*smoothstep(-.15,.64,k);
      disk+=vec3(.39,.34,.59)*weather(x,t)*(.26+storm)*(1.-day);
      bg=mix(bg,disk,1.-smoothstep(.993,1.006,d));
    }
    vec3 w=vec3(x,-x.y*3.59);
    float r=length(w);
    if(r>1.22 && r<2.38 && (x.y<0.||d>=1.)){
      float g=texture2D(clouds,vec2(.35+.016*sin(atan(w.z,w.x)+t*.084),.5+.4*sin(r*13.))).r;
      float dd=fwidth(r);
      float grain=.77+.10*sin(r*101.)*exp(-dd*64.)+.08*sin(r*229.)*exp(-dd*125.)+.26*g;
      grain*=.76+.24*smoothstep(1.22,1.56,r)+.11*sin(r*24.);
      float clear=smoothstep(.012,.034,abs(r-1.886))*smoothstep(.002,.012,abs(r-2.18));
      float density=smoothstep(1.22,1.5,r)*(1.-smoothstep(2.21,2.38,r))*clear;
      float shadow=dot(w,l)<0.?smoothstep(.91,1.04,length(cross(w,l))):1.;
      vec3 ring=vec3(.99,.826,.618)*grain*(.21+.69*shadow);
      bg=mix(bg,ring,density*(.71+.15*g));
    }
    return bg;
  }
  vec3 newSystem(vec2 a) {
    vec2 axis=destination<1.5?vec2(-.34,.31):destination<2.5?vec2(.78,-.67):vec2(-.72,.65);
    vec3 tone=destination<1.5?vec3(.576,.372,.44):destination<2.5?vec3(.19,.68,.71):vec3(.85,.29,.18);
    vec3 bg=starlight(a+axis)*.93+nebula(a+axis,tone,t);
    vec2 orbit=vec2(.007*sin(t*.042),.004*sin(t*.055));
    if(destination<1.5){
      bg+=starSun(a-vec2(-.29,.095),vec3(1.,.77,.48),.010);
      bg=asterion(a,bg);
      return luna((a-orbit-vec2(-.193,-.028))/.027,normalize(vec3(-.64,.71,-.3)),bg);
    }
    if(destination<2.5){
      bg+=starSun(a-vec2(.156,.09),vec3(.54,.89,1.),.007);
      bg=luna((a+orbit-vec2(.28,.042))/.042,normalize(vec3(-.93,.22,.35)),bg);
      vec2 x=(a-vec2(-.134,-.113))/.236;
      float d=length(x);
      if(d>1.4) return bg;
      vec3 n=vec3(x,sqrt(max(0.,1.-d*d)));
      float day=smoothstep(-.12,.64,dot(n,normalize(vec3(.81,.43,-.13))));
      float rim=(.63*exp(-abs(d-1.)*119.)+.22*exp(-abs(d-1.)*23.))*(.22+.78*day);
      if(d>=1.005) return bg+vec3(.36,1.,.98)*rim;
      vec2 ice=vec2(atan(n.x,max(.00001,n.z))*.19+.27+t*.0011,asin(clamp(n.y,-.99999,.99999))*.292+.5);
      float salt=texture2D(moon,ice).r;
      float fissure=texture2D(clouds,vec2(ice.x*2.8,.5+.39*sin(ice.y*8.))).r;
      float mist=texture2D(clouds,vec2(ice.x*6.-t*.003,.5+.4*cos(ice.y*16.+.14*sin(t*.18)))).r;
      vec3 crust=mix(vec3(.05,.43,.55),vec3(.92,1.,1.),clamp(salt*.81+fissure*.9+mist*.41,0.,1.));
      vec3 disk=crust*(vec3(.012,.084,.134)+day*vec3(.72,.99,1.));
      disk+=vec3(.046,.71,.60)*smoothstep(.54,.91,abs(n.y+.12*n.x))*(.19+mist)*(.51+.49*sin(ice.x*299.+.85*sin(t*.64+ice.y*17.)))*(1.-day);
      float curtain=exp(-32.*abs(n.y-.72-.054*sin(18.*n.x+.41*t)-.11*n.x));
      disk+=vec3(.055,.67,.46)*curtain*(.12+.61*mist)*(.57+.43*sin(ice.x*191.+t*.91))*(1.-day);
      bg=mix(bg,disk,1.-smoothstep(.995,1.005,d));
      return bg+vec3(.36,1.,.98)*rim;
    }
    vec2 binary=vec2(.004*sin(.059*t),.006*sin(.041*t));
    bg+=starSun(a-binary-vec2(-.172,.033),vec3(1.,.46,.18),.034);
    bg+=starSun(a+binary-vec2(-.089,.087),vec3(1.,.84,.65),.013);
    vec2 x=(a-vec2(.223,-.067))/.182;
    vec3 daylight=normalize(vec3(-.85,.18,-.84));
    vec3 rock=luna(x,daylight,bg);
    if(length(x)<1.005){
      float shade=1.-smoothstep(.981,1.,length(x));
      vec3 n=vec3(x,sqrt(max(0.,1.-dot(x,x))));
      vec2 uvRock=vec2(atan(n.x,max(n.z,.00001))*.29+.3+t*.0016,asin(clamp(n.y,-.99999,.99999))*.25+.5);
      float cracks=texture2D(night,uvRock).r;
      float ash=texture2D(clouds,vec2(uvRock.x*2.1-t*.00056,uvRock.y*.94)).r;
      float hot=smoothstep(.27,.69,cracks+.19*ash);
      rock+=vec3(.96,.22,.027)*shade*hot*(.79+.20*sin(uvRock.x*96.+t*.47));
      rock+=vec3(.84,.28,.09)*shade*(.41+.49*ash)*smoothstep(-.19,.64,dot(daylight,n));
      rock+=vec3(.94,.15,.035)*shade*pow(max(0.,1.-n.z),4.)*.18;
      rock+=vec3(.94,.20,.042)*weather(x,t)*ash*.81;
    }
    float glow=exp(-abs(length(x)-1.)*35.)*.4;
    rock+=vec3(1.,.29,.084)*glow*max(0.,dot(x/max(.0001,length(x)),daylight.xy));
    return luna((a-orbit-vec2(-.28,-.06))/.024,normalize(vec3(.9,.38,-.83)),rock);
  }
`
