#include <cstdio>
#include <algorithm>
#include <random>
#include <cmath>
using namespace std;
static constexpr int W=3456, H=960, S=800;
struct Color{
  float r,g,b;
  Color operator *(float a) const{return{r*a,g*a,b*a};}
  Color operator +(Color o) const{return {r+o.r,g+o.g,b+o.b};}
};
float tex[512][512];Color pixels[H][W];
mt19937 gen(1409);
float rnd(){return (float)gen()/4294967296.f;}
float sat(float e){return clamp(e,0.f,1.f);}
float ramp(float x){x=sat(x);return x*x*(3-2*x);}
float lerp(float a,float b,float t){return a+(b-a)*t;}
float noise(float x,float y){
  int u=floorf(x),v=floorf(y);x=ramp(x-u);y=ramp(y-v);
  u&=511;v&=511;int s=(u+1)&511,t=(v+1)&511;
  return lerp(lerp(tex[u][v],tex[s][v],x),lerp(tex[u][t],tex[s][t],x),y);
}
float turbul(float x,float y,int n,float decay=.56){
  float t=0,k=.5;
  while(n-->0){
    t+=k*noise(x,y);
    float r=x;
    x=314.1f+1.756f*x-1.1f*y;
    y=45.12f+1.1f*r+1.756f*y;
    k*=decay;
  }
  return t;
}
float sqr(float x){return x*x;}
float fall(float x){return expf(-x*x);}
float lane(float x){return .88f-.61f*x+.064f*sinf(3.6f*x);}
int main(){
  for(auto &t:tex)for(auto &v:t)v=2*rnd()-1;
  #pragma omp parallel for
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){
    float x=(i+.5f-288)/S,y=(j+.5f-80)/S;
    float m=y-lane(x);
    float u=x+.335*turbul(4*x+14,4*y+1,6), v=m+.24*turbul(3*x+17.51,4*y-3.5,7);
    float field=turbul(3.4*u+14,4.7*v-5,8,.64f);
    float fil=turbul(11.2*u+80+.15*field,16*v+3-.24*field,8,.73f);
    float B=turbul(5.8*x+17,7*y-2,8,.7f);
    float freq=turbul(14*u+0.31*B,18*v+9.78,7,.61f);
    float s=turbul(11*x-.5*B,11*y+7,6,.76f);
    float dusk=.7f*turbul(12*u-5,5*v+35,7,.63f)+.3f*fil;
    float near=fall((v+.115f*field)/.16f),far=fall(v/.39f),core=fall((v+.05f*fil)/.045f);
    float peak=.72f+.42f*fall((x-.65f)/.29f);
    float band=peak*(.26f*far+.55f*near+.28f*core);
    float dust=ramp(.89f+1.09f*field+.60f*fil+.38f*s-.19f*core);
    float f=band*powf(sat(.76f+.58f*field+.35f*fil+.32f*s),2.4f)*dust;
    float wisp=band*powf(sat(.99f-abs(.22f+field+.13f*fil)),5.f)*(.58f+.4f*fil+.2f*s);
    float cloud=powf(sat(.43f+.74f*B+.46f*freq+.2f*s),2.75f);
    float haze=fall((x-3.55f-1.f*y)/.9f);
    Color c=Color{2.0f,3.3f,9.0f}+Color{4.5f,8.f,22.f}*(.46f+.38f*B+.5f*field+.24f*s);
    c=c+Color{17,22,42}*(band*(.46f+.54f*dust));
    c=c+Color{11,37,70}*(f*(.8f+freq));
    c=c+Color{47,16,68}*(f*(.4f+dusk+.77f*field));
    c=c+Color{60,34,30}*(f*core*(.6f+fil));
    c=c+Color{28,42,60}*wisp;
    c=c+Color{15,43,75}*((haze*.51f+band*.2f)*cloud);
    c=c+Color{25,14,47}*(sqr(sat(.15f+dusk+.9f*fil))*(.2f+far*.55f+haze*.8f));
    pixels[j][i]=c;
  }
  for(int k=0;k<103000;k++){
    float x=rnd()*W,y=rnd()*H;
    if(k>47500)y=80+S*(lane((x-288)/S)+.85f*(rnd()+rnd()+rnd()-1.5f)/2.f);
    if(y<-35||y>H+35)continue;
    float b=rnd();
    float mag=18.f+rnd()*34.f+139.f*powf(b,10.f)+280.f*powf(b,90.f);
    if(k>47500)mag*=.36f;
    float temp=rnd();
    Color col=temp<.27?Color{1,.78,.65}:temp>.54?Color{.63f,.8f,1}:Color{.93f,.96f,1};
    float sig=.41f+.22f*rnd()+.69f*powf(mag/467.f,2.4f);
    float glare=powf(mag/470.f,3.f);
    int R=2+(int)(glare*36);
    for(int j=max(0,(int)y-R);j<min(H,(int)y+R);j++)
      for(int i=max(0,(int)x-R);i<min(W,(int)x+R);i++){
        float a=i-x,b=j-y,d2=a*a+b*b;
        float flux=mag*expf(-d2*.5f/sqr(sig));
        flux+=glare*(44*expf(-sqrtf(d2)/7)+52*fall(a/21)*fall(b/.64)+26*fall(b/12)*fall(a/.65));
        pixels[j][i]=pixels[j][i]+col*flux;
      }
  }
  printf("P6\n%d %d\n255\n",W,H);
  for(auto &row:pixels)for(Color p:row){
    float d=(rnd()+rnd()-1)*2;
    for(float c:{p.r,p.g,p.b})putchar((int)clamp(c+d,0.f,255.f));
  }
}
