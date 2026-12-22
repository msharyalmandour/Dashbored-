/* المخرجات (2026-12-09): مواصفة واحدة ← ملف Word أو PDF أو PowerPoint أو Excel حقيقي بالمتصفح.
   المواصفة تنحفظ بجدول project_outputs، والملف ينبني من جديد كل ما تنزّلونه (دايمًا من آخر بيانات محفوظة بالمواصفة). */

export interface DocBlock {
  heading?: string;
  level?: 1 | 2;
  paragraphs?: string[];
  bullets?: string[];
  table?: { columns: string[]; rows: string[][] };
  /** فقرة تحتاج مصدر — تطلع بعلامة واضحة بالملف */
  flags?: number[];
}
export interface DocSpec {
  type: "document";
  title: string;
  subtitle?: string;
  rtl?: boolean;
  blocks: DocBlock[];
  references?: string[];
}
export interface DeckSpec {
  type: "deck";
  title: string;
  subtitle?: string;
  rtl?: boolean;
  slides: { title: string; bullets: string[]; notes?: string }[];
}
export interface SheetSpec {
  type: "sheet";
  title: string;
  rtl?: boolean;
  sheets: { name: string; columns: string[]; rows: (string | number)[][] }[];
}
export type OutputSpec = DocSpec | DeckSpec | SheetSpec;

export const NEEDS_SOURCE_MARK = "[يحتاج مصدر]";

export function safeFileName(title: string, ext: string): string {
  const base = title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "wesync";
  return `${base}.${ext}`;
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

// ───────── Word ─────────
export async function buildDocx(spec: DocSpec): Promise<Blob> {
  const { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } = await import("docx");
  const rtl = spec.rtl ?? hasArabic(spec.title);
  const FONT = { ascii: "Times New Roman", hAnsi: "Times New Roman", cs: "Arial", eastAsia: "Arial" };
  const run = (text: string, o: { bold?: boolean; size?: number; color?: string; italics?: boolean } = {}) =>
    new TextRun({ text, bold: o.bold, italics: o.italics, size: o.size ?? 24, color: o.color, font: FONT, rightToLeft: rtl });
  const para = (text: string, o: { bold?: boolean; size?: number; after?: number; flag?: boolean } = {}) =>
    new Paragraph({
      bidirectional: rtl,
      alignment: rtl ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED,
      spacing: { after: o.after ?? 160, line: 360 },
      children: [run(text, o), ...(o.flag ? [run(` ${NEEDS_SOURCE_MARK}`, { bold: true, color: "B45309", size: 20 })] : [])],
    });
  const border = { style: BorderStyle.SINGLE, size: 4, color: "0A0A0A" };
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, bidirectional: rtl, children: [run(spec.title, { bold: true, size: 32 })] }),
  ];
  if (spec.subtitle) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 320 }, bidirectional: rtl, children: [run(spec.subtitle, { size: 22, color: "555555" })] }));
  for (const b of spec.blocks) {
    if (b.heading)
      children.push(
        new Paragraph({
          heading: b.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_1,
          bidirectional: rtl,
          alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
          spacing: { before: 240, after: 120 },
          children: [run(b.heading, { bold: true, size: b.level === 2 ? 24 : 28 })],
        }),
      );
    (b.paragraphs ?? []).forEach((p, i) => children.push(para(p, { flag: b.flags?.includes(i) })));
    for (const item of b.bullets ?? []) children.push(new Paragraph({ bullet: { level: 0 }, bidirectional: rtl, spacing: { after: 80 }, children: [run(item)] }));
    if (b.table) {
      const cell = (text: string, header: boolean) =>
        new TableCell({
          borders: { top: border, bottom: border, left: border, right: border },
          shading: header ? { type: ShadingType.CLEAR, color: "auto", fill: "D9D9D9" } : undefined,
          margins: { top: 60, bottom: 60, left: 80, right: 80 },
          children: [new Paragraph({ bidirectional: rtl || hasArabic(text), children: [run(text || "—", { bold: header, size: 18 })] })],
        });
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: rtl,
          rows: [new TableRow({ tableHeader: true, children: b.table.columns.map((c) => cell(c, true)) }), ...b.table.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c) => cell(c, false)) }))],
        }),
      );
      children.push(new Paragraph({ children: [] }));
    }
  }
  if (spec.references?.length) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, bidirectional: rtl, spacing: { before: 320, after: 120 }, children: [run(rtl ? "المراجع" : "References", { bold: true, size: 28 })] }));
    for (const r of spec.references)
      children.push(new Paragraph({ indent: { hanging: 720, left: 720 }, spacing: { after: 120, line: 360 }, children: [new TextRun({ text: r, size: 24, font: FONT })] }));
  }
  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 24 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children }],
  });
  return Packer.toBlob(doc);
}

