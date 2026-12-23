import { useEffect, useState } from "react";
import { calm } from "./pixels";

/* شعار Wesync = حرف W بالموجة (اختيار المالك ٢٠٢٦-١٢-٢٢، أرسل صورة الأيقونة). المسار نفسه من public/brand/wesync-w.svg، ما انرسم من جديد.
   ويسي البكسل هو الشخصية الحية (PixelWesy / LiveWesy)، مو الشعار.
   - cream/ember: مربع أبيض وW غامق (زي أيقونة الجوال) · ink: مربع أسود وW أبيض · bare: W بلون النص.
   - loading: موجتين تتباعد وترجع W وحدة (حلقة) · sync: تتقابل مرة وحدة (لحظات النجاح). */

/** مسار الشعار من ملف المالك (إطار 200×200، سماكة 22) */
export const WAVE = "M22 70 C 44 70 42 138 64 138 C 86 138 84 86 100 86 C 116 86 114 138 136 138 C 158 138 156 70 178 70";
export const W_STROKE = 22;
/** نفس الموجة وهي تتنفس: ترتفع من جهة وتنزل من الثانية، وترجع دايمًا للشكل الأصلي وتوقف عليه */
const SWELL = `${WAVE};M22 82 C 44 82 42 126 64 126 C 86 126 84 74 100 74 C 116 74 114 148 136 148 C 158 148 156 62 178 62;M22 62 C 44 62 42 148 64 148 C 86 148 84 96 100 96 C 116 96 114 128 136 128 C 158 128 156 80 178 80;${WAVE};${WAVE}`;

/** ألوان الشعار المسموحة: غامق، أبيض */
export const W_INK = "#0B1019";
export const W_CREAM = "#FFFFFF";

export type WLogoTone = "cream" | "ink" | "ember" | "bare";
export type WLogoState = "idle" | "loading" | "sync";

export default function WLogo({
  size = 32,
  tone = "cream",
  state = "idle",
  playKey,
  label,
  className,
}: {
  size?: number;
  tone?: WLogoTone;
  state?: WLogoState;
  /** غيّروه عشان تعيدون لحظة sync */
  playKey?: string | number;
  /** نص للقارئ الصوتي؛ بدونه الشعار زخرفة */
  label?: string;
  className?: string;
}) {
  const s = Math.max(16, size);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (state === "sync") setRun((n) => n + 1);
  }, [state, playKey]);

  const [alive] = useState(() => !calm());
  const swim = state === "idle" && alive;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const cls = ["wl", state === "loading" && "wl-loading", state === "sync" && "wl-sync", className].filter(Boolean).join(" ");
  const body = (
    <g fill="none" strokeWidth={W_STROKE} strokeLinecap="round" strokeLinejoin="round">
      {state !== "idle" && <path className="wl-b" d={WAVE} />}
      <path className="wl-a" d={WAVE}>
        {swim && <animate attributeName="d" values={SWELL} keyTimes="0;.14;.3;.46;1" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1;.4 0 .2 1;0 0 1 1" dur="4.6s" repeatCount="indefinite" />}
      </path>
      {swim && (
        <path className="wl-g" d={WAVE} pathLength={100}>
          <animate attributeName="d" values={SWELL} keyTimes="0;.14;.3;.46;1" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1;.4 0 .2 1;0 0 1 1" dur="4.6s" repeatCount="indefinite" />
        </path>
      )}
    </g>
  );

  if (tone === "bare")
    return (
      <svg key={`b${run}`} width={s} height={Math.round((s * 90) / 178)} viewBox="11 59 178 90" stroke="currentColor" className={cls} {...a11y}>
        {body}
      </svg>
    );
  const dark = tone === "ink";
  return (
    <svg key={`t${run}`} width={s} height={s} viewBox="0 0 200 200" stroke={dark ? W_CREAM : W_INK} className={cls} {...a11y}>
      <rect width="200" height="200" rx="46" stroke="none" fill={dark ? "#050608" : W_CREAM} />
      <g transform="translate(20 20) scale(.8)">{body}</g>
    </svg>
  );
}

/** مؤشر التحميل الموحّد (بدل كل الدوّارات): الـW بلون النص، بحالة loading */
export function WSpin({ size = 20, className, label }: { size?: number; className?: string; label?: string }) {
  return <WLogo tone="bare" state="loading" size={Math.max(24, Math.round(size * 1.5))} className={className} label={label} />;
}
