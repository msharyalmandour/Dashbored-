import { useEffect, useRef } from "react";
import { shade } from "../../lib/shade";
import { isEn } from "../../lib/i18n";

/* سما حية بدون بكسلات: صباح (شمس وغيوم)، غروب (شمس تنزل خلف الكثبان)، ليل (هلال ونجوم وشهاب).
   mood يتغيّر بنعومة، فالليل يقدر يصير صبح قدامهم. warp = النجوم تمر جنبكم. الألوان من tokens.css. */
export type Mood = "night" | "dusk" | "day";
const M: Record<Mood, number> = { night: 0, dusk: 1, day: 2 };

const FS = `uniform float m,w,p,sx,hz,hi;
float stars(vec2 u,float n,float s){vec2 g=u*n,i=floor(g),f=fract(g)-.5;float k=h1(i+s);if(k<.72)return 0.;
vec2 o=(vec2(h1(i+s+7.),h1(i+s+3.))-.5)*.7;float d=length(f-o);float tw=.55+.45*sin(t*(1.+k*3.)+k*60.);
return (smoothstep(.075*k,.0,d)+.18*smoothstep(.32*k,.0,d)*step(.93,k))*tw*(k-.6)*2.4;}
float dune(float x,float s,float a){return a*(.6*sin(x*1.7+s)+.4*sin(x*3.1+s*2.3));}
void main(){vec2 u=gl_FragCoord.xy/r;float as=r.x/r.y;vec2 q=vec2(u.x*as,u.y);
float N=clamp(1.-m,0.,1.),D=clamp(m-1.,0.,1.),G=1.-N-D;
float y=clamp((u.y-hz)/(1.-hz),0.,1.);
vec3 ng=mix(mix(c[1],c[2],.42),mix(c[0],c[1],.62),smoothstep(0.,.42,y));ng=mix(ng,c[0],smoothstep(.35,1.,y)*.82);
vec3 dg=mix(c[5],c[4],smoothstep(0.,.14,y));dg=mix(dg,c[3],smoothstep(.08,.34,y));dg=mix(dg,c[2],smoothstep(.26,.52,y));dg=mix(dg,c[1],smoothstep(.46,.78,y));dg=mix(dg,c[0],smoothstep(.72,1.12,y)*.85);
vec3 bg=mix(c[5],c[4],smoothstep(-.04,.10,y));bg=mix(bg,c[3],smoothstep(.04,.24,y));bg=mix(bg,mix(c[2],c[3],.25),smoothstep(.16,.46,y));bg=mix(bg,mix(c[2],c[1],.42),smoothstep(.42,1.,y));
vec3 col=ng*N+dg*G+bg*D;
vec2 so=vec2(sx*as,mix(mix(hi,hz+.075,1.-N),hi,D));float sd=length(q-so);
float st=(stars(q+t*.002,9.,1.)+stars(q*1.1+t*.0012,17.,5.)*.8+stars(q+t*.0006,31.,9.)*.6);
float band=fb(vec2(q.x*1.2+q.y*1.6,q.y*2.-q.x)*1.6);float mw=exp(-pow((q.y-.62-.35*(q.x-as*.5))*3.2,2.));
col+=N*(st*(1.-w)*smoothstep(.02,.3,y)*c[5]+mw*band*band*mix(c[2],c[4],band)*.34);
col+=G*st*smoothstep(.45,.95,y)*c[5]*.8;
float cy=mod(t,9.);float sh=cy/1.1;if(sh<1.&&N>.1){vec2 a=vec2((.25+.5*h1(vec2(floor(t/9.),2.)))*as,.95);vec2 dir=normalize(vec2(-.86,-.4));vec2 hd=a+dir*sh*.85;vec2 v=q-hd;float al=dot(v,-dir);float pe=length(v+dir*al);
col+=N*(1.-w)*smoothstep(.0035,.0,pe)*smoothstep(.3,.0,al)*step(0.,al)*sin(sh*3.14)*c[5]*1.3;}
if(N>.01){float R=.062;float ds=smoothstep(R+.0035,R-.0035,sd);float bt=smoothstep(R*.98+.004,R*.98-.004,length(q-so-vec2(R*.52,R*.24)));float cr=ds*(1.-bt);
col=mix(col,c[5],cr*N*(1.-w));col+=N*(1.-w)*c[4]*(.30*exp(-sd*7.)+.14*exp(-sd*2.6));}
if(G>.01){float R=.115;float ds=smoothstep(R+.004,R-.004,sd);col=mix(col,c[5],ds*G);col+=G*(c[5]*.55*exp(-sd*5.5)+c[4]*.35*exp(-sd*2.));}
if(D>.01){float R=.07;col+=D*(c[5]*smoothstep(R+.012,R-.004,sd)+c[5]*.5*exp(-sd*6.)+c[4]*.25*exp(-sd*1.8));float an=atan(q.y-so.y,q.x-so.x);col+=D*c[5]*.10*exp(-sd*1.7)*smoothstep(.45,.9,ns(vec2(an*5.,t*.12))) ;}
vec2 cp=vec2(q.x*1.35-t*.012,q.y*2.9);vec2 wp=vec2(fb(cp*1.2+t*.01),fb(cp*1.2+7.));float cl=fb(cp+wp*.75);float li=fb(cp+wp*.75+normalize(so-q)*.16);
float dn=smoothstep(.46,.80,cl)*smoothstep(1.02,.45,y)*smoothstep(-.02,.22,y);float lt=clamp((cl-li)*3.2+.55,0.,1.);
col=mix(col,mix(mix(c[4],c[3],.35),c[5],lt),dn*D*.94);
vec2 sp=vec2(q.x*.75-t*.008,q.y*8.5);float sc=fb(sp+fb(sp*.8)*.8);float sn=smoothstep(.50,.82,sc)*smoothstep(.62,.22,y)*smoothstep(.02,.1,y);
col=mix(col,mix(mix(c[2],c[1],.45),c[5],clamp(exp(-sd*2.1)*1.35,0.,1.)),sn*G*.78);
col+=N*smoothstep(.52,.9,sc)*c[2]*.16*(1.-w)*smoothstep(.7,.2,y);
if(w>.001){vec2 k=(gl_FragCoord.xy-vec2(.5,.56)*r)/r.y;float R=length(k)+1e-4,A=atan(k.y,k.x)/6.2832+.5;float s=0.;
for(int i=0;i<4;i++){float fi=float(i);float n=60.+fi*37.;float id=floor(A*n);float hh=h1(vec2(id,fi+1.));float f=abs(fract(A*n)-.5);float z=fract(hh*9.+p*(.5+hh*.7)-log(R)*-.32);
s+=smoothstep(.36,.0,f*(.35+.5/(R*3.+.2)))*pow(z,14.)*smoothstep(1.,.93,z)*1.4*step(.35,hh)*smoothstep(.03,.34,R);}
col+=w*s*mix(c[3],c[4],.7)*1.6;col+=w*c[2]*.35*exp(-R*5.5);col+=w*c[5]*.3*exp(-R*16.);}
float x=q.x;float b1=hz+.055+dune(x,1.2,.045),b2=hz+.004+dune(x+3.,4.1,.04);float dk=1.-w;
vec3 far=mix(mix(c[1],c[0],.45),mix(c[1],c[2],.35),D);vec3 mid=mix(c[0],c[1],.35+.3*D);
col=mix(col,far+(G*.35+D*.22)*c[4]*smoothstep(.03,.0,b1-u.y),smoothstep(.003,-.003,u.y-b1)*dk);
col=mix(col,mid+(G*.22+N*.05)*c[4]*smoothstep(.02,.0,b2-u.y),smoothstep(.003,-.003,u.y-b2)*dk);
col+=(h1(gl_FragCoord.xy+t)-.5)*.014;gl_FragColor=vec4(col,1.);}`;

