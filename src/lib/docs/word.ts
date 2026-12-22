import type { Paragraph as P, Table as T } from "docx";
import { INK, hasArabic, isRtl, segs, splitHead, widths, type Block, type Doc } from "./model";

/* Word من وصف المستند. ملاحظات تمنع خراب الملف بالجوال وGoogle Docs وWord:
   - عرض كل جدول وعمود بالنقاط (DXA) مع layout ثابت. النسبة المئوية لحالها تخلي العمود حرف حرف.
   - ما نكتب محاذاة للفقرة العربية: Word يحطها يمين من نفسه، و«right» بفقرة عربية تقلبها يسار.
   - العناوين Heading حقيقية عشان لوحة التنقل وجدول المحتويات بوورد. */

const FONT = { ascii: "Times New Roman", hAnsi: "Times New Roman", cs: "Times New Roman", eastAsia: "Times New Roman" };

export async function docToWord(doc: Doc): Promise<Blob> {
  const d = await import("docx");
  const { AlignmentType, Bookmark, BorderStyle, Document, Footer, Header, HeadingLevel, HeightRule, ImageRun, InternalHyperlink, LineRuleType, Packer, PageNumber, PageOrientation, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TabStopType, TextRun, VerticalAlign, WidthType } = d;

  const page = doc.landscape ? { w: 16838, m: 900 } : { w: 11906, m: 1250 };
  const full = page.w - page.m * 2;
  // البحث 1.5 حسب الروبريك، والنماذج والمحاضر أضيق عشان ما يطلع سطر لحاله بصفحة
  const lead = doc.head === "cover" ? 360 : 312;
  const none = { style: BorderStyle.NONE, size: 0, color: "auto" } as const;
  const hair = { style: BorderStyle.SINGLE, size: 4, color: INK.line } as const;
  const clear = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none } as const;

  /** الأرقام وعلاماتها جنب العربي تنقلب بوورد (38% ← %38، والتاريخ من آخره). علامة اتجاه مخفية تثبتها */
  const steady = (t: string) => `${/^\s*[A-Za-z]/.test(t) ? "" : "\u200E"}${t}${/[A-Za-z\d\s]$/.test(t) ? "" : "\u200E"}`;

  interface R { size?: number; bold?: boolean; color?: string }
  /** العربي أكبر بنقطتين من اللاتيني عشان يبانون بنفس الحجم */
  const runs = (text: string, rtl: boolean, o: R = {}) =>
    segs(text, rtl).map((s) => new TextRun({ text: !rtl ? s.t : !s.rtl ? steady(s.t) : hasArabic(s.t) || !s.t.trim() ? s.t : `\u200F${s.t}\u200F`, font: FONT, size: o.size ?? 24, sizeComplexScript: (o.size ?? 24) + (s.rtl ? 4 : 0), bold: !!o.bold, color: o.color ?? INK.text, rightToLeft: s.rtl || undefined }));

  interface Q extends R { before?: number; after?: number; line?: number; next?: boolean; rtl?: boolean; center?: boolean; indent?: number; hang?: number }
  const para = (text: string, o: Q = {}) => {
    const rtl = o.rtl ?? isRtl(text, doc.rtl);
    return new Paragraph({
      bidirectional: rtl,
      alignment: o.center ? AlignmentType.CENTER : undefined,
      keepNext: o.next,
      spacing: { before: o.before ?? 0, after: o.after ?? 140, line: o.line ?? lead, lineRule: LineRuleType.AUTO },
      indent: o.indent ? { left: o.indent, hanging: o.hang } : undefined,
      children: runs(text, rtl, o),
    });
  };
  const gap = (after = 160) => new Paragraph({ spacing: { before: 0, after, line: 120, lineRule: LineRuleType.AUTO }, children: [] });

  const cell = (children: (P | T)[], w: number, o: { fill?: string; line?: boolean; top?: boolean; pad?: number; mid?: boolean } = {}) =>
    new TableCell({
      width: { size: w, type: WidthType.DXA },
      verticalAlign: o.mid ? VerticalAlign.CENTER : VerticalAlign.TOP,
      shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
      borders: { top: o.top ? hair : none, bottom: o.line ? hair : none, left: none, right: none },
      margins: { top: o.pad ?? 55, bottom: o.pad ?? 55, left: 140, right: 140 },
      children,
    });
  const table = (cols: number[], rows: InstanceType<typeof TableRow>[], rtl = doc.rtl) =>
    new Table({ width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, visuallyRightToLeft: rtl, borders: clear, rows });
  const split = (pct: number[]) => {
    const w = pct.map((x) => Math.floor((x / 100) * full));
    w[w.length - 1] += full - w.reduce((a, b) => a + b, 0);
    return w;
  };
  /** سطور داخل خلية: كل سطر فقرة، والاتجاه لكل سطر لحاله */
  const inCell = (text: string, o: Q = {}) => (text.trim() || "—").split(/\r?\n/).filter((l) => l.trim()).map((l) => para(l.trim(), { after: 0, line: 280, size: 22, ...o }));

  const kv = (rows: [string, string][], wide?: boolean) => {
    const w = split(wide ? [70, 30] : [28, 72]);
    return table(w, rows.map(([a, b], i) => new TableRow({ cantSplit: true, children: [cell(inCell(a, wide ? { rtl: doc.rtl } : { bold: true, color: INK.muted, rtl: doc.rtl }), w[0], { line: true, top: !i }), cell(inCell(b, { rtl: b.length < 40 ? doc.rtl : undefined, bold: wide }), w[1], { line: true, top: !i })] })));
  };

  let mark = 0;
  const heads: { id: string; num: string; main: string }[] = [];
  const render = (b: Block): (P | T)[] => {
    switch (b.k) {
      case "h": {
        const { num, main, alt } = splitHead(b.text);
        const rtl = isRtl(main, doc.rtl);
        if (b.level === 3)
          return [new Paragraph({ heading: HeadingLevel.HEADING_3, bidirectional: rtl, keepNext: true, spacing: { before: 240, after: 60, line: 320, lineRule: LineRuleType.AUTO }, children: [...(num ? runs(`${num}.  `, rtl, { bold: true, color: INK.blue }) : []), ...runs(main, rtl, { bold: true, color: INK.navy }), ...(alt ? runs(`   ${alt}`, rtl, { size: 19, color: INK.muted }) : [])] })];
        const one = b.level === 1;
        const id = `s${++mark}`;
        if (one) heads.push({ id, num, main });
        const line = one ? { bottom: { style: BorderStyle.SINGLE, size: 8, color: INK.navy, space: 6 } } : undefined;
        return [
          new Paragraph({
            heading: one ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, bidirectional: rtl, keepNext: true, pageBreakBefore: b.page,
            spacing: { before: b.page ? 0 : one ? 400 : 300, after: alt ? 0 : one ? 170 : 90, line: 340, lineRule: LineRuleType.AUTO }, border: alt ? undefined : line,
            children: [new Bookmark({ id, children: [...(num ? runs(`${num}.  `, rtl, { size: one ? 34 : 28, bold: true, color: INK.blue }) : []), ...runs(main, rtl, { size: one ? 34 : 28, bold: true, color: INK.navy })] })],
          }),
          ...(alt ? [new Paragraph({ bidirectional: rtl, keepNext: true, spacing: { before: 0, after: one ? 170 : 90, line: 280, lineRule: LineRuleType.AUTO }, border: line, children: runs(alt, rtl, { size: 21, color: INK.muted }) })] : []),
        ];
      }
      case "p": {
        const rtl = b.rtl ?? isRtl(b.text, doc.rtl);
        const o: R = b.tone === "strong" ? { bold: true } : b.tone === "muted" ? { color: INK.muted, size: 22 } : b.tone === "caption" ? { bold: true, size: 22, color: INK.navy } : {};
        return [new Paragraph({ bidirectional: rtl, keepNext: b.tone === "strong" || b.tone === "caption", spacing: { before: b.tone === "caption" ? 160 : 0, after: 130, line: lead, lineRule: LineRuleType.AUTO }, children: [...runs(b.text, rtl, o), ...(b.flag ? runs(`  ${b.flag}`, rtl, { bold: true, size: 20, color: INK.blue }) : [])] })];
      }
      case "li": {
        const rtl = isRtl(b.text, doc.rtl);
        const left = b.deep ? 960 : 440;
        return [new Paragraph({ bidirectional: rtl, spacing: { after: 60, line: lead, lineRule: LineRuleType.AUTO }, indent: { left, hanging: 440 }, tabStops: [{ type: TabStopType.LEFT, position: left }], children: [...runs(b.mark, rtl, { bold: true, color: INK.blue }), new TextRun({ text: "\t", font: FONT }), ...runs(b.text, rtl)] })];
      }
      case "note":
        return [table([full], [new TableRow({ cantSplit: true, children: [cell([para(b.title, { bold: true, color: INK.blue, size: 22, after: 60, line: 300 }), ...b.text.split(/\r?\n/).filter((l) => l.trim()).map((l) => para(l.trim(), { after: 60 }))], full, { fill: INK.soft, pad: 200 })] })]), gap()];
      case "kv":
        return [kv(b.rows, b.wide), gap()];
      case "table": {
        const w = split(b.w ?? widths(b.cols, b.rows));
        const size = b.cols.length > 4 ? 18 : 21;
        const rtl = isRtl(b.cols.join(" "), doc.rtl);
        return [
          table(w, [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.cols.map((c, i) => cell(inCell(c, { bold: true, color: INK.white, size, line: 270, rtl }), w[i], { fill: INK.navy, mid: true })) }),
            ...b.rows.map((r, n) => new TableRow({ cantSplit: true, children: w.map((x, i) => cell(inCell(r[i] ?? "", { size, line: 270, rtl: (r[i] ?? "").length < 14 ? rtl : undefined }), x, { line: true, fill: n % 2 ? INK.soft : undefined })) })),
          ], rtl),
          gap(),
        ];
      }
      case "refs":
        return b.items.map((r) => {
          const rtl = isRtl(r, false);
          return new Paragraph({ bidirectional: rtl, spacing: { after: 140, line: 340, lineRule: LineRuleType.AUTO }, indent: { left: 560, hanging: 560 }, children: runs(r, rtl) });
        });
      case "sign": {
        const w = split(b.cols.map(() => 100 / b.cols.length));
        return [
          gap(60),
          table(w, [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.cols.map((c, i) => cell(inCell(c, { bold: true, size: 20, color: INK.muted, rtl: doc.rtl }), w[i], { line: true })) }),
            ...b.rows.map((r) => new TableRow({ cantSplit: true, height: { value: 760, rule: HeightRule.ATLEAST }, children: w.map((x, i) => cell(r[i] ? inCell(r[i], { rtl: doc.rtl }) : [gap(0)], x, { line: true, mid: true })) })),
          ]),
          gap(),
        ];
      }
      case "miss":
        return [para(b.text, { color: INK.muted, size: 22, rtl: doc.rtl })];
    }
  };
  const body = doc.blocks.flatMap(render);

  const len = doc.title.length;
  const tRtl = isRtl(doc.title, doc.rtl);
  const logo = (() => {
    const m = /^data:image\/(png|jpe?g|gif);base64,(.+)$/s.exec(doc.logo ?? "");
    if (!m) return [];
    const bytes = Uint8Array.from(atob(m[2].replace(/\s/g, "")), (c) => c.charCodeAt(0));
    return [new Paragraph({ bidirectional: doc.rtl, spacing: { after: 160 }, children: [new ImageRun({ type: m[1] === "png" ? "png" : m[1] === "gif" ? "gif" : "jpg", data: bytes, transformation: { width: 72, height: 72 } })] })];
  })();
  const panel = (h: number, size: number) =>
    table([full], [new TableRow({
      height: { value: h, rule: HeightRule.ATLEAST }, cantSplit: true,
      children: [new TableCell({
        width: { size: full, type: WidthType.DXA }, verticalAlign: VerticalAlign.BOTTOM, borders: { top: none, bottom: none, left: none, right: none },
        shading: { type: ShadingType.CLEAR, color: "auto", fill: INK.navy }, margins: { top: 320, bottom: 320, left: 480, right: 480 },
        children: [
          ...(doc.kicker ? splitHead(doc.kicker).alt ? [para(splitHead(doc.kicker).main, { size: 24, bold: true, color: INK.sky, after: 0, line: 300, rtl: doc.rtl }), para(splitHead(doc.kicker).alt, { size: 20, color: INK.sky, after: 160, line: 280, rtl: doc.rtl })] : [para(doc.kicker, { size: 24, bold: true, color: INK.sky, after: 160, line: 300, rtl: doc.rtl })] : []),
          new Paragraph({ heading: HeadingLevel.TITLE, bidirectional: tRtl, spacing: { after: doc.sub ? 140 : 0, line: 300, lineRule: LineRuleType.AUTO }, children: runs(doc.title, tRtl, { size, bold: true, color: INK.white }) }),
          ...(doc.sub ? [para(doc.sub, { size: 24, color: INK.white, after: 0, line: 320 })] : []),
        ],
      })],
    })]);

  const front: (P | T)[] = [...logo];
  if (doc.head === "cover") front.push(panel(7600, len > 140 ? 40 : len > 80 ? 48 : 58), gap(420));
  else if (doc.head === "band") front.push(panel(1300, len > 70 ? 34 : 42), gap(120));
  else front.push(new Paragraph({ heading: HeadingLevel.TITLE, bidirectional: tRtl, spacing: { after: 320, line: 320, lineRule: LineRuleType.AUTO }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: INK.navy, space: 8 } }, children: runs(doc.title, tRtl, { size: 32, bold: true, color: INK.navy }) }));
  if (doc.meta?.length) front.push(kv(doc.meta), gap(60));
  if (doc.toc) {
    front.push(...render({ k: "h", level: 2, text: doc.toc, page: true }));
    front.push(table([full], heads.map((h) => {
      const rtl = isRtl(h.main, doc.rtl);
      return new TableRow({ cantSplit: true, children: [cell([new Paragraph({ bidirectional: rtl, spacing: { after: 0, line: 300, lineRule: LineRuleType.AUTO }, children: [new InternalHyperlink({ anchor: h.id, children: [...(h.num ? runs(`${h.num}.  `, rtl, { bold: true, color: INK.blue }) : []), ...runs(h.main, rtl)] })] })], full, { line: true })] });
    })));
  }
  const end = doc.stamp ? [para(`${doc.stamp[0]}  ·  ${doc.stamp[1]}`, { bold: true, color: INK.blue, rtl: doc.rtl, before: 160 })] : [];

  const small = (text: string) => runs(text, doc.rtl, { size: 17, color: INK.muted });
  const header = new Header({ children: [new Paragraph({ bidirectional: doc.rtl, spacing: { after: 0 }, border: { bottom: { ...hair, space: 6 } }, children: small(doc.kicker ? splitHead(doc.kicker).main : doc.title.slice(0, 70)) })] });
  const pageNo = [new TextRun({ children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 18, color: INK.muted, font: FONT })];
  const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: pageNo })] });
  const blank = { h: new Header({ children: [new Paragraph({ children: [] })] }), f: new Footer({ children: [new Paragraph({ children: [] })] }) };

  const style = (id: string, name: string) => ({ id, name, basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, bold: true, color: INK.navy } });
  return Packer.toBlob(new Document({
    creator: "Wesync",
    title: doc.title,
    styles: {
      default: { document: { run: { font: FONT, size: 24, sizeComplexScript: 28, color: INK.text }, paragraph: { spacing: { line: 360, lineRule: LineRuleType.AUTO } } } },
      paragraphStyles: [style("Title", "Title"), style("Heading1", "heading 1"), style("Heading2", "heading 2"), style("Heading3", "heading 3")],
    },
    sections: [{
      properties: {
        titlePage: true,
        page: {
          size: doc.landscape ? { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE } : { width: 11906, height: 16838 },
          margin: { top: 1150, bottom: 1000, left: page.m, right: page.m, header: 560, footer: 480 },
        },
      },
      headers: { default: header, first: blank.h },
      footers: { default: footer, first: doc.head === "cover" ? blank.f : footer },
      children: [...front, ...body, ...end],
    }],
  }));
}
