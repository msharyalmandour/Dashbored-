import { useEffect, useRef } from "react";
import { shade } from "../../lib/shade";

/* علبة هدية فخمة مرسومة بالضوء: كحلي لامع، شريط ساتان أزرق وفيونكة، وأرضية تعكسها.
   open يفتحها: الغطا يطلع والنور يطلع من داخل. */
const FS = `uniform float o,a;
mat2 ro(float x){float s=sin(x),k=cos(x);return mat2(k,-s,s,k);}
float bx(vec3 p,vec3 b,float q){vec3 d=abs(p)-b+q;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-q;}
vec3 lid(vec3 p){float z=clamp(o,0.,1.);p-=vec3(-.98*o,.62+o*.10+sin(z*3.1416)*.55,-.12*o);p.xy=ro(o*.95)*p.xy;return p;}
float loopy(vec3 p){p.x=abs(p.x);p-=vec3(.30,.25,0.);p.xy=ro(.55)*p.xy;p.x*=.72;float d=length(p.xy)-.19;return (length(max(abs(vec2(d,p.z))-vec2(.008,.085),0.))-.014)*.8;}
vec2 mp(vec3 p){vec2 h=vec2(p.y+.62,3.);float b=bx(p,vec3(.68,.60,.68),.045);if(o>.01){b=max(b,-bx(p-vec3(0.,.2,0.),vec3(.62,.62,.62),.02));}
if(b<h.x)h=vec2(b,1.);float rb=min(bx(p,vec3(.135,.606,.688),.02),bx(p,vec3(.688,.606,.135),.02));if(o>.01)rb=max(rb,-bx(p-vec3(0.,.2,0.),vec3(.62,.62,.62),.02));if(rb<h.x)h=vec2(rb,2.);
vec3 l=lid(p);float d=bx(l-vec3(0.,.02,0.),vec3(.74,.125,.74),.04);if(d<h.x)h=vec2(d,1.);
float r2=min(bx(l-vec3(0.,.02,0.),vec3(.14,.132,.748),.02),bx(l-vec3(0.,.02,0.),vec3(.748,.132,.14),.02));vec3 kb=l-vec3(0.,.13,0.);vec3 kc=kb;kc.xz=ro(.5)*kc.xz;
r2=min(r2,loopy(kc));vec3 kd=kb;kd.xz=ro(-.75)*kd.xz;kd.y*=1.12;r2=min(r2,loopy(kd*1.12)/1.12);r2=min(r2,bx(kb-vec3(0.,.10,0.),vec3(.085,.075,.085),.05));if(r2<h.x)h=vec2(r2,2.);return h;}
vec3 nr(vec3 p){vec2 e=vec2(.0016,0.);float d=mp(p).x;return normalize(vec3(mp(p+e.xyy).x-d,mp(p+e.yxy).x-d,mp(p+e.yyx).x-d));}
float env(vec3 d){float s=smoothstep(.55,.85,d.y)*.8;s+=smoothstep(.10,.0,abs(d.x*.8+d.z*.25-.55))*smoothstep(-.2,.3,d.y)*1.6;s+=smoothstep(.06,.0,abs(d.x+.72))*smoothstep(-.3,.2,d.y)*1.1;return s;}
vec3 sh(vec3 p,vec3 d,float id,out float refl){vec3 n=nr(p);vec3 rf=reflect(d,n);float fr=pow(1.-max(0.,dot(n,-d)),4.);float df=max(0.,dot(n,normalize(vec3(.5,.9,-.65))));float e=env(rf);refl=.0;vec3 k;
if(id<1.5){k=mix(c[0],c[1],.62)*(.22+df*.75)+mix(c[4],c[5],.4)*e*(.16+.7*fr);}
else if(id<2.5){float sa=pow(max(0.,dot(n,normalize(vec3(.3,.8,-.7)))),6.);k=c[2]*(.30+df*.78)+c[4]*(e*.30+sa*.42)+c[5]*pow(sa,4.)*.35;}
else{k=vec3(0.);refl=.34;}
vec3 l=vec3(0.,.5+o*.3,0.)-p;float ld=length(l);if(id<2.5)k+=o*mix(c[4],c[5],.6)*max(0.,dot(n,l/ld))*.85/(1.+ld*ld*1.6);return k;}
float mc(vec3 ro3,vec3 d,out float id){float s=0.;id=0.;for(int i=0;i<76;i++){vec2 h=mp(ro3+d*s);if(h.x<.0012*s){id=h.y;return s;}s+=h.x*.9;if(s>9.)break;}return -1.;}
void main(){vec2 u=(gl_FragCoord.xy*2.-r)/min(r.x,r.y*.92);u.y+=.02+o*.06;float A=.62+.22*sin(t*.42)+a;vec3 ca=vec3(0.,1.28,-4.7);ca.xz=ro(A)*ca.xz;vec3 ta=vec3(0.,.22+o*.12,0.);vec3 f=normalize(ta-ca),x=normalize(cross(vec3(0.,1.,0.),f)),y=cross(f,x);
vec3 d=normalize(f*(2.75-o*.35)+x*u.x+y*u.y);float id;float s=mc(ca,d,id);vec3 col=vec3(0.);float al=0.;
if(s>0.){vec3 p=ca+d*s;float rf;col=sh(p,d,id,rf);if(id>2.5){float R=length(p.xz);vec3 n=vec3(0.,1.,0.);vec3 q=reflect(d,n);float i2;float s2=mc(p+n*.01,q,i2);vec3 b=vec3(0.);if(s2>0.&&i2<2.5){float z;b=sh(p+q*s2,q,i2,z)*.42*exp(-s2*.55);}
float ao=smoothstep(.55,1.25,length(max(abs(p.xz)-.5,0.))+.5);float po=exp(-R*R*.30);col=b+mix(c[1],c[2],.35)*po*.42*ao;al=clamp(max(max(col.r,col.g),col.b)*1.3,0.,1.)*smoothstep(4.2,1.6,R);col*=smoothstep(4.2,1.6,R);}
else al=1.;}
float g=o*exp(-pow(abs(u.x)/(.34+max(0.,u.y+.1)*.42),2.))*smoothstep(-.25,.15,u.y)*smoothstep(1.7,.0,u.y)*(id>1.5&&id<2.5||id>.5&&id<1.5&&u.y>.4?.25:1.);
g*=.8+.35*fb(vec2(u.x*3.,u.y*2.-t*.5));vec3 gc=mix(c[3],c[5],g*.75)*g*.95;col+=gc;al=max(al,clamp(g,0.,1.));
float du=0.;for(int i=0;i<2;i++){float fi=float(i);vec2 k=u*(5.+fi*4.);k.y-=t*(.35+fi*.2);vec2 ii=floor(k);float hh=h1(ii+fi*9.);vec2 of=fract(k)-.5-(vec2(h1(ii+2.),h1(ii+4.))-.5)*.6;du+=step(.72,hh)*smoothstep(.10*hh,.0,length(of))*(.5+.5*sin(t*2.+hh*40.));}
du*=smoothstep(-.3,.3,u.y)*smoothstep(1.3,.4,abs(u.x))*(.25+o);col+=du*c[5]*.9;al=max(al,clamp(du,0.,1.));
vec2 e=gl_FragCoord.xy/r;float ed=smoothstep(0.,.10,e.y)*smoothstep(1.,.80,e.y)*smoothstep(0.,.06,e.x)*smoothstep(1.,.94,e.x);col=pow(col,vec3(.92))*ed;al*=ed;gl_FragColor=vec4(col,al);}`;

export default function LuxGift({ open, className = "" }: { open: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef(open);
  want.current = open;
  useEffect(() => {
    let v = 0;
    let o = 0;
    let turn = -1.5;
    const stop = shade(ref.current!, FS, (dt) => {
      // زنبرك: الغطا يطلع ويهتز شوي قبل ما يستقر
      v += ((want.current ? 1 : 0) - o) * dt * 26 - v * dt * 6;
      o = Math.max(0, o + v * dt);
      if (dt === 0) o = want.current ? 1 : 0;
      turn += (0 - turn) * Math.min(1, dt * 2.4);
      return { o, a: turn };
    }, 560);
    return () => stop?.();
  }, []);
  return <canvas ref={ref} className={`lg ${className}`} aria-hidden />;
}