// ───────── PDF (من نافذة طباعة: النص العربي يطلع صح بخطوط المتصفح) ─────────
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function docHtml(spec: DocSpec): string {
  const rtl = spec.rtl ?? hasArabic(spec.title);
  const body = spec.blocks
    .map((b) => {
      let h = b.heading ? `<h${b.level === 2 ? 3 : 2}>${esc(b.heading)}</h${b.level === 2 ? 3 : 2}>` : "";
      h += (b.paragraphs ?? []).map((p, i) => `<p>${esc(p)}${b.flags?.includes(i) ? ` <mark>${NEEDS_SOURCE_MARK}</mark>` : ""}</p>`).join("");
      if (b.bullets?.length) h += `<ul>${b.bullets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
      if (b.table) h += `<table><thead><tr>${b.table.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      return h;
    })
    .join("");
  const refs = spec.references?.length ? `<h2>${rtl ? "المراجع" : "References"}</h2>${spec.references.map((r) => `<p class="ref" dir="ltr">${esc(r)}</p>`).join("")}` : "";
  return `<!doctype html><html lang="${rtl ? "ar" : "en"}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(spec.title)}</title>
<style>@page{margin:22mm}body{font-family:"Times New Roman","IBM Plex Sans Arabic",Arial,sans-serif;color:#000;line-height:1.7;font-size:12pt}h1{text-align:center;font-size:18pt;margin:0 0 4px}.sub{text-align:center;color:#555;margin:0 0 24px}h2{font-size:14pt;margin:22px 0 8px}h3{font-size:12.5pt;margin:16px 0 6px}p{margin:0 0 10px;text-align:justify}table{width:100%;border-collapse:collapse;font-size:9.5pt;margin:8px 0 16px}th,td{border:1px solid #000;padding:4px 6px;vertical-align:top}th{background:#d9d9d9}mark{background:#5B9DFF;font-weight:700;font-size:9pt}.ref{padding-inline-start:28px;text-indent:-28px;text-align:left}</style></head>
<body><h1>${esc(spec.title)}</h1>${spec.subtitle ? `<p class="sub">${esc(spec.subtitle)}</p>` : ""}${body}${refs}</body></html>`;
}

export function printPdf(spec: DocSpec): boolean {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(docHtml(spec));
  w.document.close();
  setTimeout(() => w.print(), 400);
  return true;
}

// ───────── PowerPoint ─────────
export async function buildPptx(spec: DeckSpec): Promise<Blob> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = spec.title;
  const rtl = spec.rtl ?? hasArabic(spec.title);
  if (rtl) pptx.rtlMode = true;
  const font = rtl ? "Arial" : "Calibri";
  const align = rtl ? "right" : "left";
  // ألوان Wesync: أسود-كحلي، أزرق، أبيض (قانون الألوان)
  const BG = "0C0E14";
  const ACCENT = "4C8DF6";
  const cover = pptx.addSlide();
  cover.background = { color: BG };
  cover.addShape("rect", { x: 0.6, y: 3.2, w: 1.2, h: 0.08, fill: { color: ACCENT }, line: { color: ACCENT } });
  cover.addText(spec.title, { x: 0.6, y: 1.6, w: 12, h: 1.5, fontFace: font, fontSize: 36, color: "FFFFFF", align, rtlMode: rtl, valign: "bottom" });
  if (spec.subtitle) cover.addText(spec.subtitle, { x: 0.6, y: 3.5, w: 12, h: 0.8, fontFace: font, fontSize: 18, color: "AEB8C9", align, rtlMode: rtl });
  spec.slides.forEach((s, i) => {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    slide.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.12, fill: { color: "102454" }, line: { color: "102454" } });
    slide.addText(s.title, { x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontFace: font, fontSize: 28, bold: true, color: "0A0A0A", align, rtlMode: rtl });
    if (s.bullets.length)
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
        { x: 0.6, y: 1.5, w: 12.1, h: 5.2, fontFace: font, fontSize: 20, color: "1A1D26", align, rtlMode: rtl, valign: "top", paraSpaceAfter: 10 },
      );
    slide.addText(String(i + 2), { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: "8A93A6", align: "right" });
    if (s.notes) slide.addNotes(s.notes);
  });
  return (await pptx.write({ outputType: "blob" })) as Blob;
}

// ───────── Excel ─────────
export async function buildXlsx(spec: SheetSpec): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Wesync";
  const rtl = spec.rtl ?? hasArabic(spec.title);
  for (const sh of spec.sheets) {
    const ws = wb.addWorksheet(sh.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet", { views: [{ rightToLeft: rtl, state: "frozen", ySplit: 1 }] });
    ws.columns = sh.columns.map((c, i) => ({ header: c, key: `c${i}`, width: Math.min(60, Math.max(12, c.length + 4, ...sh.rows.map((r) => Math.min(60, String(r[i] ?? "").length * 0.9)))) }));
    for (const r of sh.rows) ws.addRow(r);
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF102454" } };
    ws.eachRow((row) => {
      row.alignment = { wrapText: true, vertical: "top" };
    });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: Math.max(1, sh.columns.length) } };
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** ينزّل المخرج بالصيغة المطلوبة. المستند يطلع Word أو PDF، العرض PowerPoint، والجدول Excel */
export async function exportOutput(spec: OutputSpec, kind: "docx" | "pdf" | "pptx" | "xlsx"): Promise<{ ok: boolean; message?: string }> {
  try {
    if (spec.type === "document" && kind === "pdf") return { ok: printPdf(spec), message: "popup" };
    if (spec.type === "document") return download(await buildDocx(spec), safeFileName(spec.title, "docx")), { ok: true };
    if (spec.type === "deck") return download(await buildPptx(spec), safeFileName(spec.title, "pptx")), { ok: true };
    return download(await buildXlsx(spec), safeFileName(spec.title, "xlsx")), { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}
