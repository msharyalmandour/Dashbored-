import PixelWesy from "./PixelWesy";
import type { Act } from "./pixelFrames";
import type { WesyInstance, WesyOutfit, WesyState } from "../../vendor/wesy-real";

/* ويسي بالبكسل بكل مكان. خلّينا نفس الـprops القديمة عشان الأماكن اللي تستخدمه تشتغل بدون تعديل. */

export const WESY_APP = { shemagh: "#EFEDE6", confetti: false, settleAfter: 8000 } as const;

export interface WesyProps {
  state?: WesyState;
  size?: number;
  /** رأسه بس (للأفاتار) */
  head?: boolean;
  formal?: boolean;
  outfit?: WesyOutfit;
  /** 0 · 2 (كتب) · 3 (كتب + كأس ذهبي) حسب تقدّم الفريق */
  stage?: number;
  /** يتابع المؤشر (مكتب الرئيسية) */
  follow?: boolean;
  shadow?: boolean;
  /** مستوى المايك 0..1 بحالة listening */
  level?: number;
  /** الماوس فوق زر الإرسال */
  excited?: boolean;
  label?: string;
  className?: string;
  /** للتسويق بس: الشماغ الأحمر */
  shemagh?: string;
  onReady?: (w: WesyInstance) => void;
}

const ACT_OF: Partial<Record<WesyState, Act>> = { greet: "wave", listening: "look", thinking: "think", typing: "write", working: "write", wait: "coffee", success: "cheer", celebrate: "cheer", laugh: "cheer", sleep: "coffee", yawn: "coffee", deadline: "carry" };

/** ويسي واقف يسلّم: يملى المكان اللي ينحط فيه */
export function WesyFigure({ className = "", label, playKey }: { className?: string; label?: string; playKey?: unknown }) {
  return <PixelWesy key={String(playKey)} act="wave" className={`pxw-fit ${className}`} label={label} />;
}

export default function Wesy({ state = "idle", size = 220, head, label, className }: WesyProps) {
  return <PixelWesy act={ACT_OF[state] ?? "idle"} size={size} head={head} label={label} className={className} />;
}

/** أفاتار ويسي: راسه بالبكسل (نفس الشعار). يتلفّت وهو يشتغل، ويرمش ويهدأ غير كذا */
export function WesyAvatar({ size = 40, state = "idle", className }: { size?: number; state?: WesyState; formal?: boolean; className?: string }) {
  const busy = state === "thinking" || state === "typing" || state === "working" || state === "wait";
  return (
    <span className={["wesy-av", className].filter(Boolean).join(" ")} style={{ width: size, height: size }}>
      <PixelWesy head size={size} act={busy || state === "listening" ? "look" : "idle"} loop={busy} rounds={1} />
    </span>
  );
}
