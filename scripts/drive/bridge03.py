# audiofx
from pathlib import Path
import sys
OUT=Path(sys.argv[1] if len(sys.argv)>1 else "v03-out")
import numpy as np
from scipy import signal as sig
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import maximum_filter1d
sr=48000
tau=2*np.pi
rng=np.random.default_rng(317706)
def seed(n):
    global rng
    rng=np.random.default_rng(n)
def n(d):return round(d*sr)
def clk(d):return np.arange(n(d))/sr
def buf(d):return np.zeros((n(d),2))
def env(t,*pairs):
    return np.interp(t,pairs[0::2],pairs[1::2])
def curve(t,*pairs):
    return PchipInterpolator(pairs[0::2],pairs[1::2])(np.clip(t,pairs[0],pairs[-2]))
def smooth(x):
    x=np.clip(x,0,1);return x*x*(3-2*x)
def edge(t,a=.005,b=.018):
    return smooth(t/a)*smooth((t[-1]-t)/b)
def norm(x):return x/np.sqrt(np.mean(x*x)+1e-15)
def phase(f):return np.cumsum(f)*(tau/sr)
def osc(f):return np.sin(phase(f)+rng.random()*tau)
def jitter(t,f=4):
    j=np.arange(0,t[-1]+3/f,1/f)
    return PchipInterpolator(j,rng.normal(size=len(j)))(t)
def filt(x,band,kind,order=2):
    return sig.sosfilt(sig.butter(order,band,kind,output='sos',fs=sr),x,axis=0)
def air(t,l,h,order=2):
    return norm(filt(rng.normal(size=t.size),(l,h),'bandpass',order))
def pan(x,p=0):return np.stack([x*np.sqrt(1-p),x*np.sqrt(1+p)],axis=1)
def mix(dst,time,x,p=0):
    i=n(time)
    a,b=max(0,-i),min(len(x),len(dst)-i)
    if a>=b:return
    if x.ndim==1:x=pan(x,p)
    dst[i+a:i+b]+=x[a:b]
def drift(t,base,amp=.014,f=2):return base*(1+amp*jitter(t,f))
def noise(y,time,t,g,l,h,p=0,width=.75,order=2):
    a=air(t,l,h,order)
    b=air(t,l,h,order)
    c=air(t,l,h,order)
    mid=np.sqrt(1-width**2)
    q=pan(g*a*mid,p)
    q[:,0]+=g*b*width*np.sqrt(1-p);q[:,1]+=g*c*width*np.sqrt(1+p)
    mix(y,time,q)
def resonant(t,f,bw,spread=3):
    y=np.zeros_like(t)
    for _ in range(spread):
        df=bw*(rng.uniform(-.55,.55)+.44*jitter(t,max(1,np.mean(bw)*.7)))
        y+=osc(f+df)*(1+np.tanh(.65*jitter(t,max(1.1,np.mean(bw)*.53))))
    return norm(y)
def room(y,decay=.9,mix=.18,lo=235,hi=5400,delay=.017):
    t=clk(decay)
    mid=y.mean(axis=1)
    r=np.zeros_like(y)
    for c in range(2):
        a=(mid*.64+y[:,c]*.36)
        impulse=np.zeros_like(t)
        for hz,rtime,g in [(hi,.53,.52),(min(hi,1680),.83,.68),(min(hi,757),1,.53)]:
            e=np.exp(-6.91*t/(rtime*decay))*smooth(t/.034)
            q=air(t,lo,hz)*e
            impulse+=g*q/np.linalg.norm(q)
        for dt,v in [(.002,.44),(.012,-.36),(.022,.29),(.048,.24),(.073,-.18)]:
            impulse[n(dt+rng.uniform(0,.0028))]+=v
        r[n(delay):,c]=sig.oaconvolve(filt(a,lo,'highpass',1),impulse)[:len(y)-n(delay)]
    return y+r*mix
def wrap(x,length=32,fade=3.25):
    y=x[:n(length)].copy()
    m=n(fade);u=np.linspace(0,1,m);v=smooth((u-.025)/.95)*np.pi/2
    y[:m]=y[:m]*np.sin(v[:,None])+x[n(length):n(length)+m]*np.cos(v[:,None])
    return y
def wave(path,x):
    path=Path(path);path.parent.mkdir(exist_ok=True,parents=True)
    if not np.isfinite(x).all() or np.max(np.abs(x))>.999:raise ValueError((path,abs(x).max()))
    import wave as wv
    z=(x.reshape(-1)*8388607).round().astype('<i4').view(np.uint8).reshape(-1,4)[:,:3].tobytes()
    with wv.open(str(path),'wb') as w:
        w.setnchannels(2);w.setsampwidth(3);w.setframerate(sr);w.writeframes(z)
    print('%-20s peak %6.2f  rms %6.2f'%(path.name,20*np.log10(abs(x).max()),10*np.log10(np.mean(x*x))))
def master(y,drive=1,ceiling=.855):
    x=filt(y,23,'highpass')*drive
    x=np.tanh(x*.9)/.9
    m=np.max(abs(x),axis=1)
    peak=maximum_filter1d(m,n(.018)+1)
    g=np.clip(ceiling/np.maximum(peak,.001),0,1)
    g=sig.fftconvolve(np.pad(g,n(.006),mode='edge'),np.ones(n(.012)+1)/(n(.012)+1),mode='valid')
    return x*g[:,None]
