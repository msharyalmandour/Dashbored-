import { buildReferenceList } from "./citation";
import { appendixBlocks, collectCaptions, declarationLines, fullExportSections, timelineRows } from "./fullExport";
import { formatDateLongEn } from "./date";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { downloadBlob, safeExportFilename, type WordExportInput } from "./wordExport";
import { tre } from "./i18n";

/* تصدير PDF الحقيقي للبحث الكامل.
   لا jspdf/html2canvas بالمشروع (الأول يكسر تشكيل العربي، والثاني يطلع
   صورة بلا نص)، ولا نضيف مكتبة ثقيلة: عندنا أصلًا نقطة خادمية
   /api/minutes-pdf ترسم HTML بـChromium (@sparticuz/chromium +
   puppeteer-core) وترجع ملف PDF — نفس آلية محضر الاجتماع الرسمي،
   والتشكيل العربي وRTL يرسمهما Chromium نفسه فيبقى النص سليمًا وقابلًا
   للنسخ. إذا الخادم ما رد (أو لا جلسة)، الاحتياط نافذة طباعة مخصصة
   بنفس الـHTML بالضبط — والمستخدم يُعلَم أي طريق صار. */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function sectionContent(input: WordExportInput, key: string): string {
  return input.sections.find((s) => s.key === key)?.content ?? "";
}

/** HTML الوثيقة الكاملة — نفس محتوى وترتيب Word الرسمي بالضبط:
    غلاف، إقرار، قوائم، ملخصان، أقسام 1–10، مراجع، أبندكس، جدول زمني. */
