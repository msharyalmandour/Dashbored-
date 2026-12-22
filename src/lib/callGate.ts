/* دورة حياة نافذة مكالمة الاجتماع (P1-C): إظهار مرة واحدة لكل اجتماع/جلسة،
   وsnooze محفوظ على الجهاز يصمد التحديث — النافذة ما تعود كل refresh.
   الرد الرسمي (ادخل/بعد ٥ دقايق/ما أقدر) ينحفظ بالقاعدة مثل قبل؛ هذي الطبقة
   تمنع التكرار بس، ولا تغيّر معنى أي رد. */

export interface CallGateState {
  /** آخر مكالمة انعرضت بهالجلسة */
  shownCallId: string;
  /** تأجيل محفوظ: ما تنعرض قبل هالوقت */
  snoozeUntil: number;
  snoozeCallId: string;
}

const SESSION_KEY = "wesync.call.shown";
const SNOOZE_KEY = "wesync.call.snooze";

function readSession(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}
function readSnooze(): { callId: string; until: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(SNOOZE_KEY) || "null") as { callId?: string; until?: number } | null;
    return { callId: raw?.callId ?? "", until: raw?.until ?? 0 };
  } catch {
    return { callId: "", until: 0 };
  }
}

export function markCallShown(callId: string) {
  try {
    sessionStorage.setItem(SESSION_KEY, callId);
  } catch {
    /* بدون تخزين */
  }
}

/** تأجيل محفوظ (إغلاق أو «بعد ٥ دقايق») — يصمد التحديث وإعادة الفتح */
export function snoozeCall(callId: string, ms: number, now = Date.now()) {
  try {
    localStorage.setItem(SNOOZE_KEY, JSON.stringify({ callId, until: now + ms }));
  } catch {
    /* بدون تخزين */
  }
  // التأجيل ينهي عرض هالجلسة بعد ما يخلص — نمسح علامة العرض عشان ترجع مرة وحدة بعده
  try {
    if (sessionStorage.getItem(SESSION_KEY) === callId) sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* بدون تخزين */
  }
}

/** قرار العرض الصافي (مختبَر): مرة وحدة بالجلسة، ولا عرض أثناء التأجيل */
export function shouldShowCall(opts: {
  callId: string;
  shownCallId: string;
  snoozeCallId: string;
  snoozeUntil: number;
  now?: number;
  /** ردّي المسجل: later يعني رجعة وحدة بعد التأجيل، وغيره ما يعيد العرض */
  myAnswer?: string | null;
}): boolean {
  const now = opts.now ?? Date.now();
  if (opts.myAnswer && opts.myAnswer !== "later") return false;
  if (opts.snoozeCallId === opts.callId && opts.snoozeUntil > now) return false;
  if (opts.shownCallId === opts.callId) return false;
  return true;
}

export function callGateState(): CallGateState {
  const s = readSnooze();
  return { shownCallId: readSession(), snoozeUntil: s.until, snoozeCallId: s.callId };
}

/** نافذة حوار ثانية مفتوحة؟ (رسائل غير مقروءة أو غيرها) — ما نراكب فوقها */
export function anotherModalOpen(selfSelector = ".wc-scrim"): boolean {
  if (typeof document === "undefined") return false;
  return [...document.querySelectorAll('[aria-modal="true"]')].some((el) => !el.matches(selfSelector) && !el.closest(selfSelector));
}