# cabin
def call(tone=2430,shift=.0,style=0):
    y=buf(1.86)
    separation=[.174,.213,.147,.21][style]
    for offset,level,ratio in [(0,1.,1.),(separation,.72,1.+shift)]:
        if style==3 and offset:continue
        t=clk(.154)
        bend=curve(t,0,-.006,.028,.002,.077,.019,.12,.09,.154,.174)
        f=tone*ratio*(1+bend+.0016*np.sin(tau*12*t))
        am=curve(t,0,0,.007,1,.043,.96,.08,.77,.113,.5,.135,.13,.153,0)
        a=phase(f)
        core=np.sin(a+.15*np.sin(2*a)+.28*np.sin(tau*28.2*t))+.1*np.sin(1.994*a+.13)+.28*np.sin(.503*a)
        core+=.094*air(t,1500,3500)
        mix(y,offset,.018*level*am*core)
    dry=y.copy()
    for i,(wait,g) in enumerate([(.446,.61),(.924,.239),(1.41,.075)]):
        mix(y,wait,dry[:,0]*g,(-1)**i*.50)
    return room(y,.74,.27,600,4600,.026)
def reply(style=0):
    y=buf(.88)
    seq=[[(0,827,.103,1),(.147,1247,.117,.8)],[(0,772,.089,.68),(.13,800,.086,.62),(.236,1130,.114,1)],[(0,1119,.078,.78),(.117,907,.116,1)],[(0,1454,.07,.78)]][style]
    for o,f,d,g in seq:
        t=clk(d)
        a=phase(f*(1+.024*np.exp(-t*121)+.0027*np.sin(47*t)))
        q=np.sin(a+.11*np.sin(a*1.72))+.25*np.sin(2.03*a)+.16*np.sin(a*1.52)
        mix(y,o,g*.064*q*(.75+.25*np.exp(-t*60))*edge(t,.007,.021),-.09)
        r=clk(.078)
        mix(y,o,g*.009*air(r,250,1730)*edge(r,.001,.008)*np.exp(-r*76),.075)
    return room(y,.51,.24,390,4200,.011)
def cabin():
    seed(40035)
    duration=35.25
    t=clk(duration)
    y=buf(duration);z=buf(duration)
    lift=curve(t,0,.73,2.1,1.09,4.8,.97,9.,.72,13.2,.23,17.7,.13,20.8,.41,24.7,.81,29.8,.29,32,.64,34.5,1,35.26,.97)
    for l,h,g,w,dr in [(26,56,.0127,.52,.44),(49,88,.0058,.35,.50),(111,173,.0094,.72,.19),(144,226,.0118,.83,.36),(212,306,.0062,.91,.36),(281,338,.004,.79,.18),(348,545,.0048,.84,.23),(594,913,.0028,.91,.33),(852,1210,.0019,.81,.44),(1540,2190,.0011,.84,.51),(2300,3780,.00062,.94,.40),(3900,5850,.00029,.96,.21)]:
        a=g*(dr+(1-dr)*lift)*(1+.12*jitter(t,.44)+.036*jitter(t,4.1))
        noise(y,0,t,a,l,h,width=w,order=3)
    for f,g,pan0 in [(38.6,.0048,.04),(50.7,.0052,-.19),(83.4,.0037,.18),(148,.0051,.32),(170,.0048,-.43),(225,.0021,.52),(306,.0022,-.35),(474,.00093,-.18)]:
        a=drift(t,f,.006,.62)
        mix(y,0,osc(a)*g*(.58+lift*.58)*(1+.17*jitter(t,.78)),pan0)
    for start,d,p,g,ratio in [(-.32,11.42,-.34,1,1),(17.33,10.08,.36,.68,.89),(31.68,11.42,-.34,1,1)]:
        u=clk(d);q=u/d
        a=curve(q,0,.86,.09,.72,.215,.65,.34,.99,.52,.91,.68,.53,.87,.34,1,0)
        base=ratio*curve(q,0,381,.14,342,.279,309,.354,320,.49,362,.72,354,.9,305,1.,297)
        for h,v,wide,off in [(1,.011,1.81,0),(2.11,.0077,2.66,.31),(3.29,.003,2.98,.11),(4.23,.00125,3.13,-.52)]:
            wob=.0047*jitter(u,3.08)
            x=resonant(u,base*h*(1+wob),wide,4)
            mix(y,start,v*g*x*a*edge(u,.38,1.3),p+off*.42)
        for f,v in [(155,.009),(244,.008),(625,.0032)]:
            noise(y,start,u,(.4+.63*a)*v*g*np.exp(-((q-.364)/.155)**2)*edge(u),f*.82,f*1.27,.1,.84,3)
    for start,d,g in [(1.08,3.56,.019),(8.85,4.14,.0094),(20.53,5.57,.015),(28.62,2.7,.009)]:
        u=clk(d);a=np.exp(-((u/d-.44)/.237)**2)*edge(u,.34,.43)
        noise(y,start,u,a*g,24,58,.02,.39,3)
        mix(y,start,a*g*.43*osc(36+12*(u/d)+jitter(u,4)*1.3),.16)
    for start,d,p in [(10.1,9.91,-.65),(23.3,6.29,.56)]:
        u=clk(d);a=edge(u,.83,1.32)
        gate=.22+.78*smooth(jitter(u,6)*.85+.47)
        for f,g in [(785,.0021),(1123,.0024),(1663,.0018),(2200,.0011)]:
            a0=curve(u/d,0,1,.37,1.027,.56,.99,.81,1.01,1,.96)+jitter(u,2)*.0065
            srce=resonant(u,a0*f,7.4,3)
            mix(z,start,a*srce*g*gate*(.63+.34*np.sin(u*(1+f*.0016))),p)
        noise(z,start,u,.00155*a*gate,876,2080,p,.71)
    for start,f,shift,p,g,style in [(3.18,2450,.013,-.58,.72,0),(8.61,2431,-.01,.18,.62,1),(15.6,2516,.032,.47,.43,0),(20.92,2338,.0,-.7,.5,3),(26.8,2582,-.028,.61,.47,2)]:
        c=call(f,shift,style);mix(z,start,c*g*np.sqrt([[1-p,1+p]]))
    for off,f,d,p,amp in [(6.92,1036,.13,-.24,.005),(7.21,1011,.15,-.24,.004),(11.97,819,.29,-.32,.011),(12.4,813,.088,-.27,.007),(12.71,814,.066,-.25,.006),(13.18,1189,.31,.42,.009),(13.76,909,.16,.31,.007),(14.61,818,.24,.58,.011),(16.47,1742,.48,.46,.006),(17.34,1694,.63,.12,.005),(18.21,795,.29,-.43,.007),(23.77,1052,.39,.12,.007),(24.59,1000,.17,.08,.006),(29.44,718,.26,-.62,.008),(29.81,1115,.23,-.52,.006)]:
        u=clk(d);a=phase(f*(1+.021*np.exp(-u*32)+.0028*np.sin(u*47)+jitter(u,22)*.0027))
        mix(z,off,amp*(np.sin(a)+.19*np.sin(2*a)+.08*np.sin(3.01*a))*edge(u,.012,.031),p)
    for o,p,v,k in [(5.97,.49,.079,3),(15.02,-.51,.088,1),(18.84,.28,.10,0),(25.46,-.1,.092,2),(30.91,.23,.084,3)]:
        mix(z,o,reply(k)[:,0]*v,p)
    for offset,d,p,f,g in [(1.69,1.31,.64,818,.0033),(6.87,1.25,-.25,994,.0041),(11.3,1.06,.54,1435,.0034),(13.95,2.46,-.28,1181,.0044),(17.1,2.2,-.6,1587,.0046),(23.11,1.44,.56,942,.0036),(29.16,1.8,.34,776,.0032)]:
        u=clk(d);q=u/d
        v=curve(q,0,.96,.14,1.01,.45,1.032,.73,1.0,.91,.997,1,1.08)
        a=phase(v*f*(1+.0021*jitter(u,9)))
        x=(np.sin(a)+.26*np.sin(2*a)+.195*np.sin(1.67*a))*(.63+.29*np.sin(u*31)+.08*jitter(u,8))
        mix(z,offset,g*x*edge(u,.13,d*.36),p)
    y=wrap(filt(y,23,'highpass'))*1.85
    z=wrap(room(z,1.05,.31,580,4030))*2.03
    return y,z
