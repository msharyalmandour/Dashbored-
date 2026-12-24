import { useEffect, useRef } from "react";
import { shade } from "../../lib/shade";
import { isEn } from "../../lib/i18n";

/* كرة الأماني: حرير من نور يلف داخل كرة زجاج، والغبار ينسحب لها. pulse يزيد = وصلها شي وتوهّجت.
   at = مكانها من بداية السطر ومن فوق (٠–١) */
const FS = `uniform float k;uniform vec2 at;uniform float R;
float sf(vec2 p){return ns(p)*.62+ns(p*2.03+4.7)*.28+ns(p*4.1+9.2)*.10;}
void main(){vec2 q=(gl_FragCoord.xy-at*r)/min(r.x,r.y);float d=length(q);float R2=R*(1.+.03*sin(t*1.3)+k*.10);vec3 col=mix(c[0],c[1],.10);
col+=c[1]*.75*exp(-d*2.6)+c[2]*(.30+.5*k)*exp(-max(0.,d-R2)*7.);
float an=atan(q.y,q.x);vec2 dr=q/max(d,1e-4);float ry=ns(dr*2.2+t*.10)*ns(dr*4.6-t*.08);col+=c[4]*ry*.45*(.6+k)*exp(-max(0.,d-R2)*3.2)*smoothstep(R2*.9,R2*1.2,d);
if(d<R2){float z=sqrt(max(0.,1.-d*d/(R2*R2)));vec2 s=q/R2;float tw=(1.-d/R2)*.9+t*.12;s=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*s;vec2 w1=vec2(sf(s*.95+t*.16),sf(s*.95-t*.13+5.));vec2 w2=vec2(sf(s*.9+w1*1.9+1.7),sf(s*.9+w1*1.9+8.3-t*.12));float f=sf(s*.8+w2*2.3);
float si=pow(max(0.,1.-abs(f-.52)*3.4),3.);vec3 b=mix(mix(c[0],c[1],.8),c[2],smoothstep(.22,.62,f+s.y*-.18));b=mix(b,c[4],smoothstep(.46,.80,w2.x)*.75);b=mix(b,c[5],smoothstep(.56,.90,w2.y)*.8);b+=c[4]*si*.28;b+=c[5]*k*exp(-d/R2*3.)*1.1;
float fr=pow(1.-z,2.6);b=b*(.35+.85*z)+c[4]*fr*.9;vec2 hl=q/R2-vec2(-.36,.46);b+=c[5]*.55*exp(-dot(hl*vec2(1.,2.1),hl*vec2(1.,2.1))*16.);col=mix(col,b,smoothstep(R2,R2-.008,d));}
float du=0.;for(int i=0;i<3;i++){float fi=float(i);float n=26.+fi*17.;float A=an/6.2832+.5+t*.006*(1.+fi)+.05*sin(d*6.);float id=floor(A*n);float hh=h1(vec2(id,fi+4.));float z=fract(hh*7.+t*(.05+.05*hh));float rr=mix(1.25,R2*.9,z*z);vec2 pd=vec2((fract(A*n)-.5)/n*6.2832*d,d-rr);du+=step(.4,hh)*smoothstep(.0055*(.6+hh),.0,length(pd))*smoothstep(0.,.25,z);}
col+=du*mix(c[4],c[5],.6);
col+=(h1(gl_FragCoord.xy+t)-.5)*.014;gl_FragColor=vec4(col,1.);}`;

export default function WishOrb({ pulse, at, size = 0.3, className = "" }: { pulse: number; at: [number, number]; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hit = useRef(0);
  const place = useRef({ at, size });
  place.current = { at, size };
  useEffect(() => {
    if (pulse) hit.current = 1;
  }, [pulse]);
  useEffect(() => {
    let k = 0;
    const stop = shade(ref.current!, FS, (dt) => {
      k += (hit.current - k) * Math.min(1, dt * 9);
      hit.current *= Math.exp(-dt * 1.9);
      const p = place.current;
      return { k, R: p.size, at: [isEn ? p.at[0] : 1 - p.at[0], 1 - p.at[1]] };
    }, 900);
    return () => stop?.();
  }, []);
  return <canvas ref={ref} className={className} aria-hidden />;
}
