import type { jsPDF as JsPDF } from "jspdf";
import { baseDir, visualOrder, type Dir } from "./bidi";
import { appendixLabel, type ABlock, type Appendix, type AppendixSet, type DocStyle } from "./types";
import { parseMd, inlineText } from "../wesyChat/md";

/* PDF حقيقي للملاحق والبحث النهائي (2026-12-10): نص قابل للتحديد والبحث (مو صور)، خط Amiri العربي/اللاتيني،
   تشكيل الحروف من jsPDF + ترتيب ثنائي الاتجاه من bidi.ts، جداول تكمل على الصفحات مع تكرار الرأس، مربعات استبيان،
   رسوم بيانية متجهة، صور، سطور توقيع، غلاف، فهرس بروابط، ترويسة، وأرقام صفحات. */

export interface PdfMeta {
  researchTitle?: string;
  team?: string;
  supervisor?: string;
  date?: string;
}

const CM = 28.3465;
const INK: [number, number, number] = [12, 14, 20];
const NAVY: [number, number, number] = [16, 36, 84];
const BLUE: [number, number, number] = [26, 61, 140];
const MUTED: [number, number, number] = [90, 100, 120];
const LINE: [number, number, number] = [190, 198, 214];
const HEAD_BG: [number, number, number] = [227, 233, 246];

