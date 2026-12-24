import { useSyncExternalStore } from "react";
import { publicOrigin } from "./publicUrl";
import { tr } from "./i18n";

/* لحظة الفرح = لحظة المشاركة: خلّصوا قسم أو مرحلة، نعطيهم رسالة جاهزة لخويّهم أو الدفعة أو أهلهم.
   الرابط فيه كود الفريق، وله معاينة خاصة بالواتساب (public/w/<kind>، يولّدها scripts/build-win-pages.mjs).
   ما ينرسل أبدًا: عنوان البحث، الأسماء، اسم الجامعة. */

export const WIN_KINDS = ["topic", "background", "gap", "problem", "aim", "questions", "literature-review", "methodology", "proposal", "data", "analysis", "writing", "research"] as const;
export type WinKind = (typeof WIN_KINDS)[number];
export const isWin = (v: unknown): v is WinKind => WIN_KINDS.includes(v as WinKind);

/** الاسم اللي ينقال بالجملة: «خلّصنا …» */
export const WIN_NAME: Record<WinKind, () => string> = {
  topic: () => tr("اختيار الموضوع"),
  background: () => tr("الـ Background"),
  gap: () => tr("الفجوة البحثية"),
  problem: () => tr("مشكلة البحث"),
  aim: () => tr("هدف البحث"),
  questions: () => tr("أسئلة البحث"),
  "literature-review": () => tr("مراجعة الأدبيات"),
  methodology: () => tr("المنهجية"),
  proposal: () => tr("المقترح البحثي"),
  data: () => tr("جمع البيانات"),
  analysis: () => tr("تحليل البيانات"),
  writing: () => tr("كتابة البحث"),
  research: () => tr("بحث التخرج"),
};

const FROM_STAGE: Record<string, WinKind> = { topic: "topic", proposal: "proposal", "literature-review": "literature-review", "research-gap": "gap", "research-questions": "questions", methodology: "methodology", "data-collection": "data", analysis: "analysis", writing: "writing", "final-submission": "research" };
export const winOfStage = (stageKey: string): WinKind => FROM_STAGE[stageKey] ?? "research";

export type WinTo = "friend" | "batch" | "family";
export const winLink = (kind: WinKind, code?: string | null, to?: WinTo) => `${publicOrigin()}/w/${kind}${code ? `?r=${encodeURIComponent(code)}${to ? `&t=${to}` : ""}` : ""}`;
export function winMessage(kind: WinKind, to: WinTo, link: string): string {
  const what = WIN_NAME[kind]();
  if (to === "family") return kind === "research" ? tr("أبشركم، خلّصت بحث التخرج! 🎓 الحمد لله، ودعواتكم.\n{0}", link) : tr("أبشركم، خلّصنا {0} من بحث التخرج. دعواتكم لنا نكمل على خير 🤍\n{1}", what, link);
  if (to === "batch") return tr("يا دفعة، فريقنا خلّص {0} ✅ أنتم وين واصلين؟\nنشتغل على Wesync، وأي فريق يبدأ فعليًا من رابطنا ناخذ أسبوعين هدية إحنا وهم: {1}", what, link);
  return tr("خلّصنا {0} 💪 كنا شايلين همّه، وويسي رتّبه معنا خطوة خطوة.\nجرّبوه لبحثكم، ولما تبدأون فعليًا ناخذ أسبوعين هدية إحنا وأنتم: {1}", what, link);
}

export interface Win {
  kind: WinKind;
  /** القسم الجاي: زر «نكمل» */
  next?: { label: string; go: () => void };
}

let current: Win | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const key = (uid: string, kind: WinKind) => `wesync.win.${uid}.${kind}`;

export const winShare = {
  show(w: Win) {
    current = w;
    emit();
  },
  /** نفس الإنجاز ما ينحتفل فيه مرتين (لو رجّعوا القسم وخلّصوه من جديد) */
  once(uid: string, w: Win): boolean {
    try {
      if (localStorage.getItem(key(uid, w.kind))) return false;
      localStorage.setItem(key(uid, w.kind), "1");
    } catch {
      // بدون تخزين: يطلع عادي
    }
    winShare.show(w);
    return true;
  },
  hide() {
    current = null;
    emit();
  },
};
const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => subs.delete(cb);
};
export const useWin = () => useSyncExternalStore(subscribe, () => current);