export default function Sky({ mood, warp = 0, horizon = 0.2, sun = 0.62, high = 0.56, className = "" }: { mood: Mood; warp?: number; /** ارتفاع الأفق من تحت (٠–١) */ horizon?: number; /** مكان الشمس من بداية السطر (٠–١) */ sun?: number; /** ارتفاع الشمس والهلال */ high?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef({ m: M[mood], w: warp, x: sun });
  want.current = { m: M[mood], w: warp, x: sun };
  useEffect(() => {
    let m = want.current.m;
    let w = want.current.w;
    let p = 0;
    let x = want.current.x;
    const stop = shade(ref.current!, FS, (dt) => {
      m += (want.current.m - m) * Math.min(1, dt * 1.1);
      if (Math.abs(want.current.m - m) < 0.004) m = want.current.m;
      w += (want.current.w - w) * Math.min(1, dt * 2.2);
      x += (want.current.x - x) * Math.min(1, dt * 0.9);
      p += dt * (0.15 + w * 1.5);
      return { m, w: Math.min(1, w), p, sx: isEn ? x : 1 - x, hz: horizon, hi: high };
    }, 980);
    return () => stop?.();
  }, [horizon, high]);
  return <canvas ref={ref} className={`sky ${mood} ${className}`} aria-hidden />;
}
