import type { WordExportInput } from "../wordExport";
import { buildReferenceList } from "../citation";
import { ethicsBlocks } from "../ethicalApprovalExport";
import { appendixBlocks, collectCaptions, fullExportSections, stripWesyMarks, timelineRows, type TimelineRow } from "../fullExport";
import { hasArabic, textBlocks, type Block, type Doc } from "./model";

/* البحث الكامل بترتيب ملف KAU اللي اختاره المالك (٢٠٢٦-١٢-٢٣): غلاف، صفحة العنوان، Abstract، Background،
   Literature Review، Purpose، Problem Statement، Methods، References، ثم Appendix I/II/III.
   العناوين إنجليزي دايمًا. النص اللي كتبه الفريق ينزل زي ما هو بلغته. */

const has = (s?: string) => !!s?.trim();
const miss = (text = "Not written yet."): Block => ({ k: "miss", text });
/** «Aim: نص» بسطر واحد، ولو النص عربي يصير العنوان بسطر والنص تحته */
const lead = (name: string, text: string): Block[] => (hasArabic(text) ? [{ k: "p", text: name, tone: "strong" }, ...textBlocks(text)] : [{ k: "p", lead: name, text: text.trim() }]);
const prose = (...texts: (string | undefined)[]): Block[] => {
  const b = texts.flatMap((x) => (has(x) ? textBlocks(x!) : []));
  return b.length ? b : [miss()];
};

