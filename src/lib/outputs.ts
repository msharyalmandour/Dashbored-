import { blobFileName } from "./docs/english";
/* المخرجات (2026-12-09): مواصفة واحدة ← ملف Word أو PDF أو PowerPoint أو Excel حقيقي بالمتصفح.
   المواصفة تنحفظ بجدول project_outputs، والملف ينبني من جديد كل ما تنزّلونه (دايمًا من آخر بيانات محفوظة بالمواصفة). */

import { docToHtml, savePdf } from "./docs/html";
import { hasArabic, textBlocks, type Block, type Doc } from "./docs/model";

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
  a.download = blobFileName(blob, filename);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ───────── Word وPDF: من محرك المستندات (docs/) ─────────
export function specDoc(spec: DocSpec): Doc {
  const rtl = spec.rtl ?? hasArabic(spec.title);
  const blocks: Block[] = spec.blocks.flatMap((b): Block[] => [
    ...(b.heading ? [{ k: "h", level: b.level === 2 ? 2 : 1, text: b.heading } as Block] : []),
    ...(b.paragraphs ?? []).flatMap((text, i): Block[] => {
      const part = textBlocks(text);
      if (b.flags?.includes(i)) {
        const last = part[part.length - 1];
        if (last?.k === "p") last.flag = NEEDS_SOURCE_MARK;
        else part.push({ k: "p", text: NEEDS_SOURCE_MARK, tone: "muted" });
      }
      return part;
    }),
    ...(b.bullets ?? []).map((text): Block => ({ k: "li", mark: "•", text })),
    ...(b.table ? [{ k: "table", cols: b.table.columns, rows: b.table.rows } as Block] : []),
  ]);
  if (spec.references?.length) blocks.push({ k: "h", level: 1, text: rtl ? "المراجع" : "References" }, { k: "refs", items: spec.references });
  // جدول عريض ما ينقرأ بصفحة طولية
  return { title: spec.title, sub: spec.subtitle, rtl, landscape: spec.blocks.some((b) => (b.table?.columns.length ?? 0) > 5), blocks };
}

export const buildDocx = async (spec: DocSpec): Promise<Blob> => (await import("./docs/word")).docToWord(specDoc(spec));
export const docHtml = (spec: DocSpec): string => docToHtml(specDoc(spec));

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
    if (spec.type === "document" && kind === "pdf") {
      const how = await savePdf(specDoc(spec), safeFileName(spec.title, "pdf"));
      return { ok: how !== "failed", message: "popup" };
    }
    if (spec.type === "document") return download(await buildDocx(spec), safeFileName(spec.title, "docx")), { ok: true };
    if (spec.type === "deck") return download(await buildPptx(spec), safeFileName(spec.title, "pptx")), { ok: true };
    return download(await buildXlsx(spec), safeFileName(spec.title, "xlsx")), { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}