if __name__=='__main__':
    target=OUT
    y,z=cabin()
    wave(target/'hull.wav',y);wave(target/'stations.wav',z);wave(target/'bridge.wav',y+z)
    for k,name in enumerate(['confirm','route','cancel','select']):
        wave(target/(name+'.wav'),reply(k)*1.18)
    wave(target/'scan.wav',call()*1.2)
# watch
def watch():
    seed(8567)
    y=buf(35.25);z=buf(35.25);t=clk(35.25)
    load=.76+.14*np.cos(.43*t)+.07*np.sin(1.355*t)+.043*jitter(t,.75)
    for lo,hi,v,w in [(29,61,.014,.35),(47,71,.012,.37),(81,110,.012,.77),(109,142,.011,.75),(149,190,.012,.68),(197,320,.0067,.89),(392,610,.0033,.79),(615,789,.0018,.85),(841,1230,.0014,.94),(1450,2640,.00059,.93),(3080,5130,.00046,.88)]:
        noise(y,0,t,v*load*(1+.1*jitter(t,.51)),lo,hi,0,w,3)
    for f,v,w,p in [(61,.008,.4,.02),(87,.006,.62,-.19),(118,.007,.82,.25),(171,.012,.86,.17),(201,.0044,1.46,-.46),(259,.0021,2,.37),(316,.002,2,-.25),(737,.0015,1.2,-.33)]:
        h=f*(1+.012*jitter(t,.51)+.011*np.sin(.68*t+f*.012))
        mix(y,0,v*load*resonant(t,h,w,2),p)
    for dt,d,p in [(1,6.47,.31),(9.72,8.78,-.26),(21.27,8.27,.42)]:
        e=clk(d);q=e/d
        a=phase((207+34*np.sin(q*6.28)+32*q-jitter(e,4)*1.3))
        mix(y,dt,.0051*(np.sin(a)+.47*np.sin(1.419*a)+.16*np.sin(3.63*a))*np.sin(q*np.pi)**2,p)
    for dt,p,g,k,f in [(2.56,.22,.73,0,2520),(12.74,-.38,.56,1,2490),(23.87,.09,.68,0,2507)]:
        mix(z,dt,call(f,.012,k)*g*np.sqrt([[1-p,1+p]]))
    for i in range(12):
        dt=1.12+i*2.606+.17*np.sin(i)
        u=clk(.46)
        k=u/.46
        a=phase((768+46*np.cos(i*1.82))*(1+.026*np.sin(u*34)+.013*jitter(u,9)))
        mix(z,dt,.00266*np.sin(a)*(.45+.49*np.cos(u*75))*edge(u,.035,.24),.64*np.sin(i*1.73))
    for off,p,f in [(7.72,.56,1579),(9.03,.3,1348),(16.49,-.22,924),(19.8,-.57,722),(25.18,-.34,1123),(29.44,.48,1288)]:
        u=clk(.48);q=u/.48
        h=phase(f*curve(q,0,1,.46,1.025,.84,.97,1,1.27))
        mix(z,off,.0037*np.sin(h+.15*np.sin(1.43*h))*edge(u,.016,.261),p)
    return wrap(filt(y,23,'highpass'))*1.39,wrap(room(z,.93,.26,270,4900))*2.15
