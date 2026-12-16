import type { Survey } from "../../hooks/useSurveys";
import type { EvidencePaper, Methodology } from "../../data/types";
import { parseMd, inlineText } from "../wesyChat/md";
import type { ABlock, Appendix, AppendixKind } from "./types";

/* بناء الملاحق من بيانات الفريق الحقيقية: الاستبيان، الموافقة، المنهجية، مكتبة الدراسات، جداول ورسوم التحليل، أو نص ويسي. */

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `a-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const hasAr = (s: string) => /[؀-ۿ]/.test(s);
const now = () => new Date().toISOString();

export function makeAppendix(title: string, kind: AppendixKind, blocks: ABlock[], source = "", lang?: "ar" | "en"): Appendix {
  const text = [title, ...blocks.map((b) => ("text" in b ? b.text : "q" in b ? b.q : "items" in b ? b.items.join(" ") : ""))].join(" ");
  return { id: uid(), title: title.trim().slice(0, 140) || "Appendix", kind, lang: lang ?? (hasAr(text) ? "ar" : "en"), blocks, source, include: true, updatedAt: now() };
}

const LIKERT_AR = ["أوافق بشدة", "أوافق", "محايد", "لا أوافق", "لا أوافق بشدة"];
const LIKERT_EN = ["Strongly agree", "Agree", "Neutral", "Disagree", "Strongly disagree"];

/** الاستبيان كما بناه الفريق: عبارات ليكرت المتتالية بشبكة وحدة، والاختيارات بمربعات، والمفتوحة بسطور */
export function questionnaireAppendix(s: Survey): Appendix {
  const ar = hasAr(`${s.title} ${s.questions.map((q) => q.text).join(" ")}`);
  const blocks: ABlock[] = [];
  if (s.intro.trim()) blocks.push({ t: "p", text: s.intro.trim() });
  if (s.goal.trim()) blocks.push({ t: "p", text: `${ar ? "هدف الاستبيان: " : "Purpose: "}${s.goal.trim()}` });
  let likert: string[] = [];
  const flush = () => {
    if (likert.length) blocks.push({ t: "likert", scale: ar ? LIKERT_AR : LIKERT_EN, items: likert });
    likert = [];
  };
  s.questions.forEach((q, i) => {
    const text = `${i + 1}. ${q.text.trim()}`;
    if (q.type === "likert") {
      likert.push(q.text.trim());
      return;
    }
    flush();
    if ((q.type === "single" || q.type === "multi") && q.options?.length) blocks.push({ t: "choice", q: text, options: q.options });
    else blocks.push({ t: "open", q: text, lines: q.type === "number" ? 1 : 3 });
  });
  flush();
  return makeAppendix(ar ? `استبيان الدراسة: ${s.title}` : `Study Questionnaire: ${s.title}`, "questionnaire", blocks, ar ? "من استبيانكم في Wesync" : "From your Wesync survey", ar ? "ar" : "en");
}

export function consentAppendix(s: Survey): Appendix | null {
  if (!s.consentText.trim()) return null;
  const ar = hasAr(s.consentText);
  return makeAppendix(
    ar ? "نموذج الموافقة المستنيرة" : "Informed Consent Form",
    "consent",
    [
      ...s.consentText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((text) => ({ t: "p" as const, text })),
      { t: "sign", lines: ar ? ["اسم المشارك", "التوقيع", "التاريخ"] : ["Participant name", "Signature", "Date"] },
    ],
    ar ? "من نص الموافقة باستبيانكم" : "From your survey consent text",
    ar ? "ar" : "en",
  );
}

export function procedureAppendix(m: Methodology): Appendix | null {
  const rows: [string, string][] = [
    ["Study design", m.studyDesign],
    ["Setting", m.studySetting],
    ["Population", m.population],
    ["Sample size", m.sampling.sampleSize],
    ["Sampling technique", m.sampling.samplingTechnique],
    ["Data collection methods", m.dataCollectionMethods.join(", ")],
    ["Study tool", m.studyTool.name],
  ];
  const filled = rows.filter(([, v]) => v?.trim());
  if (!filled.length && !m.dataCollectionProcedure.trim()) return null;
  const blocks: ABlock[] = [];
  if (filled.length) blocks.push({ t: "table", columns: ["Item", "Details"], rows: filled.map(([k, v]) => [k, v.trim()]) });
  if (m.sampling.inclusionCriteria.length) blocks.push({ t: "h", text: "Inclusion criteria" }, { t: "list", items: m.sampling.inclusionCriteria });
  if (m.sampling.exclusionCriteria.length) blocks.push({ t: "h", text: "Exclusion criteria" }, { t: "list", items: m.sampling.exclusionCriteria });
  if (m.dataCollectionProcedure.trim()) blocks.push({ t: "h", text: "Data collection procedure" }, ...m.dataCollectionProcedure.split(/\n+/).filter((x) => x.trim()).map((text) => ({ t: "p" as const, text: text.trim() })));
  if (m.dataAnalysis.trim()) blocks.push({ t: "h", text: "Data analysis plan" }, { t: "p", text: m.dataAnalysis.trim() });
  return makeAppendix("Data Collection Procedure", "procedure", blocks, "From your methodology", hasAr(JSON.stringify(blocks)) ? "ar" : "en");
}

export function evidenceAppendix(papers: EvidencePaper[]): Appendix | null {
  if (!papers.length) return null;
  const rows = [...papers]
    .sort((a, b) => a.year - b.year)
    .map((p, i) => [String(i + 1), `${(p.authors.split(/,|;/)[0] ?? "").trim()} (${p.year})`, p.title, p.studyDesign || "—", p.country || "—", p.sample || "—", p.keyFinding || "—"]);
  return makeAppendix("Summary of Reviewed Studies (Evidence Table)", "evidence", [{ t: "table", columns: ["#", "Author (Year)", "Title", "Design", "Country", "Sample", "Key finding"], rows }], "From your studies library", "en");
}

export const tableAppendix = (title: string, columns: string[], rows: string[][], source = "") => makeAppendix(title, "table", [{ t: "table", columns, rows }], source);
export const chartAppendix = (title: string, bars: { label: string; value: number }[], unit = "", source = "") =>
  makeAppendix(title, "chart", [{ t: "chart", title, bars, unit }, { t: "table", columns: [hasAr(title) ? "الفئة" : "Category", unit || (hasAr(title) ? "القيمة" : "Value")], rows: bars.map((b) => [b.label, String(b.value)]) }], source);

/** نص ويسي (ماركداون) ← ملحق: العنوان الأول اسمه، والباقي كتل */
export function markdownAppendix(md: string, fallbackTitle: string, source = ""): Appendix {
  const parsed = parseMd(md.replace(/\[(S\d{1,2}|P\d{1,3}|F\d{1,2}:\d{1,4})\]/g, ""));
  let title = "";
  const blocks: ABlock[] = [];
  for (const b of parsed) {
    if (b.t === "h") {
      const tx = inlineText(b.inl).replace(/^(appendix|الملحق|ملحق)\s*[A-Zأ-ي]?\s*[:：-]\s*/i, "").trim();
      if (!title) title = tx;
      else blocks.push({ t: "h", text: tx });
    } else if (b.t === "p" || b.t === "quote") blocks.push({ t: "p", text: inlineText(b.inl) });
    else if (b.t === "ul" || b.t === "ol") blocks.push({ t: "list", items: b.items.map(inlineText), ordered: b.t === "ol" });
    else if (b.t === "table") blocks.push({ t: "table", columns: b.head.map(inlineText), rows: b.rows.map((r) => r.map(inlineText)) });
  }
  return makeAppendix(title || fallbackTitle, "text", blocks, source);
}

/** نص قصير يوصف الملحق (للبطاقات) */
export function summarize(a: Appendix): string {
  const n = (t: ABlock["t"]) => a.blocks.filter((b) => b.t === t).length;
  const parts: string[] = [];
  const items = a.blocks.reduce((s, b) => s + (b.t === "likert" ? b.items.length : b.t === "choice" || b.t === "open" ? 1 : 0), 0);
  if (items) parts.push(a.lang === "ar" ? `${items} سؤال` : `${items} items`);
  if (n("table")) parts.push(a.lang === "ar" ? `${n("table")} جدول` : `${n("table")} table(s)`);
  if (n("chart")) parts.push(a.lang === "ar" ? `${n("chart")} رسم` : `${n("chart")} chart(s)`);
  if (n("image")) parts.push(a.lang === "ar" ? `${n("image")} صورة` : `${n("image")} image(s)`);
  if (!parts.length) parts.push(a.lang === "ar" ? `${a.blocks.length} فقرة` : `${a.blocks.length} block(s)`);
  return parts.join(" · ");
}