let fontCache: { regular: string; bold: string } | null = null;
const b64 = (buf: ArrayBuffer) => {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
async function fonts() {
  if (fontCache) return fontCache;
  const [r, b] = await Promise.all([fetch("/fonts/Amiri-Regular.ttf"), fetch("/fonts/Amiri-Bold.ttf")]);
  if (!r.ok || !b.ok) throw new Error("font");
  fontCache = { regular: b64(await r.arrayBuffer()), bold: b64(await b.arrayBuffer()) };
  return fontCache;
}

let hooksFixed = false;
/** نشيل ترتيب jsPDF الثنائي وتشكيله التلقائي (نسويهم بنفسنا بالترتيب الصحيح) */
function fixHooks(J: { API: { events: [string, unknown][]; processArabic: unknown } }) {
  if (hooksFixed) return;
  const shape = J.API.processArabic;
  J.API.events = J.API.events.filter(([name, fn]) => !(name === "postProcessText" && String(fn).includes("doBidiReorder")) && !(name === "preProcessText" && fn === shape));
  hooksFixed = true;
}

interface TocEntry {
  label: string;
  page: number;
  level: 0 | 1;
}

class Writer {
  doc: JsPDF;
  st: DocStyle;
  w: number;
  h: number;
  m: number;
  y: number;
  dir: Dir = "rtl";
  toc: TocEntry[] = [];
  private shape: (s: string) => string;

  constructor(doc: JsPDF, st: DocStyle) {
    this.doc = doc;
    this.st = st;
    this.w = doc.internal.pageSize.getWidth();
    this.h = doc.internal.pageSize.getHeight();
    this.m = st.margin * CM;
    this.y = this.top;
    const api = doc as unknown as { processArabic: (s: string) => string };
    this.shape = (s) => api.processArabic(s);
  }
  get top() {
    return this.m + (this.st.header ? 14 : 0);
  }
  get bottom() {
    return this.h - this.m;
  }
  get cw() {
    return this.w - 2 * this.m;
  }
  lh(size = this.st.font) {
    return size * 1.2 * this.st.spacing;
  }
  font(size: number, bold = false, color: [number, number, number] = INK) {
    this.doc.setFont("Amiri", bold ? "bold" : "normal");
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
  }
  width(s: string) {
    return this.doc.getTextWidth(this.shape(s));
  }
  newPage() {
    this.doc.addPage();
    this.y = this.top;
  }
  ensure(h: number) {
    if (this.y + h > this.bottom) this.newPage();
  }
  /** تقسيم الفقرة لأسطر بعرض محدد (بالترتيب المنطقي) */
  wrap(text: string, maxW: number): string[] {
    const out: string[] = [];
    for (const para of text.replace(/\r/g, "").split("\n")) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = "";
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (this.width(next) <= maxW) {
          line = next;
          continue;
        }
        if (line) out.push(line);
        if (this.width(word) <= maxW) line = word;
        else {
          // كلمة أطول من السطر: نقسمها
          let piece = "";
          for (const ch of word) {
            if (this.width(piece + ch) > maxW && piece) {
              out.push(piece);
              piece = ch;
            } else piece += ch;
          }
          line = piece;
        }
      }
      out.push(line);
    }
    return out;
  }
  /** يرسم سطر واحد: x = بداية المنطقة، w = عرضها */
  drawLine(line: string, x: number, w: number, y: number, align: "start" | "center" | "end" = "start", dir: Dir = baseDir(line) === "ltr" && !/[؀-ۿ]/.test(line) ? "ltr" : this.dirOf(line)) {
    const v = visualOrder(this.shape(line), dir);
    const a = align === "center" ? "center" : (align === "start") === (dir === "rtl") ? "right" : "left";
    const px = a === "center" ? x + w / 2 : a === "right" ? x + w : x;
    this.doc.text(v, px, y, { align: a });
  }
  dirOf(text: string): Dir {
    return /[؀-ۿ]/.test(text) ? (baseDir(text) === "ltr" && this.dir === "ltr" ? "ltr" : baseDir(text)) : "ltr";
  }
  para(text: string, opts: { size?: number; bold?: boolean; align?: "start" | "center"; color?: [number, number, number]; indent?: number; gapAfter?: number } = {}) {
    const size = opts.size ?? this.st.font;
    this.font(size, opts.bold, opts.color);
    const indent = opts.indent ?? 0;
    const lines = this.wrap(text, this.cw - indent);
    const dir = /[؀-ۿ]/.test(text) ? baseDir(text) : "ltr";
    for (const l of lines) {
      this.ensure(this.lh(size));
      this.y += size;
      const x = dir === "rtl" ? this.m : this.m + indent;
      this.drawLine(l, x, this.cw - indent, this.y, opts.align ?? "start", dir);
      this.y += this.lh(size) - size;
    }
    this.y += opts.gapAfter ?? size * 0.5;
  }
  heading(text: string, size = this.st.font + 2) {
    this.ensure(this.lh(size) * 2);
    this.y += size * 0.4;
    this.para(text, { size, bold: true, color: NAVY, gapAfter: size * 0.3 });
  }
  list(items: string[], ordered = false) {
    this.font(this.st.font);
    for (const [i, it] of items.entries()) {
      const mark = ordered ? `${i + 1}.` : "•";
      const dir = /[؀-ۿ]/.test(it) ? baseDir(it) : "ltr";
      const indent = 18;
      const lines = this.wrap(it, this.cw - indent);
      lines.forEach((l, j) => {
        this.ensure(this.lh());
        this.y += this.st.font;
        if (j === 0) this.drawLine(mark, dir === "rtl" ? this.m + this.cw - indent : this.m, indent - 4, this.y, "start", dir);
        this.drawLine(l, dir === "rtl" ? this.m : this.m + indent, this.cw - indent, this.y, "start", dir);
        this.y += this.lh() - this.st.font;
      });
    }
    this.y += this.st.font * 0.5;
  }
  /** جدول: عرض الأعمدة حسب محتواها، والرأس يتكرر لو انقسم على صفحتين. بالعربي العمود الأول يمين */
  table(columns: string[], rows: string[][], opts: { caption?: string; rtl?: boolean; fixed?: number[]; onCell?: (col: number, x: number, y: number, w: number, h: number) => void } = {}) {
    const size = Math.max(8, this.st.font - 2);
    const pad = 4;
    const rtl = opts.rtl ?? this.dir === "rtl";
    if (opts.caption) this.para(opts.caption, { size: size + 1, bold: true, color: NAVY, gapAfter: 4 });
    this.font(size);
    const n = columns.length;
    let widths: number[];
    if (opts.fixed) widths = opts.fixed;
    else {
      // أقل عرض = أطول كلمة بالعمود (عشان ما تنقسم الكلمات)، والباقي حسب طول المحتوى
      const cellsOf = (j: number) => [columns[j], ...rows.map((r) => r[j] ?? "")];
      const minW = columns.map((_, j) => Math.min(130, Math.max(28, ...cellsOf(j).flatMap((c) => c.split(/\s+/)).map((w) => this.width(w) + 2 * pad + 2))));
      const natural = columns.map((_, j) => Math.max(minW[j], Math.min(Math.max(...cellsOf(j).map((c) => this.width(c))) + 2 * pad, 320)));
      const sumMin = minW.reduce((x, y) => x + y, 0);
      if (sumMin >= this.cw) widths = minW.map((x) => (x / sumMin) * this.cw);
      else {
        const extra = natural.map((x, j) => x - minW[j]);
        const sumExtra = extra.reduce((x, y) => x + y, 0) || 1;
        const room = Math.min(this.cw - sumMin, sumExtra);
        widths = minW.map((x, j) => x + (extra[j] / sumExtra) * room);
        const used = widths.reduce((x, y) => x + y, 0);
        widths = widths.map((x) => (x / used) * this.cw);
      }
    }
    const xs: number[] = [];
    let acc = this.m;
    const order = rtl ? [...widths.keys()].reverse() : [...widths.keys()];
    for (const j of order) {
      xs[j] = acc;
      acc += widths[j];
    }
    const lineH = size * 1.25;
    const rowLines = (cells: string[]) => cells.map((c, j) => this.wrap(c ?? "", widths[j] - 2 * pad));
    const drawRow = (cells: string[], header: boolean) => {
      this.font(size, header, header ? NAVY : INK);
      const wrapped = rowLines(cells);
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH + 2 * pad;
      if (this.y + h > this.bottom) {
        this.newPage();
        if (!header) drawRow(columns, true);
        this.font(size, header, header ? NAVY : INK);
      }
      if (header) {
        this.doc.setFillColor(...HEAD_BG);
        this.doc.rect(this.m, this.y, this.cw, h, "F");
      }
      for (let j = 0; j < n; j++) {
        this.doc.setDrawColor(...LINE);
        this.doc.setLineWidth(0.5);
        this.doc.rect(xs[j], this.y, widths[j], h);
        wrapped[j].forEach((l, k) => this.drawLine(l, xs[j] + pad, widths[j] - 2 * pad, this.y + pad + size + k * lineH - 2, header ? "center" : "start", /[؀-ۿ]/.test(l) ? baseDir(l) : rtl && !/[A-Za-z]/.test(l) ? "rtl" : "ltr"));
        if (!header) opts.onCell?.(j, xs[j], this.y, widths[j], h);
      }
      this.y += h;
    };
    drawRow(columns, true);
    for (const r of rows) drawRow(columns.map((_, j) => r[j] ?? ""), false);
    this.y += this.st.font * 0.8;
  }
  box(x: number, y: number, s = 9) {
    this.doc.setDrawColor(...INK);
    this.doc.setLineWidth(0.7);
    this.doc.rect(x, y, s, s);
  }
  likert(scale: string[], items: string[]) {
    const rtl = this.dir === "rtl";
    const colW = Math.min(58, (this.cw * 0.5) / scale.length);
    const widths = [24, this.cw - colW * scale.length - 24, ...scale.map(() => colW)];
    // خانات الدرجات فاضية بالجدول، ونرسم مربع اختيار بنص كل وحدة
    this.table(["#", rtl ? "العبارة" : "Statement", ...scale], items.map((t, i) => [String(i + 1), t, ...scale.map(() => "")]), {
      fixed: widths,
      rtl,
      onCell: (col, x, y, w, h) => {
        if (col >= 2) this.box(x + w / 2 - 4.5, y + h / 2 - 4.5);
      },
    });
  }
  choice(q: string, options: string[]) {
    this.para(q, { bold: true, gapAfter: 2 });
    this.font(this.st.font);
    const dir = /[؀-ۿ]/.test(q + options.join(" ")) ? "rtl" : "ltr";
    for (const o of options) {
      this.ensure(this.lh());
      this.y += this.st.font;
      const bx = dir === "rtl" ? this.m + this.cw - 12 : this.m + 4;
      this.box(bx, this.y - 8.5);
      this.drawLine(o, dir === "rtl" ? this.m : this.m + 20, this.cw - 20, this.y, "start", dir);
      this.y += this.lh() - this.st.font;
    }
    this.y += this.st.font * 0.5;
  }
  open(q: string, lines: number) {
    this.para(q, { bold: true, gapAfter: 4 });
    this.doc.setDrawColor(...LINE);
    this.doc.setLineWidth(0.6);
    for (let i = 0; i < lines; i++) {
      this.ensure(22);
      this.y += 20;
      this.doc.line(this.m, this.y, this.m + this.cw, this.y);
    }
    this.y += this.st.font;
  }
  sign(lines: string[]) {
    this.y += 8;
    for (const l of lines) {
      this.ensure(34);
      this.y += 26;
      this.font(this.st.font);
      const dir: Dir = /[؀-ۿ]/.test(l) ? "rtl" : "ltr";
      const labelW = Math.min(this.width(`${l}:`) + 8, this.cw / 2);
      this.drawLine(`${l}:`, dir === "rtl" ? this.m + this.cw - labelW : this.m, labelW, this.y, "start", dir);
      this.doc.setDrawColor(...INK);
      this.doc.setLineWidth(0.6);
      if (dir === "rtl") this.doc.line(this.m + this.cw * 0.25, this.y + 2, this.m + this.cw - labelW - 6, this.y + 2);
      else this.doc.line(this.m + labelW + 6, this.y + 2, this.m + this.cw * 0.75, this.y + 2);
    }
    this.y += this.st.font;
  }
  chart(title: string, bars: { label: string; value: number }[], unit = "") {
    if (!bars.length) return;
    const size = Math.max(8, this.st.font - 2);
    const rowH = 18;
    const h = bars.length * rowH + 40;
    this.ensure(h);
    this.para(title, { bold: true, color: NAVY, size: size + 1, gapAfter: 6, align: "center" });
    this.font(size);
    const rtl = this.dir === "rtl";
    const labelW = Math.min(150, this.cw * 0.32);
    const valW = 40;
    const barW = this.cw - labelW - valW - 10;
    const max = Math.max(...bars.map((b) => b.value), 1);
    const x0 = rtl ? this.m + valW : this.m + labelW + 6;
    this.doc.setDrawColor(...LINE);
    this.doc.setLineWidth(0.5);
    const axisX = rtl ? x0 + barW : x0;
    this.doc.line(axisX, this.y - 2, axisX, this.y + bars.length * rowH);
    for (const b of bars) {
      const w = Math.max(1.5, (b.value / max) * barW);
      this.doc.setFillColor(...BLUE);
      this.doc.rect(rtl ? x0 + barW - w : x0, this.y + 3, w, rowH - 7, "F");
      this.font(size);
      this.drawLine(b.label, rtl ? this.m + this.cw - labelW : this.m, labelW, this.y + rowH - 6, "start");
      const vx = rtl ? x0 + barW - w - valW - 4 : x0 + w + 4;
      this.drawLine(String(b.value), vx, valW, this.y + rowH - 6, rtl ? "end" : "start", "ltr");
      this.y += rowH;
    }
    if (unit) {
      this.font(size - 1, false, MUTED);
      this.y += 12;
      this.drawLine(unit, this.m, this.cw, this.y, "center");
    }
    this.y += this.st.font;
  }
  image(data: string, caption?: string, w?: number, h?: number) {
    const fmt = /^data:image\/png/i.test(data) ? "PNG" : /^data:image\/webp/i.test(data) ? "WEBP" : "JPEG";
    const ratio = w && h ? h / w : 0.6;
    const dw = Math.min(this.cw, w ? w : this.cw);
    let dh = dw * ratio;
    const maxH = (this.bottom - this.top) * 0.6;
    const scale = dh > maxH ? maxH / dh : 1;
    dh *= scale;
    const ww = dw * scale;
    this.ensure(dh + 30);
    try {
      this.doc.addImage(data, fmt, this.m + (this.cw - ww) / 2, this.y, ww, dh);
    } catch {
      /* صورة تالفة: نتجاهلها */
    }
    this.y += dh + 6;
    if (caption) this.para(caption, { size: this.st.font - 2, color: MUTED, align: "center" });
  }
  block(b: ABlock) {
    switch (b.t) {
      case "h":
        return this.heading(b.text, this.st.font + 1);
      case "p":
        return this.para(b.text);
      case "list":
        return this.list(b.items, b.ordered);
      case "table":
        return this.table(b.columns, b.rows, { caption: b.caption });
      case "likert":
        return this.likert(b.scale, b.items);
      case "choice":
        return this.choice(b.q, b.options);
      case "open":
        return this.open(b.q, b.lines);
      case "chart":
        return this.chart(b.title, b.bars, b.unit);
      case "image":
        return this.image(b.data, b.caption, b.w, b.h);
      case "sign":
        return this.sign(b.lines);
    }
  }
}

