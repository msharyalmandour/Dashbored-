/* أسلوب ويسي لكل شخص: ينحفظ بالجهاز، وينرسل مع سؤاله باللوحة (مو بشات الفريق لأنه للكل) */
export type WesyStyle = "calm" | "direct" | "cheer" | "strict";
export const WESY_STYLES: WesyStyle[] = ["calm", "direct", "cheer", "strict"];

const HINT: Record<WesyStyle, string> = {
  calm: "", // أسلوبه الأساسي
  direct: "(أسلوب الرد: مختصر جدًا ومباشر، بدون مقدمات.)",
  cheer: "(أسلوب الرد: مشجّع، ابدأ بشي زين سوّيناه إذا فيه فعلًا.)",
  strict: "(أسلوب الرد: ناقد مثل عضو لجنة، ابدأ بأضعف نقطة وكيف نصلحها.)",
};
const MAX = 500; // السيرفر يقص السؤال بعدها

const key = (uid: string) => `wesync.wesyStyle.${uid}`;

export function getWesyStyle(uid: string): WesyStyle {
  try {
    const v = localStorage.getItem(key(uid)) as WesyStyle | null;
    return v && WESY_STYLES.includes(v) ? v : "calm";
  } catch {
    return "calm";
  }
}
export function setWesyStyle(uid: string, s: WesyStyle) {
  try {
    localStorage.setItem(key(uid), s);
  } catch {
    /* تخزين غير متاح */
  }
}
/** السؤال أهم من الأسلوب: لو طويل نرسله لحاله عشان ما ينقص منه شي */
export function withStyle(question: string, s: WesyStyle): string {
  const out = HINT[s] ? `${question}\n\n${HINT[s]}` : question;
  return out.length > MAX - 24 ? question : out;
}