/** Methods مرقمة 5.1، 5.2… ومعايير الاشتمال والاستبعاد جدول بعمودين. num فاضي = بدون رقم */
export function methodologyBlocks(m: WordExportInput["methodology"], num: string): Block[] {
  let n = 0;
  const h = (text: string): Block => ({ k: "h", level: 3, text: `${num ? `${num}.${++n} ` : ""}${text}:` });
  const field = (title: string, body: Block[], optional?: boolean): Block[] => (body.length ? [h(title), ...body] : optional ? [] : [h(title), miss()]);
  const text = (...v: (string | undefined)[]) => v.flatMap((x) => (has(x) ? textBlocks(x!) : []));
  const inc = m.sampling.inclusionCriteria.filter(has);
  const exc = m.sampling.exclusionCriteria.filter(has);
  const line = (name: string, v: string): Block[] => (has(v) ? lead(name, v) : []);
  return [
    ...field("Study design", text(m.studyDesign, m.designJustification)),
    ...field("Study setting", text(m.studySetting)),
    ...field("Sampling and recruitment", [...line("Population:", m.population), ...line("Sampling technique:", m.sampling.samplingTechnique), ...line("Sample size:", m.sampling.sampleSize)]),
    ...(inc.length || exc.length
      ? [{ k: "p", text: "Eligibility Criteria", tone: "caption" }, { k: "table", cols: ["Inclusion Criteria", "Exclusion Criteria"], w: [50, 50], rows: Array.from({ length: Math.max(inc.length, exc.length) }, (_, i) => [inc[i] ?? "", exc[i] ?? ""]) }] as Block[]
      : []),
    ...field("Data collection method", m.dataCollectionMethods.filter(has).length > 1 ? m.dataCollectionMethods.filter(has).map((x): Block => ({ k: "li", mark: "•", text: x })) : text(...m.dataCollectionMethods)),
    ...field("Data collection procedure", text(m.dataCollectionProcedure)),
    ...field("Instrument validity", text(m.toolValidity), true),
    ...field("Instrument reliability", text(m.toolReliability), true),
    ...field("Data analysis", text(m.dataAnalysis)),
    ...field("Ethical consideration", text(m.ethicalConsiderations)),
  ];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Timeframe: المهام صفوف والشهور أعمدة وX بشهر كل مهمة. لو الشهور أكثر من ١٢ أو شهر واحد يطلع جدول تواريخ */
function timeframe(rows: TimelineRow[]): Block[] {
  if (!rows.length) return [miss("No dates recorded yet.")];
  // مواعيد التقويم اليومية ما هي خطة بحث: تطلع بس لو ما فيه مهام
  const list = rows.some((r) => r.kind === "task") ? rows.filter((r) => r.kind !== "event") : rows;
  const name = (r: TimelineRow) => (r.kind === "start" ? "Research start" : r.kind === "end" ? "Final submission" : r.title ?? r.label);
  const at = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
  const from = Math.min(...list.map((r) => at(r.date)));
  const span = Math.max(...list.map((r) => at(r.date))) - from + 1;
  if (span < 2 || span > 12) return [{ k: "table", cols: ["Research task", "Date"], w: [70, 30], mid: true, rows: list.map((r) => [name(r), r.date]) }];
  const months = Array.from({ length: span }, (_, i) => from + i);
  return [{ k: "table", cols: ["Research task", ...months.map((m) => `${MONTHS[m % 12]}\n${Math.floor(m / 12)}`)], w: [34, ...months.map(() => 66 / span)], mid: true, rows: list.map((r) => [name(r), ...months.map((m) => (m === at(r.date) ? "X" : ""))]) }];
}

/** أسئلة الاستبيان جدول: رقم، سؤال، خيارات بمربعات */
function instrument(lines: string[]): Block[] {
  const out: Block[] = [];
  let rows: string[][] = [];
  const flush = () => {
    if (rows.length) out.push({ k: "table", cols: ["No.", "Question", "Response"], w: [9, 53, 38], rows });
    rows = [];
  };
  for (const l of lines) {
    const opt = /^\s*○\s*(.+)$/.exec(l);
    const q = /^\s*(\d+)\.\s+(.+)$/s.exec(l);
    if (opt && rows.length) rows[rows.length - 1][2] += `${rows[rows.length - 1][2] ? "\n" : ""}☐ ${opt[1]}`;
    else if (q) rows.push([q[1], q[2], ""]);
    else {
      flush();
      out.push({ k: "p", text: l, tone: "strong" });
    }
  }
  flush();
  return out;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

export function proposalDoc(raw: WordExportInput): Doc {
  // علامات ويسي («مسودة ويسي»/«هيكل مقترح») ما تطلع بالملف المسلَّم — الصفحة تنبّه عليها قبل التنزيل
  const input: WordExportInput = {
    ...raw,
    sections: raw.sections.map((x) => ({ ...x, content: stripWesyMarks(x.content) })),
    writingSections: raw.writingSections ? Object.fromEntries(Object.entries(raw.writingSections).map(([k, v]) => [k, stripWesyMarks(v as string)])) : raw.writingSections,
  };
  const h1 = (text: string, page?: boolean): Block => ({ k: "h", level: 1, text, page });
  const h3 = (text: string): Block => ({ k: "h", level: 3, text });
  const section = (key: string) => input.sections.find((s) => s.key === key)?.content;
  const part = (title: string, text?: string): Block[] => (has(text) ? [h3(title), ...prose(text)] : []);

  const style = input.citationStyle ?? "apa";
  const refs = buildReferenceList(input.evidenceLibrary, style, input.citedPaperIds).split("\n\n").filter(Boolean);
  // مرحلة المقترح ما فيها نتائج: أقسام ما بعد المنهجية تطلع أول ما ينكتب واحد منها، والناقص منها يتعلّم
  const all = fullExportSections(input.writingSections);
  const writing = all.some((s) => !s.missing) ? all : [];
  const caps = collectCaptions([...input.sections.map((s) => s.content), ...all.map((s) => s.content)]);
  const names = input.teamNames.filter(has);
  const c = input.cover;
  const id = (n: string) => c?.ids?.[n]?.trim() ?? "";
  const en = has(input.titleEn) ? input.titleEn!.trim() : "";
  const title = en || input.projectTitle || "Untitled";
  const abstractEn = has(input.abstractEn);

  let app = 0;
  const appendix = (name: string, body: Block[]): Block[] => {
    const no = `Appendix ${ROMAN[app++]}`;
    return [{ k: "h", level: 1, text: no, big: true, toc: `${no}: ${name}` }, ...body];
  };
  const ea = input.ethicalApproval;

  return {
    title,
    rtl: false,
    cover: {
      org: [c?.ministry, c?.university, c?.faculty].filter(has) as string[],
      lines: [c?.course, c?.program, c?.semester].filter(has) as string[],
      groups: [
        ...(names.length ? [{ title: names.some(id) ? "Students Names & ID" : "Students Names", lines: names.map((n) => (id(n) ? `${n}: ${id(n)}` : n)) }] : []),
        ...(has(input.supervisorName) ? [{ title: "Supervisor Name", lines: [input.supervisorName] }] : []),
      ],
    },
    toc: "Table of Contents",
    front: [
      h3("Academic Integrity Declaration"),
      { k: "p", text: "We, the undersigned, declare that this research is our own original work, that all material taken from others is cited, and that it has not been submitted, in whole or in part, for any other degree or course." },
      { k: "sign", cols: ["Name", "ID", "Signature", "Date"], rows: (names.length ? names : [""]).map((n) => [n, id(n), "", ""]) },
    ],
    blocks: [
      ...(caps.tables.length ? [h3("List of Tables"), ...caps.tables.map((text): Block => ({ k: "p", text }))] : []),
      ...(caps.figures.length ? [h3("List of Figures"), ...caps.figures.map((text): Block => ({ k: "p", text }))] : []),

      h1("Abstract", true),
      ...prose(abstractEn ? input.abstractEn : input.abstractAr || input.abstract),
      ...part("Significance", input.significance),
      ...part("Limitations", input.limitations),
      ...part("Novelty and Contribution", input.noveltyContribution),

      h1("1. Background", true),
      ...prose(section("background")),
      h1("2. Literature Review"),
      ...prose(section("literature-review")),
      ...part("Research gap and research significance", input.researchGap.gapStatement),
      h1("3. Purpose of the Study"),
      ...(has(input.studyAim.statement) ? lead("Aim:", input.studyAim.statement) : [miss()]),
      h3("3.1 Research Questions"),
      ...(input.researchQuestions.length ? input.researchQuestions.map((q, i): Block => ({ k: "li", mark: `${q.order || i + 1}.`, text: q.text })) : [miss()]),
      h1("4. Problem Statement"),
      ...prose(section("problem")),
      h1("5. Methods"),
      ...methodologyBlocks(input.methodology, "5"),
      ...writing.flatMap((s) => [h1(`${s.number}. ${s.titleEn}`), ...prose(s.content)]),

      h1(`References (${style === "vancouver" ? "Vancouver" : style.toUpperCase()})`, true),
      ...(refs.length ? [{ k: "refs", items: refs } as Block] : [miss("No references yet.")]),

      ...appendix("Timeframe", [{ k: "h", level: 2, text: "Timeframe:" }, ...timeframe(input.timeline ?? timelineRows())]),
      ...(ea && (has(ea.piName) || ea.applicationDate) ? appendix("Ethical Approval Application", [{ k: "h", level: 2, text: "Application for Nursing Research Ethical Approval" }, ...ethicsBlocks({ projectTitle: title, aim: input.studyAim.statement, design: input.methodology.studyDesign, setting: input.methodology.studySetting, methodology: input.methodology, ethicalApproval: ea })]) : []),
      ...(input.appendix ?? appendixBlocks()).flatMap((b) => {
        const name = b.headingEn.replace(/^Appendix \w+:\s*/, "");
        const body = b.missing ? [miss()] : b.key === "instrument" ? instrument(b.lines) : b.lines.flatMap(textBlocks);
        return appendix(name, [
          { k: "h", level: 2, text: name },
          ...body,
          ...(b.key === "consent" && !b.missing ? [{ k: "sign", cols: ["Role", "Full Name", "Signature", "Date"], rows: [["Participant", "", "", ""], ["Researcher Obtaining Consent", "", "", ""]] } as Block] : []),
        ]);
      }),
    ],
  };
}

/** المنهجية لحالها (زر PDF بصفحة المنهجية) */
export const methodologyDoc = (input: { title: string; methodology: WordExportInput["methodology"] }): Doc => ({
  title: input.title || "Untitled",
  rtl: false,
  blocks: [{ k: "h", level: 1, text: "Methods" }, ...methodologyBlocks(input.methodology, "")],
});
