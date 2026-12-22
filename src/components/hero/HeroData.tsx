import { useContext, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useCountUp } from "../../hooks/useCountUp";
import { num } from "../v3/WriteHeader";
import { HeroSlots } from "./slot";

/** أرقام الصفحة تنرسم فوق صورتها. الصفحة هي اللي ترسلها، فدايم نفس الرقم اللي تحت */
export function HeroData({ children }: { children: ReactNode }) {
  const { data } = useContext(HeroSlots);
  return data ? createPortal(children, data) : null;
}
/** الزر الأساسي للصفحة، داخل الراس. بدون راس يطلع بمكانه */
export function HeroActs({ children }: { children: ReactNode }) {
  const { acts } = useContext(HeroSlots);
  return acts ? createPortal(children, acts) : <div className="psh-acts">{children}</div>;
}

export function HNum({ n, of, label, unit }: { n: number; of?: number; label: string; unit?: string }) {
  const v = useCountUp(n);
  return (
    <div className="hw">
      <p><b className="num">{num(v)}</b>{unit && <i>{unit}</i>}{of !== undefined && <i className="num">/{num(of)}</i>}</p>
      <span>{label}</span>
      {of !== undefined && of > 0 && <u style={{ "--p": Math.min(1, n / of) } as CSSProperties} aria-hidden />}
    </div>
  );
}

export function HRing({ pct, label }: { pct: number; label: string }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const v = useCountUp(p);
  return (
    <div className="hw hw-ring">
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="27" />
        <circle className="on" cx="32" cy="32" r="27" pathLength="100" strokeDasharray={`${p} 100`} />
      </svg>
      <div><p><b className="num">{num(v)}</b><i>٪</i></p><span>{label}</span></div>
    </div>
  );
}

/** أعمدة صغيرة تطلع وحدة وحدة. `at` = العمود الحالي */
export function HBars({ values, label, at }: { values: number[]; label: string; at?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="hw hw-bars">
      <div aria-hidden>{values.map((v, i) => <s key={i} className={i === at ? "on" : undefined} style={{ "--h": Math.max(0.1, v / max), "--i": i } as CSSProperties} />)}</div>
      <span>{label}</span>
    </div>
  );
}

/** نقاط خلصت / باقي — للأقسام والخطوات */
export function HDots({ done, label }: { done: boolean[]; label: string }) {
  return (
    <div className="hw hw-dots">
      <div aria-hidden>{done.map((d, i) => <s key={i} className={d ? "on" : undefined} style={{ "--i": i } as CSSProperties} />)}</div>
      <span>{label}</span>
    </div>
  );
}