async function newDoc(style: DocStyle) {
  const mod = await import("jspdf");
  const J = mod.jsPDF as unknown as { new (o: object): JsPDF; API: { events: [string, unknown][]; processArabic: unknown } };
  fixHooks(J);
  const f = await fonts();
  const doc = new J({ unit: "pt", format: style.page === "Letter" ? "letter" : "a4", compress: true });
  doc.addFileToVFS("Amiri-Regular.ttf", f.regular);
  doc.addFont("Amiri-Regular.ttf", "Amiri", "normal");
  doc.addFileToVFS("Amiri-Bold.ttf", f.bold);
  doc.addFont("Amiri-Bold.ttf", "Amiri", "bold");
  doc.setFont("Amiri", "normal");
  return doc;
}

/** الغلاف والفهرس قبل المحتوى، والترويسة وأرقام الصفحات على كل صفحة (إلا الغلاف) */
function finish(wr: Writer, opts: { coverTitle: string; meta: PdfMeta; rtl: boolean; toc: boolean; cover: boolean }) {
  const { doc, st } = wr;
  const ar = opts.rtl;
  // الفهرس
  let tocPages = 0;
  const entries = wr.toc;
  const rowH = st.font * 1.9;
  if (opts.toc && entries.length) {
    const usable = wr.bottom - wr.top - 60;
    tocPages = Math.max(1, Math.ceil((entries.length * rowH) / usable));
  }
  const coverPages = opts.cover ? 1 : 0;
  const shift = tocPages + coverPages;
  for (let i = 0; i < shift; i++) doc.insertPage(1);
  if (opts.cover) {
    doc.setPage(1);
    wr.y = wr.h * 0.3;
    wr.para(opts.coverTitle, { size: 26, bold: true, color: NAVY, align: "center", gapAfter: 18 });
    if (opts.meta.researchTitle) wr.para(opts.meta.researchTitle, { size: 16, align: "center", gapAfter: 30 });
    const lines = [opts.meta.team, opts.meta.supervisor, opts.meta.date].filter(Boolean) as string[];
    for (const l of lines) wr.para(l, { size: 13, color: MUTED, align: "center", gapAfter: 6 });
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(1.2);
    doc.line(wr.w / 2 - 60, wr.h * 0.3 - 30, wr.w / 2 + 60, wr.h * 0.3 - 30);
  }
  if (tocPages) {
    let page = coverPages + 1;
    doc.setPage(page);
    wr.y = wr.top;
    wr.para(ar ? "الفهرس" : "Table of Contents", { size: 18, bold: true, color: NAVY, align: "center", gapAfter: 20 });
    for (const e of entries) {
      if (wr.y + rowH > wr.bottom) {
        page++;
        doc.setPage(page);
        wr.y = wr.top;
      }
      const num = String(e.page + shift);
      wr.font(st.font, e.level === 0);
      wr.y += st.font;
      const numW = 30;
      const indent = e.level === 1 ? 16 : 0;
      const textW = wr.cw - numW - indent;
      const label = wr.wrap(e.label, textW)[0] ?? e.label;
      const eDir: Dir = /[؀-ۿ]/.test(label) ? "rtl" : "ltr";
      if (ar) {
        wr.drawLine(label, wr.m + numW, textW, wr.y, eDir === "ltr" ? "end" : "start", eDir);
        wr.drawLine(num, wr.m, numW, wr.y, "start", "ltr");
      } else {
        wr.drawLine(label, wr.m + indent, textW, wr.y, "start", eDir);
        wr.drawLine(num, wr.m + wr.cw - numW, numW, wr.y, "end", "ltr");
      }
      // سطر نقاط + رابط للصفحة
      doc.setDrawColor(...LINE);
      doc.setLineDashPattern([1, 2], 0);
      doc.line(ar ? wr.m + numW : wr.m + indent + Math.min(wr.width(label) + 6, textW), wr.y + 2, ar ? wr.m + numW + textW - Math.min(wr.width(label) + 6, textW) : wr.m + wr.cw - numW, wr.y + 2);
      doc.setLineDashPattern([], 0);
      doc.link(wr.m, wr.y - st.font, wr.cw, rowH, { pageNumber: e.page + shift });
      wr.y += rowH - st.font;
    }
  }
  // ترويسة وأرقام
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    if (opts.cover && p === 1) continue;
    doc.setPage(p);
    if (st.header) {
      wr.font(9, false, MUTED);
      wr.drawLine(st.header, wr.m, wr.cw, wr.m - 4, "center");
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.4);
      doc.line(wr.m, wr.m + 2, wr.w - wr.m, wr.m + 2);
    }
    if (st.numbers !== "none") {
      wr.font(10, false, MUTED);
      const label = String(p);
      const y = wr.h - wr.m / 2;
      const outerRight = (p % 2 === 1) !== ar;
      if (st.numbers === "center") wr.drawLine(label, 0, wr.w, y, "center", "ltr");
      else wr.drawLine(label, outerRight ? wr.w - wr.m - 40 : wr.m, 40, y, outerRight ? "end" : "start", "ltr");
    }
  }
}