if __name__=='__main__':
    y,z=watch()
    root=OUT
    wave(root/'quiet.wav',y+z)
    wave(root/'quiet-hull.wav',y);wave(root/'quiet-stations.wav',z)
# flight
ENTRY=2.36
EXIT=6.82
def thrum(y,tm,amp=1,p=0,size=1,click=.5):
    t=clk(.73*size);u=t/size
    a=phase((49+70*np.exp(-34*u)+33*np.exp(-6*u))/size)
    s=np.sin(a)+.31*np.sin(1.97*a+.17)+.21*np.sin(3.02*a+.8)
    q=(s+.37*air(t,65/size,147/size)+.19*air(t,180/size,274/size)+.11*air(t,337,651))*np.exp(-u*10)
    q+=click*(.54*air(t,350,947)+.17*air(t,1226,3374))*np.exp(-u*61)
    mix(y,tm,amp*q*edge(t,.0021,.04),p)
    for dt,ratio in [(.014,.49),(.046,.31),(.119,.097)]:
        mix(y,tm+dt*size,amp*q*ratio*edge(t,.0022,.042)*np.exp(-u*16),-p)
def blade(y,tm,duration,g,pan0,pan1,fmax=1350,fmin=169,whistle=1):
    t=clk(duration);x=(t/duration-.356)*7.9;z=x/np.sqrt(1+x*x)
    f=fmin+(fmax-fmin)*(.5-.5*z)
    a=phase(f*(1+.017*jitter(t,25)))
    xpan=pan0+(pan1-pan0)*(.5+.5*z)
    mod=np.sin(1.026*a+.4*jitter(t,32))
    k=(1+x*x)**(-.78)*edge(t,.01,.102*duration)
    s=np.sin(a+1.2*mod+.2*jitter(t,28))+.45*np.sin(2.006*a+.17*mod)
    s+=.21*np.sin(3.06*a+.41*jitter(t,36))+.18*np.sin(4.99*a)
    mix(y,tm,g*whistle*k*s,xpan)
    for lo,hi,v in [(85,182,.75),(205,448,.44),(721,1278,.23),(1740,3030,.12)]:
        noise(y,tm,t,k*g*v,lo,hi,xpan,width=.66)
def tear(y,tm,vol,exit=False):
    for j in range(12):
        d=rng.uniform(.14,.38)
        h=clk(d);q=h/d
        f=rng.uniform(2400,5940)*(1 if exit else .8)
        contour=curve(q,0,.63,.25,.89,.41,1.03,.53,.97,.68,.55,.80,.34,1,.26)
        a=phase(f*contour*(1+.025*jitter(h,42)))
        strike=np.exp(-((q-.51)/.245)**2)*edge(h,.012,.018)
        v=np.sin(a+1.12*np.sin(.349*a+.23*jitter(h,42)))+.21*np.sin(1.66*a)
        mix(y,tm+rng.uniform(-.122,.014),vol*.17*v*strike,rng.uniform(-.86,.88))
    t=clk(.54);q=t/.54
    a=phase(110+309*np.exp(-t*12))
    env0=curve(q,0,0,.18,.14,.32,.67,.45,.87,.51,.23,.55,.54,.8,.1,1,0)
    for lo,hi,g in [(2135,4257,.37),(4760,7540,.42),(7590,12890,.29)]:
        noise(y,tm-.113,t,vol*g*env0*(1+.31*np.sin(a)+.18*jitter(t,80)),lo,hi,.04,.72,3)
def load(y,tm,vol=1):
    thrum(y,tm+.013,.093,-.25,.72,.8)
    thrum(y,tm+.112,.042,.36,.94,.19)
    for dt,p,f,d,g in [(.007,-.22,511,.36,.021),(.1,.42,821,.51,.017),(.185,-.25,404,.56,.011)]:
        t=clk(d);q=t/d
        a=phase(f*(1+.12*np.sin(q*6.1)+.05*q**3))
        mix(y,tm+dt,g*vol*(np.sin(a+.4*np.sin(.43*a))+.29*np.sin(1.67*a))*(.7+.3*np.cos(67*t))*edge(t,.013,.12)*np.exp(-q*2.5),p)
    t=clk(2.251);u=t/t[-1]
    en=curve(u,0,0,.07,.19,.38,.68,.75,.79,.92,1,1,0)
    for i,(lo,hi,g,p) in enumerate([(71,119,.057,-.04),(119,154,.023,.24),(183,365,.023,-.41),(302,577,.026,.39),(592,885,.013,-.56),(1022,1481,.008,.34),(1423,1257,.008,.22),(2095,3112,.006,-.18)]):
        f=curve(u,0,.95*lo,.24,lo,.51,lo+.22*(hi-lo),.78,lo+.38*(hi-lo),1,hi)
        a=phase(f*(1+jitter(t,6)*.0037))
        x=np.sin(a+.15*np.sin(.49*a)+.17*jitter(t,17))+.38*np.sin(2.01*a+.13*jitter(t,9))
        mix(y,tm+.035,vol*x*g*en*(.91+.18*jitter(t,4)),p)
    for lo,hi,v in [(39,64,.047),(115,209,.017),(247,435,.011),(509,805,.009),(1530,2176,.006)]:
        noise(y,tm+.025,t,en*vol*v*(.87+.15*jitter(t,3)),lo,hi,0,.75 if lo>100 else .25)
    for p in [-.6,.6]:
        t=clk(.87);q=t/t[-1]
        f=249+q**2*1380
        a=phase(f*(1+p*.059+.014*jitter(t,57)))
        s=np.sin(a+.64*np.sin(.48*a))+.46*np.sin(1.59*a)+.35*air(t,2250,4900)
        mix(y,tm+1.411,.018*s*q**2*edge(t,.051,.061),p)
