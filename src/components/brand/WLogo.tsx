import { useEffect, useState } from "react";
import PixelWesy from "./PixelWesy";

/* شعار Wesync: WE / SYNC (هوية ٢٠٢٦-١٢-١٦، ملفات المالك في public/brand/).
   ما نرسم الشعار بالكود: نعرض ملفات المالك نفسها كـ mask بلون واحد (wesync-part-we.svg + wesync-part-sync.svg،
   نفس مسارات wesync-logo-black.svg مقسومة سطرين عشان الحركة).
   - tile (cream/ember/ink): أيقونة التطبيق = تدرّج ويسنك وWE / SYNC بالأسود.
   - bare: الشعار بلون النص (currentColor). تحت ٢٤ بكسل ارتفاع: WE لحالها (قاعدة أصغر حجم).
   الحالات:
   - idle: ثابت.
   - loading: WE وSYNC يتحركون عكس بعض ويرجعون يتقابلون (حلقة). بديل كل مؤشرات التحميل.
   - sync: WE تدخل من جهة وSYNC من الثانية ويتلاقون مرة وحدة (لحظات النجاح الكبيرة). */

/** @deprecated الموجة القديمة (شعار W). باقية لصفحة AiChat غير المستخدمة بس. لا تستخدمونها بواجهة جديدة. */
export const WAVE = "M22 70 C 44 70 42 138 64 138 C 86 138 84 86 100 86 C 116 86 114 138 136 138 C 158 138 156 70 178 70";

/** ألوان الشعار المسموحة (CLAUDE.md / AGENTS.md §5): أسود، أبيض، أزرق ويسنك */
export const W_INK = "#050608";
export const W_CREAM = "#FFFFFF";
export const W_BLUE = "#2F6BFF";

/** نسبة الشعار (عرض ÷ ارتفاع) من ملف المالك: 3814 × 3670 */
export const MARK_RATIO = 3814 / 3670;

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

  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const stateCls = state === "loading" ? "wl-loading" : state === "sync" ? "wl-sync" : "";

  if (tone === "bare") {
    const h = Math.round(s / MARK_RATIO);
    // قاعدة أصغر حجم: تحت ٢٤ بكسل نكتفي بـ WE
    if (h < 24 && state === "idle")
      return <span key={`w${run}`} className={["wl wl-we-only", className].filter(Boolean).join(" ")} style={{ width: s, height: Math.round(s * 0.79) }} {...a11y} />;
    return (
      <span key={`b${run}`} className={["wl wl-mark", stateCls, className].filter(Boolean).join(" ")} style={{ width: s, height: h }} {...a11y}>
        <i className="wl-p-we" />
        <i className="wl-p-sync" />
      </span>
    );
  }
  // الشعار = ويسي نفسه: يغمز ويهدأ، ويتلفّت وقت التحميل، ويحتفل مع النجاح
  return <PixelWesy key={`t${run}`} head={state !== "sync"} size={s} act={state === "loading" ? "look" : state === "sync" ? "cheer" : "idle"} loop={state === "loading"} rounds={1} label={label} className={className} />;
}

/** مؤشر التحميل الموحّد (بدل كل الدوّارات): WE / SYNC بلون النص، بحالة loading */
export function WSpin({ size = 20, className, label }: { size?: number; className?: string; label?: string }) {
  return <WLogo tone="bare" state="loading" size={Math.max(24, Math.round(size * 1.5))} className={className} label={label} />;
}