export function fullExportPdfHtml(input: WordExportInput): string {
  const citationStyle = input.citationStyle ?? "apa";
  const styleLabel = citationStyle === "vancouver" ? "Vancouver" : "APA";
  const references = buildReferenceList(input.evidenceLibrary, citationStyle, input.citedPaperIds).split("\n\n").filter(Boolean);
  const captions = collectCaptions([...input.sections.map((s) => s.content), ...fullExportSections(input.writingSections).map((s) => s.content)]);
  const writing = fullExportSections(input.writingSections);
  const appendix = input.appendix ?? appendixBlocks();
  const timeline = input.timeline ?? timelineRows();
  const m = input.methodology;
  const dateLine = formatDateLongEn(new Date().toISOString().slice(0, 10));

  const h1 = (t: string) => `<h1>${esc(t)}</h1>`;
  const h2 = (t: string) => `<h2>${esc(t)}</h2>`;
  const p = (t: string) => (t.trim() ? t.trim().split(/\n{2,}/).map((para) => `<p>${esc(para).replace(/\n/g, "<br>")}</p>`).join("") : `<p class="muted">${esc(tre("لم يُكتب بعد."))}</p>`);
  const missing = (t: string) => `<p class="muted">${esc(t)}</p>`;
  const field = (label: string, value: string) => `<h3>${esc(label)}</h3>${p(value)}`;
  const list = (label: string, items: string[]) =>
    `<h3>${esc(label)}</h3>${items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : missing(tre("لم تُحدد بعد"))}`;
  const captionList = (title: string, items: string[], emptyText: string) =>
    `${h1(title)}${items.length ? `<ul class="plain">${items.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : missing(emptyText)}`;

  const body = `
<section class="cover">
  <p class="kicker">${esc(tre("Wesync — المقترح البحثي"))}</p>
  <p class="title">${esc(input.projectTitle || tre("بدون عنوان بعد"))}</p>
  ${input.titleEn?.trim() && input.titleEn.trim() !== input.projectTitle.trim() ? `<p class="title-en" dir="ltr" lang="en">${esc(input.titleEn)}</p>` : ""}
  <p class="meta">${esc(tre("الفريق البحثي: {0}", input.teamNames.join(tre("، ")) || "—"))}</p>
  <p class="meta">${esc(tre("المشرف الأكاديمي: {0}", input.supervisorName || "—"))}</p>
  <p class="meta muted">${esc(tre("تم إنشاء هذه النسخة بتاريخ"))} <span dir="ltr">${esc(dateLine)}</span></p>
</section>

${h1(tre("إقرار النزاهة الأكاديمية — Academic Integrity Declaration"))}
${declarationLines(input.teamNames, input.projectTitle).map((line) => `<p>${esc(line)}</p>`).join("")}

${captionList(tre("قائمة الجداول — List of Tables"), captions.tables, tre("لا جداول معنونة بعد — ناقص."))}
${captionList(tre("قائمة الأشكال — List of Figures"), captions.figures, tre("لا أشكال معنونة بعد — ناقص."))}

${h1(tre("المستخلص — Abstract"))}
${p(input.abstractAr?.trim() ? input.abstractAr : input.abstract)}
${input.abstractEn?.trim() ? `<div dir="ltr" lang="en">${p(input.abstractEn)}</div>` : ""}
${input.significance?.trim() ? h1(tre("أهمية البحث — Significance")) + p(input.significance) : ""}
${input.limitations?.trim() ? h1(tre("حدود البحث — Limitations")) + p(input.limitations) : ""}
${input.noveltyContribution?.trim() ? h1(tre("الجدة والإسهام — Novelty and Contribution")) + p(input.noveltyContribution) : ""}

${h1(tre("1. الخلفية ومراجعة الأدبيات — Background and Literature Review"))}
${p(sectionContent(input, "background"))}
${p(sectionContent(input, "literature-review"))}

${h1(tre("2. مشكلة البحث — Statement of Problem"))}
${p(sectionContent(input, "problem"))}
${input.researchGap.gapStatement.trim() ? field(tre("الفجوة البحثية:"), input.researchGap.gapStatement) : ""}

${h1(tre("3. هدف الدراسة — Purpose of the Study"))}
${p(input.studyAim.statement)}

${h1(tre("4. سؤال البحث — Research Question"))}
${input.researchQuestions.length ? `<ol>${input.researchQuestions.map((q) => `<li>${esc(q.text)}</li>`).join("")}</ol>` : missing(tre("لم تتم صياغتها بعد."))}

${h1(tre("5. المنهجية — Methods"))}
${field(tre("أ. تصميم الدراسة — Design"), m.studyDesign)}
${m.designJustification?.trim() ? field(tre("تبرير اختيار التصميم — Design Justification"), m.designJustification) : ""}
${field(tre("ب. مكان الدراسة — Setting"), m.studySetting)}
${field(tre("مجتمع الدراسة — Population"), m.population)}
${list(tre("ج. معايير الاشتمال — Inclusion Criteria"), m.sampling.inclusionCriteria)}
${list(tre("معايير الاستبعاد — Exclusion Criteria"), m.sampling.exclusionCriteria)}
${field(tre("حجم العينة — Sample Size"), m.sampling.sampleSize)}
${field(tre("أسلوب اختيار العينة — Sampling Technique"), m.sampling.samplingTechnique)}
${list(tre("د. طريقة/أداة جمع البيانات — Data Collection Method/Tool"), m.dataCollectionMethods)}
${field(tre("هـ. إجراء جمع البيانات — Data Collection Procedure"), m.dataCollectionProcedure)}
${m.toolValidity?.trim() ? field(tre("صدق الأداة — Instrument Validity"), m.toolValidity) : ""}
${m.toolReliability?.trim() ? field(tre("ثبات الأداة — Instrument Reliability"), m.toolReliability) : ""}
${field(tre("و. تحليل البيانات — Data Analysis"), m.dataAnalysis)}
${field(tre("ز. الاعتبارات الأخلاقية — Ethical Considerations"), m.ethicalConsiderations)}

${writing.map((s) => `${h1(tre("{0}. {1} — {2}", s.number, tre(s.titleAr), s.titleEn))}${s.missing ? missing(tre("لم يُكتب بعد — ناقص.")) : p(s.content)}`).join("")}

${h1(tre("قائمة المراجع ({0}) — References — {1}", styleLabel, input.evidenceLibrary.length))}
${references.length ? `<div class="refs" dir="ltr" lang="en">${references.map((r) => `<p>${esc(r)}</p>`).join("")}</div>` : missing(tre("لم تُضَف مراجع بعد."))}

${h1(tre("الملاحق — Appendices"))}
${appendix.map((b) => `${h2(tre("{0} — {1}", tre(b.headingAr), b.headingEn))}${b.missing ? missing(tre("لم يُكتب بعد — ناقص.")) : b.lines.map((line) => `<p>${esc(line).replace(/\n/g, "<br>")}</p>`).join("")}`).join("")}

${h1(tre("الجدول الزمني — Timeline"))}
${timeline.length
    ? `<table><thead><tr><th>${esc(tre("التاريخ"))}</th><th>${esc(tre("البند"))}</th><th>${esc(tre("الحالة/الوقت"))}</th></tr></thead><tbody>${timeline.map((r) => `<tr><td dir="ltr">${esc(r.date)}</td><td>${esc(r.label)}</td><td>${esc(r.detail)}</td></tr>`).join("")}</tbody></table>`
    : missing(tre("لا مواعيد مسجلة بعد — ناقص."))}`;

  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(input.projectTitle || tre("المقترح البحثي"))}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap" rel="stylesheet">
<style>
@page { size: A4; margin: 18mm 0 20mm; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* الحشوة الجانبية هنا لا بهامش الصفحة: الخادم يرسم بهامش يمين/يسار صفر */
body { font-family: 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif; color: #0A0A0A; font-size: 13.5px; line-height: 1.9; padding: 0 16mm 24px; }
.cover { text-align: center; padding: 72px 0 40px; break-after: page; }
.kicker { color: #52525B; font-size: 12px; font-weight: 700; letter-spacing: .12em; }
.title { font-size: 28px; font-weight: 800; line-height: 1.5; margin: 18px 0 8px; }
.title-en { font-size: 17px; font-weight: 700; color: #52525B; }
.meta { margin: 4px 0; }
h1 { font-size: 17px; font-weight: 800; margin: 30px 0 8px; padding-bottom: 5px; border-bottom: 2px solid #0A0A0A; break-after: avoid; }
h2 { font-size: 15px; font-weight: 700; margin: 20px 0 6px; break-after: avoid; }
h3 { font-size: 13.5px; font-weight: 700; margin: 14px 0 2px; break-after: avoid; }
p { margin: 0 0 8px; }
ul, ol { margin: 0 0 10px; padding-inline-start: 22px; }
ul.plain { list-style: none; padding-inline-start: 0; }
li { margin-bottom: 3px; }
.muted { color: #A1A1AA; font-style: italic; }
.refs p { text-align: left; padding-left: 24px; text-indent: -24px; margin-bottom: 10px; line-height: 1.7; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { text-align: start; padding: 6px 8px; border-bottom: 1.5px solid #0A0A0A; color: #52525B; }
td { padding: 6px 8px; border-bottom: 1px solid #D4D4D8; vertical-align: top; }
tr { break-inside: avoid; }
</style></head><body>${body}</body></html>`;
}

/** ينزّل PDF حقيقيًا كملف .pdf من الخادم؛ وإذا تعذر، يفتح نافذة طباعة
    مخصصة بنفس المحتوى (احتياط مُصرَّح للمستخدم من المستدعي).
    يرمي خطأ إذا فشل الطريقان، عشان الواجهة تعرضه بدل الصمت. */
export async function downloadFullPdf(input: WordExportInput, filename: string): Promise<"server" | "print"> {
  const name = safeExportFilename(filename, "pdf");
  const html = fullExportPdfHtml(input);
  try {
    const token = isSupabaseConfigured ? (await supabase!.auth.getSession()).data.session?.access_token : null;
    if (token) {
      const r = await fetch("/api/minutes-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ html, name }),
      });
      if (r.ok && (r.headers.get("content-type") ?? "").includes("pdf")) {
        downloadBlob(await r.blob(), name);
        return "server";
      }
    }
  } catch {
    /* نكمل للطباعة */
  }
  const w = window.open("", "_blank");
  if (!w) throw new Error("pdf_failed");
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.onload = () => setTimeout(() => w.print(), 400);
  return "print";
}
