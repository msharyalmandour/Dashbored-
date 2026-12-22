export interface Spoken {
  /** أول جملة بفقرة جديدة */
  para: boolean;
  text: string;
}

/** الرد مقسوم جمل للقراءة: بدون رموز التنسيق، والأرقام العشرية والاختصارات ما تنقطع */
export function toSpoken(text: string): Spoken[] {
  return text
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-*•]\s+|#{1,6}\s+)/, "").replace(/\*\*|__|`/g, "").trim())
    .filter(Boolean)
    .flatMap((l) => (l.match(/.+?(?:[.!?؟…]+(?=\s)|$)/g) ?? [l]).map((s, i) => ({ para: i === 0, text: s.trim() })));
}

/** صوت بالجهاز يناسب لغة الرد، أو null ونخفي الزر */
export function voiceFor(text: string, voices: Pick<SpeechSynthesisVoice, "lang">[]) {
  const lang = /[؀-ۿ]/.test(text) ? "ar" : "en";
  return voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}
