import { useEffect, useState, type ReactNode } from "react";
import { FileText, Library } from "lucide-react";
import { tr } from "../../lib/i18n";

/* انتظارات طويلة فعلًا (20-30 ثانية) — كل وحدة تقول وش يصير الحين */

/** طبقات تنساب ببطء، والجملة فوقها */
export function TopoWait({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="tw" role="status">
      <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <path fill="#12264A" d="M-40 60C40-60 260-50 430 20S480 240 330 290 60 300-30 230-90 140-40 60z" />
        <path fill="#1B3B73" d="M60 20C170-60 360-20 420 70S360 250 250 230 190 170 120 190 -20 100 60 20z" />
        <path fill="#28569F" d="M170 0C270-40 410 10 400 100S300 180 240 170 90 50 170 0z" />
        <path fill="#3F78CC" d="M250 20C320-10 390 40 370 90S270 130 240 100 200 40 250 20z" />
      </svg>
      <p>{children}</p>
      {sub && <small>{sub}</small>}
    </div>
  );
}

/** كرتين يدورون حول بعض ويندمجون: موضوعكم + الدراسات */
export function MergeWait({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mw" role="status">
      <div aria-hidden>
        <span><FileText size={34} /></span>
        <span><Library size={34} /></span>
      </div>
      <b>{title}</b>
      <small>{sub}</small>
    </div>
  );
}

/** إبهام بمربعات، وأربع خانات تنتلي وراه */
export function ThumbWait({ done = false, children }: { done?: boolean; children: ReactNode }) {
  return (
    <div className={done ? "th done" : "th"} role="status">
      <p>{children}</p>
      <div aria-hidden>
        <i /><i /><i /><i />
        <svg viewBox="0 0 170 180">
          <defs>
            <pattern id="th-p" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(12) skewX(-6)">
              <path d="M0 0h20v20H0z" fill="#A9CBF7" /><path d="M0 0h10v10H0zM10 10h10v10H10z" fill="#5B8FD6" />
            </pattern>
            <linearGradient id="th-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0B2148" stopOpacity=".4" /></linearGradient>
          </defs>
          {["url(#th-p)", "url(#th-s)"].map((f) => (
            <g key={f} fill={f} stroke={f === "url(#th-p)" ? "#2B5796" : "none"} strokeWidth="2" strokeLinejoin="round">
              <path d="M118 82h34c10 0 14 6 14 14v56c0 9-5 14-14 14h-34z" />
              <path d="M62 74c10-14 14-30 12-52-1-12 6-19 15-18 12 1 17 14 16 30-1 14-4 24-6 34 12 2 22 8 24 20v58c0 14-10 22-24 22H56c-26 0-38-10-38-22 0-6 3-11 8-13-10-3-15-9-15-17s5-14 13-16c-7-3-10-9-10-15 0-9 7-15 16-16-2-3-3-6-3-9 0-8 7-13 16-13 7 0 13 2 19 7z" />
            </g>
          ))}
          <path d="M30 102h40M26 133h42M38 72c10 0 20 2 26 8" fill="none" stroke="#2B5796" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

/** لو الصفحة تأخرت: غيمة صغيرة تنط فوق الاسم */
export function SlowMascot() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 1200);
    return () => clearTimeout(t);
  }, []);
  if (!on) return null;
  return (
    <div className="sm-c">
      <svg viewBox="0 0 80 76" aria-hidden>
        <path d="M40 4c9 0 15 5 17 11 9 0 17 7 17 16 0 4-1 7-3 10 3 9-3 20-14 21-3 6-10 10-17 10s-14-4-17-10C12 61 6 50 9 41c-2-3-3-6-3-10 0-9 8-16 17-16 2-6 8-11 17-11z" fill="#F3F8FF" />
        <path d="M9 41c16 10 46 10 62 0 3 9-3 20-14 21-3 6-10 10-17 10s-14-4-17-10C12 61 6 50 9 41z" fill="#A9CBF7" />
        <g fill="#0B1430"><ellipse cx="30" cy="35" rx="6" ry="9" /><ellipse cx="50" cy="35" rx="6" ry="9" /></g>
        <g fill="#fff"><circle cx="32" cy="31" r="2.4" /><circle cx="52" cy="31" r="2.4" /></g>
      </svg>
      <b dir="ltr">Wesync</b>
      <small>{tr("النت بطيء شوي، ثواني وتفتح.")}</small>
    </div>
  );
}

/** كوكب ألوانه تتحرك جواه: بحث طويل، وتقدرون تطلعون وننبّهكم */
export function PlanetWait({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="pw" role="status">
      <span aria-hidden><i /><i /><i /></span>
      <b>{title}</b>
      <small>{sub}</small>
    </div>
  );
}