def launch():
    seed(54321)
    y=buf(4.39)
    load(y,0)
    t=clk(2.339);u=t/t[-1]
    for lo,hi,level,w in [(27,67,.055,.21),(77,120,.024,.53),(186,298,.011,.65),(1760,3170,.0037,.85),(4650,7815,.0033,.82)]:
        noise(y,0,t,level*(.56+.47*u**1.7)*edge(t,.21,.09)*(1+.085*jitter(t,3.61)),lo,hi,width=w,order=3)
    for offset,h,g,p in [(.48,826,.004,-.27),(1.1,501,.005,.32),(1.4,635,.004,-.57)]:
        u=clk(.84)
        a=phase(h*(1.06+u**1.93*1.38+jitter(u,8)*.009))
        mix(y,offset,g*np.sin(a+.21*np.sin(2.6*a))*edge(u,.21,.16),p)
    y*=env(clk(4.39),0,.86,1.7,.87,2.17,.67,2.34,.16)[:,None]
    hit=ENTRY
    t=clk(.44);u=t/t[-1]
    en=u**1.3*edge(t,.03,.043)
    for lo,hi,v in [(310,592,.026),(1430,2740,.044),(3710,7120,.052),(7740,11520,.032)]:
        noise(y,hit-.413,t,en*v,lo,hi,0,.76)
    t=clk(1.97);u=t/t[-1]
    a=phase(36.2+19*np.exp(-t*3.8)+105*np.exp(-t*30)+4.1*np.sin(13*t)*np.exp(-2*t))
    tone=np.sin(a)+.36*np.sin(2*a-.63)+.193*np.sin(a*3+.13)+.071*np.sin(a*4+.4)
    mix(y,hit,.354*tone*(1-np.exp(-620*t))*np.exp(-t*2.33)*edge(t,.001,.34))
    thrum(y,hit,.137,.03,1.16,.52)
    thrum(y,hit+.113,.104,-.16,.92,.31)
    for lo,hi,g,delay,tail,w in [(27,65,.11,.018,.4,.16),(68,152,.103,.02,.358,.46),(179,337,.076,.019,.37,.7),(275,690,.071,.009,.19,.77),(728,1210,.065,.004,.143,.61),(1260,2227,.065,.017,.152,.65),(2540,4920,.098,.0,.067,.45),(4614,9913,.104,.0,.052,.53)]:
        gain=g*(1-np.exp(-t*770))*np.exp(-t/tail)*edge(t,.0008,.32)
        noise(y,hit+delay,t,gain,lo,hi,width=w)
    tear(y,hit+.023,.083)
    for dt,g in [(.032,.067),(.054,.041),(.087,.043),(.116,.047),(.144,.022),(.195,.016),(.211,.012)]:
        u=clk(.185);e=g*(1+.17*jitter(u,42))*edge(u,.0005,.035)*np.exp(-u*32)
        noise(y,hit+dt,u,e,849,2760,.09,.56)
        noise(y,hit+dt,u,e*.58,5300,10410,-.08,.66)
        noise(y,hit+dt,u,e*1.33,179,490,.14,.72)
    r=clk(.65);q=r/.65
    x=phase(274+430*np.exp(-r*9))
    mix(y,hit-.006,.053*np.sin(x+.86*np.sin(x*.67))*edge(r,.011,.24)*np.exp(-r*6),.05)
    for offset,d,p,scale in [(.008,.16,.08,1),(.071,.217,-.13,.7),(.122,.196,.18,.43)]:
        r=clk(d);q=r/d
        u=phase(48+86*np.exp(-r*29))
        rattle=np.tanh(1.53*(np.sin(u+.4*jitter(r,52))+.44*air(r,97,295)))
        crush=.82*rattle+.3*air(r,274,574)+.15*air(r,546,1722)+.074*air(r,2934,6791)
        gain=scale*.139*np.exp(-q*3.2)*edge(r,.0014,.021)
        mix(y,hit+offset,gain*crush,p)
    r=clk(.65);q=r/.65
    mix(y,hit+.029,.18*osc(39+29*np.exp(-r*12))*np.exp(-r*3.8)*edge(r,.014,.15))
    for f,p in [(2019,-.51),(1515,.22),(1052,.61)]:
        r=clk(1.4);a=phase(f*(1.07-r**1.25*.111+.003*jitter(r,7)))
        mix(y,hit+.06,.011*np.sin(a)*edge(r,.034,.92),p)
    blade(y,hit-.121,.83,.064,-.51,.62,711,115,.46)
    blade(y,hit-.042,1.53,.042,.73,-.44,388,73,.52)
    for hi,lo,g,tm,p in [(3065,405,.022,.01,-.65),(1265,224,.051,.026,.6),(712,301,.024,.048,.21),(572,147,.052,.17,-.23),(352,107,.036,.025,-.1)]:
        t=clk(1.62)
        f=lo+(hi-lo)/(1+(t/.134)**2.1)
        s=resonant(t,f,f*.013,3)
        mix(y,hit+tm,s*g*.72*np.exp(-t*3.6)*edge(t,.041,.17),p)
    direct=room(y,.93,.255,287,4900)
    u=clk(4.39)
    e=curve(u,0,.4,1.86,.38,hit-.091,.31,hit+.117,.53,hit+.59,.54,4.39,.35)
    direct-=filt(direct,315,'highpass',1)*e[:,None]
    r=clk(1.28)
    v=curve(r,0,0,.038,.25,.137,.84,.267,1.,.458,.95,.706,.28,1.28,0)
    e=phase(55.+12*np.exp(-r*3.5)+2.5*np.sin(9*r)+1.6*jitter(r,11))
    mix(direct,hit-.014,v*(.204*np.sin(e)+.055*np.sin(2*e+.33)+.031*np.sin(3.08*e+.7)))
    noise(direct,hit,r,.102*v,40,83,.03,.26)
    noise(direct,hit,r,.056*v,92,218,-.07,.44)
    return direct*edge(u,.005,.35)[:,None]
