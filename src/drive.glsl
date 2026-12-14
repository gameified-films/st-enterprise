// Linear radiance, p in units of window half-width. The travelled distance,
// not the frame count, drives every sheet and every particle.
// uGrain is a tileable 256 x 256 texture of independent uniform random RGBA,
// GL_REPEAT / GL_LINEAR with mipmaps.
uniform sampler2D uGrain;
uniform float exitTime;
mat2 turn(float a){ float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
vec4 fog(vec2 p){ return texture(uGrain,(p+.5)*(1./256.)); }
vec3 slip(vec2 p,float t){
    // A small, bending line of sight. Broader eddies at the rim pass
    // in front of sharper, much more distant wisps.
    vec2 q=p-smoothstep(.04,.38,length(p))*vec2(.022*sin(t*1.4),.012*sin(t*1.1+.6));
    float r=length(q),z=log(max(.001,r)),m=smoothstep(.01,.97,r);
    vec2 n=q/max(r,.0001);
    vec2 n0=turn(.11*sin(.64*t-.33*z)+.052*z)*n;
    float s=z-1.59*t;
    vec2 a=vec2(1.16,.68)*s+n0*2.45;
    vec2 curl=fog(a*.57+12.17).xy-.5;
    vec2 c=turn(.093*s+.27*curl.y)*n0;
    vec2 f=c*3.2+vec2(.32*s,.81*s)+.6*curl;
    vec4 g=fog(f);
    vec4 h=fog(2.16*f+g.rg*.47+12.8);
    vec4 j=fog(4.43*f+h.ba*.46+2.1);
    vec4 k=fog(8.83*f+j.br*.69+33.);
    vec4 b=.53*g+.26*h+.14*j+.07*k;
    float veil=smoothstep(.14,.88,b.x+.24*(b.z-.5));
    float broad=smoothstep(.2,.83,b.w+.21*c.y);
    float ridge=pow(max(.0,1.-abs(2.*b.y-1.13)),4.);
    float fleck=(j.b-.5)*.12+(k.g-.5)*.07;
    vec3 col=mix(vec3(.001,.009,.038),vec3(.012,.183,.39),veil*.89+broad*.31);
    col*=.78+fleck+.19*ridge;
    col+=vec3(.26,.61,.76)*broad*(.09+veil*.76)*(.38+ridge*.43);
    // Offset streamlines. Vary radial velocity and stretch by depth.
    for(int i=0;i<3;i++){
       float l=float(i);
       float v=z-(2.19+1.07*l)*t-17.73*l;
       vec2 d=turn(.42*l+.094*z+.061*curl.x)*n0;
       vec2 w=d*(6.+5.5*l)+vec2(v*.46,v*.24);
       w+=.55*curl+.39*(b.zx-.5);
       vec4 u=fog(w);
       vec4 e=fog(w*2.37+.35*u.rb);
       vec4 y=fog(w*4.8+.63*e.xy);
       float plume=smoothstep(.36,.84,.54*u.g+.3*e.r+.16*y.a);
       float strand=pow(max(0.,1.-abs(2.*(.8*e.g+.2*y.g)-1.)),6.);
       float light=(.105+.22*strand+.05*y.b)*plume*plume;
       vec3 tint=i==1 ? vec3(.16,.54,.84) : vec3(.76,.97,1.);
       col=col*(1.-.16*plume)+tint*light*(.7+.7*veil);
    }
    // A shadow on one side of the vanishing area and a fan of light
    // on the opposite side. No additive point source in the middle.
    float key=smoothstep(-.94,.66,dot(n0,normalize(vec2(-.84,.53)))+.47*(b.r-.5));
    col*=.42+.83*key;
    float deep=exp(-r*4.3);
    col+=vec3(.51,.81,.94)*key*deep*(.45+.58*veil);
    float gap=1.-smoothstep(.004,.128+.059*b.z,r);
    col=mix(col,vec3(.003,.017,.035),gap*(.76-.42*key));
    col=mix(vec3(.018,.077,.133),col,smoothstep(.001,.044,r));
    return col*vec3(.71,.98,1.11)*(1.-.31*m);
}
float rnd2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z); }
// Orthogonal screen-space distance to an individual short, tapered swept star.
// Log-radius bins keep motion continuous as the radial velocity changes.
vec3 stellar(vec2 p,float travel,float stretch,float density,float pixel){
    float radius=max(.001,length(p));
    float a=.5+atan(p.y,p.x)/6.283185;
    vec3 energy=vec3(0.);
    for(int i=0;i<4;i++){
      float I=float(i), count=122.+69.*I;
      vec2 coord=vec2(a*count+73.*I,log(radius)*3.35-travel*(3.65-I*.65)-7.*I);
      coord.y+=rnd2(vec2(floor(coord.x),I+6.88));
      vec2 id=floor(coord),local=fract(coord);
      float offset=rnd2(id);
      float level=rnd2(id+15.39);
      float magnitude=pow(level,4.);
      float gate=smoothstep(.009,.14,radius)*smoothstep(0.,.60,radius)*smoothstep(-.22,.37,density*(.29+.60*radius)-rnd2(id+6.72));
      float b=(.27+.49*rnd2(id+3.92))*(1.55+2.69*magnitude);
      float width=max(pixel*.45,pixel*(.43+.85*magnitude)*(.43+radius*.71));
      float lon=(local.y-(.5+stretch*.21))*radius/3.35;
      float lat=(local.x-.14-.72*offset)*radius*6.283185/count;
      float tail=stretch*radius*(.035+.161*magnitude)*(.56+.23*I);
      float u=clamp(-lon/max(tail,1.e-5),0.,1.);
      vec2 v=vec2(lat,lon+tail*u)/width;
      float edge=smoothstep(0.,.12,local.x)*(1.-smoothstep(.88,1.,local.x));
      float d=dot(v,v);
      float glow=exp(-d*1.45)+.068*exp(-.084*d);
      glow*=edge*b*gate*(1.-u*u*.86)*smoothstep(.0,.13,local.y)*(1.-smoothstep(.88,1.,local.y));
      energy+=mix(vec3(.48,.72,1.),vec3(1.,.92,.78),offset)*glow;
    }
    return energy;
}
vec3 driveField(vec2 p, float t, float px, vec3 orbitColor){
    float hit=2.36,exitAt=exitTime;
    float h=t-hit,o=t-exitAt;


    float accel=clamp((t-.28)/2.08,0.,1.);
    float stretch=accel*accel;
    float mixIn=smoothstep(-.032,.133,h-.13*length(p));
    float mixOut=smoothstep(-.071,.064,o+.038*length(p));
    float inField=mixIn*(1.-mixOut);
    vec3 col=vec3(0.);
    float z=.88*accel*accel*accel+max(0.,h)*1.24;
    float emergence=smoothstep(.19,.76,accel);
    float phase=z;
    if(inField<1.){
      col=mix(orbitColor,vec3(.0004,.0009,.0021),t<4.8?emergence:0.);
    }
    if(inField>0.){
      float lens=1.-.46*exp(-max(0.,h)*3.)+.35*smoothstep(-.53,0.,o);
      vec3 flow=slip(p*lens,h);
      col=mix(col,flow*(1.+.36*sin(1.89*h)+.14*sin(7.31*h)),inField);
    }
    float strength=(1.-mixOut)*emergence;
    col+=stellar(p,phase,stretch*(1.-.57*inField),mix(.82,.32,inField),px)*strength*(1.-.82*inField);
    float blast=exp(-abs(h)*21.)+.44*exp(-abs(o)*21.);
    col+=vec3(.28,.66,1.)*blast*exp(-abs(p.y)*98.-abs(p.x)*1.84);
    col+=(vec3(.51,.82,1.)+vec3(.39,.11,0.)*mixOut)*blast*(.15+.79*exp(-abs(p.y)*6.));
    col*=max(.45,1.-.27*dot(p,p));
    col*=1.-.24*smoothstep(-.17,-.06,h)*(1.-smoothstep(-.06,0.,h));
    return col;
}