function renderAppendix(wr: Writer, a: Appendix, i: number, first: boolean) {
  wr.dir = a.lang === "ar" ? "rtl" : "ltr";
  if (!first) wr.newPage();
  const label = appendixLabel(a, i, wr.st);
  wr.toc.push({ label, page: wr.doc.getNumberOfPages(), level: 1 });
  wr.para(label, { size: wr.st.font + 5, bold: true, color: NAVY, align: "center", gapAfter: wr.st.font });
  for (const b of a.blocks) wr.block(b);
}

const pick = (set: AppendixSet, ids: string[] | null) => (ids ? set.appendices.filter((a) => ids.includes(a.id)) : set.appendices);

/** PDF للملاحق: ملحق واحد أو كلها بملف واحد (بغلاف وفهرس لو أكثر من ملحق) */
export async function appendixPdf(set: AppendixSet, ids: string[] | null, meta: PdfMeta = {}): Promise<Blob> {
  const list = pick(set, ids);
  const doc = await newDoc(set.style);
  const wr = new Writer(doc, set.style);
  const indexOf = (a: Appendix) => set.appendices.findIndex((x) => x.id === a.id);
  list.forEach((a, k) => renderAppendix(wr, a, indexOf(a), k === 0));
  const ar = (list[0]?.lang ?? "ar") === "ar";
  const many = list.length > 1;
  finish(wr, { coverTitle: ar ? "ملاحق البحث" : "Appendices", meta, rtl: ar, toc: many && set.style.toc, cover: many && set.style.cover });
  return doc.output("blob");
}