def under():
    seed(70931)
    y=buf(6.82)
    t=clk(4.59);u=t/4.59
    swell=curve(u,0,0,.14,.68,.31,1.,.51,.65,.64,.93,.75,.71,.86,.4,1,0)
    for lo,hi,g,w in [(31,73,.022,.32),(82,129,.016,.46),(143,310,.019,.79),(337,406,.012,.81),(514,838,.006,.87),(1081,1453,.003,.81),(2207,3605,.00182,.93)]:
        noise(y,2.23,t,g*swell*(1+.19*jitter(t,1.3)),lo,hi,width=w)
    for f,g,w,p in [(54,.071,.7,.04),(105,.026,.92,-.43),(165,.01,2.5,.6),(219,.012,2.4,-.66),(433,.014,3.9,.48),(824,.008,3.2,-.27),(914,.005,4.96,.25)]:
        a=curve(u,0,1.21,.21,.95,.57,1.05,.84,1.28,1,1.13)
        x=resonant(t,f*a,w,3)
        mix(y,2.23,swell*g*x*(.81+.14*jitter(t,2)),p)
    blade(y,2.971,1.58,.023,.8,-.83,602,195,.32)
    blade(y,3.872,1.2,.029,-.73,.76,572,206,.32)
    blade(y,4.12,1.635,.014,-.9,.76,415,93,.19)
    for i in range(96):
        at=rng.uniform(2.83,5.36);v=rng.uniform(.00024,.00174)
        r=clk(rng.uniform(.024,.117));f=rng.uniform(1450,5290)
        ph=phase(f*(.89+.27*np.exp(-r*46)))
        mix(y,at,v*edge(r,.001,.017)*np.exp(-r*37)*(air(r,3210,9400)*.93+.045*np.sin(ph)),rng.uniform(-.88,.88))
    for i,(o,p) in enumerate([(3.32,-.74),(4.18,.78),(4.53,.48),(4.94,-.8)]):
        t=clk(.65);u=t/.65;f=(980+i*190)*(1.3-.83*smooth((u-.19)/.43))
        mix(y,o,.00145*resonant(t,f,59,3)*np.sin(np.pi*u)**3,p)
    return room(y,.9,.29,192,3510)
def arrival():
    seed(628112)
    y=buf(5.36);front=1.11
    thrum(y,.042,.077,-.44,1.02,.15)
    thrum(y,.356,.099,-.27,.82,.41)
    t=clk(1.16)
    noise(y,0,t,.036*curve(t,0,0,.08,.73,.29,.41,.396,.95,.6,.47,.99,.21,1.16,0),37,74,-.24,.36)
    mix(y,0,.058*osc(71.+6.7*t)*t**2*edge(t,.1,.043))
    t=clk(.75);q=t/t[-1]
    mod=curve(t,0,0,.105,.44,.164,.76,.23,.92,.301,.84,.335,.66,.408,1,.467,.23,.58,.14,.75,0)
    for i,(f,g) in enumerate([(450,.038),(905,.036),(1502,.036),(2314,.031),(3440,.022)]):
        h=f*curve(q,0,.835,.22,.974,.41,.988,.48,1.148,.531,.933,.578,.689,.667,.318,.851,.24,1,.191)
        a=phase(h*(1+.006*jitter(t,21)))
        x=np.sin(a+.62*np.sin(.55*a+.2*jitter(t,32)))+.27*np.sin(1.926*a)
        mix(y,front-.13,g*x*mod,curve(q,0,-.6,.22,-.34,.67,.69,1,.56))
    for tt,amp in [(.081,.77),(.401,1)]:
        for i in range(11):
            d=rng.uniform(.035,.192);a=clk(d);p=rng.uniform(-.73,.18)
            f=rng.uniform(196,572)
            delay=rng.uniform(0,.2)**1.14
            w=air(a,f,2.6*f)*.46+air(a,85,187)*.55+.13*air(a,1230,2360)
            mix(y,tt+delay,w*edge(a,.001,.016)*np.exp(-a*29)*amp*.025*np.exp(-delay*10),p)
    for tm,amp in [(.02,.85),(.35,1.14)]:
        for dt,vol in [(0,1),(.022,.7),(.066,.58),(.13,.34),(.201,.24),(.284,.14),(.423,.061)]:
            u=clk(.157);a=phase(106*np.exp(-u*8)+81+26*jitter(u,58))
            g=amp*vol*edge(u,.002,.052)*np.exp(-u*28)
            x=.049*np.tanh(1.92*np.sin(a)+.77*air(u,164,675))+.013*air(u,800,1621)+.0034*air(u,1500,4511)
            mix(y,tm+dt,x*g,-.28+.23*np.sin(dt*130))
    tear(y,front+.179,.154,True)
    blade(y,front+.061,.677,.108,-.67,.75,1465,133,.88)
    e=clk(2.74);v=curve(e,0,0,.24,.71,.43,.89,.544,.7,.78,.92,1.28,.42,2.36,.08,2.74,0)
    noise(y,front+.078,e,.015*v,1072,3144,.16,.69,3)
    noise(y,front+.078,e,.012*v,431,1204,-.09,.78)
    for f,p in [(543,.34),(1062,-.43),(1453,.64)]:
        u=curve(e,0,1,.32,.896,.73,.78,1.58,.51,2.74,.462)*f
        mix(y,front+.11,v*.013*resonant(e,u,9.6,4),p)
    t=clk(3.89)
    m=curve(t,0,0,.02,.43,.1,.88,.25,.86,.31,.65,.48,.79,.7,.99,1.06,.69,1.86,.31,2.67,.17,3.4,.095,3.89,0)
    for f0,rel,g,p,bw in [(424,.73,.018,.21,2.6),(813,.835,.019,-.24,4),(1572,.735,.018,-.23,5.3),(2081,.69,.031,.31,7.8),(2599,.72,.02,-.21,6.4),(3240,.755,.009,.45,6.7),(4160,.71,.011,-.45,6.4),(5255,.72,.005,.11,10.1)]:
        h=f0*curve(t,0,1.021,.22,1.01,.56,.991,1.12,.953,1.74,.909,3.11,rel+.035,3.89,rel)
        a=resonant(t,h,bw,4)
        mix(y,front-.061,g*m*a*(.92+.18*jitter(t,5.2)),p+.19*np.sin(t*2.18))
    t=clk(4.19)
    a=phase(curve(t,0,86,.25,77,.53,72.6,1.21,66.2,2.42,59.6,3.33,51,4.19,46)+.39*jitter(t,2))
    v=curve(t,0,0,.09,.37,.311,.64,.47,.56,.74,.37,1.5,.46,2.21,.87,2.55,.93,3.47,.46,3.95,.16,4.19,0)
    x=np.sin(a)+.26*np.sin(2.02*a+.11)+.087*np.sin(3.02*a+.17)
    mix(y,front-.043,.249*x*v)
    h=curve(t,0,129,.343,143,.45,163,.87,189,1.44,243,2.2,277,3.05,284,4.19,299)
    v=curve(t,0,0,.22,.13,.37,.48,.6,.72,1.41,.68,1.91,.9,2.2,1,2.64,.61,3.87,.21,4.19,0)
    for k,(r,g,w,p) in enumerate([(1,.061,5.4,-.39),(1.02,.039,4.3,.64),(1.997,.022,7.9,.14),(2.876,.0131,7.5,-.26),(3.92,.007,2.5,.37)]):
        x=resonant(t,r*h,w,4)
        mix(y,front-.044,x*g*v*(.95+.15*jitter(t,2)),p)
    for lo,hi,g,wait,att,tail,w in [(32,63,.065,.19,.083,.75,.23),(67,121,.064,.057,.162,.68,.35),(116,260,.077,.109,.157,.86,.76),(282,640,.038,.151,.134,.49,.69),(726,1355,.031,.135,.19,.34,.73),(1740,3108,.039,-.048,.123,.38,.75),(3472,5010,.048,-.007,.041,.24,.74),(5073,9242,.024,-.023,.065,.19,.57)]:
        e=(1-np.exp(-t/att))*np.exp(-t/tail)*(1+.17*jitter(t,11))
        noise(y,front+wait,t,g*e,lo,hi,.34*np.tanh((t-.38)*4),w,3)
    thrum(y,front+.247,.168,.11,1.14,.08)
    thrum(y,front+.426,.071,.23,.79,.25)
    r=clk(3.86);w=curve(r,0,0,.258,.65,.362,1,.46,.82,.995,.44,1.312,.62,2.43,.31,3.87,0)*edge(r,.003,.27)
    noise(y,front+.067,r,w*.082,38,83,.085,.33,3)
    noise(y,front+.067,r,w*.066,122,225,.21,.77,3)
    noise(y,front+.067,r,w*.026,273,534,.24,.92,3)
    noise(y,front+.067,r,w*.014,714,1220,-.21,.84,3)
    a=phase(63+52*np.exp(-r*6)+10*jitter(r,6))
    growl=np.tanh(2.31*np.sin(a+.5*jitter(r,21))+.67*air(r,94,143))
    mix(y,front+.08,w*.084*growl,.32)
    t=clk(5.36)
    rough=room(y,1.08,.29,252,5100)
    rough-=.49*filt(rough,3885,'highpass',1)
    x=clk(1.21);q=x/x[-1]
    e=curve(x,0,0,.041,.55,.1,.69,.28,.37,.38,1,.48,.74,.58,.22,.756,.28,.964,.4,1.21,0)
    noise(rough,0,x,e*.066,44,115,-.37,.79,3)
    noise(rough,0,x,e*.028,99,164,-.3,.91,3)
    for tm,g in [(.512,.027),(.643,.014),(.712,.007),(.866,.013),(.963,.023)]:
        r=clk(.086);z=air(r,175,650)+.42*air(r,784,1560)
        mix(rough,tm,g*z*np.exp(-r*51)*edge(r,.001,.01),-.31)
    r=clk(3.845)
    e=curve(r,0,0,.11,.54,.27,.51,.451,1,.78,.96,1.125,.84,1.63,.68,2.59,.17,3.845,0)
    noise(rough,front-.036,r,.067*e,85,142,.14,.94,4)
    noise(rough,front-.036,r,.037*e,162,253,.17,.86,3)
    noise(rough,front-.036,r,.016*e,1795,2479,.013,.92,3)
    noise(rough,front-.036,r,.0081*e,2724,3480,.18,.95,3)
    mix(rough,front-.036,.029*e*resonant(r,119+54*smooth(r*.74),5.4,3),.24)
    x=curve(t,0,-.43,front,-.59,front+.158,-.36,front+.47,.21,front+.89,.38,front+1.4,.13,front+2.,.06,5.36,0)
    rough*=np.sqrt(np.stack([1-x,1+x],axis=1))
    mid=rough.mean(axis=1,keepdims=True)
    rough=mid+1.21*(rough-mid)
    rough*=curve(t,0,1.06,front,1.16,front+.36,.88,front+.91,1.08,front+1.68,1.0,front+2.29,.90,5.36,.88)[:,None]
    return rough*edge(t,.005,.33)[:,None]