export interface FinalSection {
  title: string;
  content: string;
}

/** البحث النهائي كامل: غلاف، فهرس، الأقسام، المراجع، ثم الملاحق المدموجة */
export async function finalPdf(input: { set: AppendixSet; sections: FinalSection[]; references: string[]; meta: PdfMeta; lang: "ar" | "en" }): Promise<Blob> {
  const { set } = input;
  const doc = await newDoc(set.style);
  const wr = new Writer(doc, set.style);
  wr.dir = input.lang === "ar" ? "rtl" : "ltr";
  let first = true;
  for (const s of input.sections) {
    if (!s.content.trim()) continue;
    if (!first) wr.newPage();
    first = false;
    wr.toc.push({ label: s.title, page: doc.getNumberOfPages(), level: 0 });
    wr.heading(s.title, set.style.font + 5);
    for (const b of parseMd(s.content.replace(/\s*\[يحتاج مصدر\]/g, ""))) {
      if (b.t === "h") wr.heading(inlineText(b.inl));
      else if (b.t === "p" || b.t === "quote") wr.para(inlineText(b.inl));
      else if (b.t === "ul" || b.t === "ol") wr.list(b.items.map(inlineText), b.t === "ol");
      else if (b.t === "table") wr.table(b.head.map(inlineText), b.rows.map((r) => r.map(inlineText)));
    }
  }
  if (input.references.length) {
    wr.newPage();
    wr.toc.push({ label: input.lang === "ar" ? "المراجع" : "References", page: doc.getNumberOfPages(), level: 0 });
    wr.heading(input.lang === "ar" ? "المراجع" : "References", set.style.font + 5);
    const prev = wr.dir;
    wr.dir = "ltr";
    for (const r of input.references) wr.para(r, { indent: 0, gapAfter: 6 });
    wr.dir = prev;
  }
  const apps = set.appendices.filter((a) => a.include);
  if (apps.length) {
    wr.newPage();
    wr.toc.push({ label: input.lang === "ar" ? "الملاحق" : "Appendices", page: doc.getNumberOfPages(), level: 0 });
    wr.y = wr.h * 0.42;
    wr.para(input.lang === "ar" ? "الملاحق" : "Appendices", { size: 26, bold: true, color: NAVY, align: "center" });
    apps.forEach((a) => renderAppendix(wr, a, set.appendices.findIndex((x) => x.id === a.id), false));
  }
  finish(wr, { coverTitle: input.meta.researchTitle || (input.lang === "ar" ? "البحث" : "Research Report"), meta: { ...input.meta, researchTitle: "" }, rtl: input.lang === "ar", toc: set.style.toc, cover: true });
  return doc.output("blob");
}