def jump():
    a=launch();b=under();c=arrival()
    t=clk(9.24)
    y=buf(9.24)
    mix(y,0,a)
    b*=curve(clk(6.82),0,1,5.10,1,5.49,.085,5.86,.24,6.66,.19,6.82,0)[:,None]
    mix(y,0,b)
    mix(y,EXIT-1.11,c)
    gate=curve(t,0,1,EXIT+1.22,1,EXIT+1.82,.84,EXIT+2.09,.22,EXIT+2.35,0)
    y*=gate[:,None]
    thrum(y,EXIT+1.755,.032,.28,.89,.18)
    return master(y,1.12),master(a,1.12),master(b,1.12),master(c,1.12)
if __name__=='__main__':
    root=OUT
    for name,x in zip(('warp','launch','transit','arrival'),jump()):wave(root/(name+'.wav'),x)
# show
import wave as wav
root=OUT
def get(name):
    with wav.open(str(root/(name+'.wav'))) as f:
        assert (f.getsampwidth(),f.getframerate(),f.getnchannels())==(3,sr,2)
        b=np.frombuffer(f.readframes(f.getnframes()),dtype=np.uint8).reshape(-1,3)
    u=np.zeros((len(b),4),np.uint8);u[:,1:]=b
    return u.view('<i4').reshape(-1,2).astype(float)/2147483648.
def chirp():
    seed(98)
    y=buf(1.54)
    for o,d,f,p,g in [(0,.048,948,-.17,.04),(.079,.037,1381,-.04,.032),(.136,.16,1733,.12,.019)]:
        t=clk(d);h=phase(f*(1+.028*np.exp(-t*82)+.01*np.sin(tau*13*t)))
        s=np.sin(h)+.23*np.sin(1.36*h)+.17*np.sin(2.51*h)
        mix(y,o,g*edge(t,.003,.013)*s,p)
        u=clk(.081);mix(y,o,.023*air(u,316,2085)*edge(u,.001,.017)*np.exp(-u*102),p)
    t=clk(.616);q=t/.616
    f=curve(q,0,590,.12,612,.22,829,.36,801,.58,1117,.74,1256,.94,1746,1,1762)
    a=phase(f*(1+.027*np.sin(t*72)+.006*jitter(t,30)))
    s=np.sin(a+.37*np.sin(a*1.59))+.18*np.sin(a*.5)+.11*np.sin(2.014*a)
    mix(y,.094,.034*s*(.72+.18*np.sin(t*97))*edge(t,.069,.162),q*.63-.3)
    noise(y,.111,t,.0067*edge(t,.07,.19),742,1512,.12,.67)
    return room(y,.81,.26,425,3602)
def vent():
    seed(586)
    y=buf(1.92)
    t=clk(1.2);q=t/1.2
    a=phase(81+228*np.exp(-t*4.57)+18*np.exp(-((t-.19)/.09)**2))
    mix(y,.012,.059*np.sin(a+.36*np.sin(2.68*a))*np.exp(-t*3.2)*edge(t,.035,.16),.03)
    for f,g in [(116,.074),(330,.029),(715,.018),(1785,.013),(3560,.009)]:
        noise(y,.01,t,g*edge(t,.029,.19)*np.exp(-t*3.7),.58*f,1.41*f,.1,.47)
    for off in (0,.352):
        t=clk(.33)
        mix(y,off,(.081*air(t,174,402)+.012*air(t,1726,3046))*np.exp(-52*t)*edge(t,.00061,.02),.2)
    return room(y)
def films():
    wave(root/'engage.wav',chirp())
    wave(root/'abort.wav',vent())
    transit=get('warp');c=clk(9.24)
    bed=get('hull')[n(2):n(11.24)]
    g=curve(c,0,.72,1.57,.30,2.28,.07,2.53,.18,4.83,.46,5.45,.059,6.73,.073,7.49,.095,8.44,.34,9.24,.63)
    film=.92*transit+bed*(g*edge(c,.14,.18))[:,None]
    wave(root/'window.wav',film)
    d=28.;t=clk(d);start=8.8
    x=get('bridge')[:len(t)]
    b=np.roll(get('quiet'),n(8.7),axis=0)[:len(t)]
    u=smooth((t-start-2.3)/4.15)*np.pi*.5
    q=x*np.cos(u[:,None])+b*np.sin(u[:,None])
    bed=curve(t,0,.89,7.92,.96,9.21,.72,10.73,.18,11.19,.055,12.62,.35,13.91,.32,14.25,.052,15.41,.055,16.9,.18,18.24,1.,27.26,1.,28,0)
    y=q*(bed*edge(t,.34,.78))[:,None]
    for tm,name,g in [(1.18,'select',.63),(5.793,'route',.63),(6.818,'confirm',.67),(7.796,'engage',1.01),(19.66,'select',.74),(24.15,'confirm',.68)]:mix(y,tm,g*get(name))
    mix(y,start,transit*.84)
    wave(root/'listening-test.wav',y)
if __name__=='__main__':films()
