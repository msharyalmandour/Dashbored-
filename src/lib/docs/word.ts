import type { Paragraph as P, Table as T } from "docx";
import { englishDoc, setBlobTitle } from "./english";
import { INK, hasArabic, isRtl, segs, splitHead, widths, type Block, type Doc } from "./model";

/* Word من وصف المستند. ملاحظات تمنع خراب الملف بالجوال وGoogle Docs وWord:
   - عرض كل جدول وعمود بالنقاط (DXA) مع layout ثابت. النسبة المئوية لحالها تخلي العمود حرف حرف.
   - ما نكتب محاذاة للفقرة العربية: Word يحطها يمين من نفسه، و«right» بفقرة عربية تقلبها يسار.
   - العناوين Heading حقيقية عشان لوحة التنقل وجدول المحتويات بوورد. */

const FONT = { ascii: "Times New Roman", hAnsi: "Times New Roman", cs: "Times New Roman", eastAsia: "Times New Roman" };

export async function docToWord(input: Doc): Promise<Blob> {
  const doc = await englishDoc(input);
  const d = await import("docx");
  const { AlignmentType, Bookmark, BorderStyle, Document, Footer, HeadingLevel, HeightRule, ImageRun, InternalHyperlink, LineRuleType, Packer, PageNumber, PageOrientation, Paragraph, Table, TableCell, TableLayoutType, TableRow, TabStopType, TextRun, VerticalAlign, WidthType } = d;

  const page = doc.landscape ? { w: 16838, m: 1000 } : { w: 11906, m: 1440 };
  const full = page.w - page.m * 2;
  // البحث 1.5 حسب الروبريك، والنماذج والمحاضر أضيق عشان ما يطلع سطر لحاله بصفحة
  const lead = doc.cover ? 336 : 300;
  const hair = { style: BorderStyle.SINGLE, size: 4, color: INK.text } as const;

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

  const cell = (children: (P | T)[], w: number, o: { pad?: number; mid?: boolean } = {}) =>
    new TableCell({
      width: { size: w, type: WidthType.DXA },
      verticalAlign: o.mid ? VerticalAlign.CENTER : VerticalAlign.TOP,
      borders: { top: hair, bottom: hair, left: hair, right: hair },
      margins: { top: o.pad ?? 60, bottom: o.pad ?? 60, left: 110, right: 110 },
      children,
    });
  const table = (cols: number[], rows: InstanceType<typeof TableRow>[], rtl = doc.rtl) =>
    new Table({ width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, visuallyRightToLeft: rtl, borders: { top: hair, bottom: hair, left: hair, right: hair, insideHorizontal: hair, insideVertical: hair }, rows });
  const split = (pct: number[]) => {
    const w = pct.map((x) => Math.floor((x / 100) * full));
    w[w.length - 1] += full - w.reduce((a, b) => a + b, 0);
    return w;
  };
  /** سطور داخل خلية: كل سطر فقرة، والاتجاه لكل سطر لحاله */
  const inCell = (text: string, o: Q = {}) => (text.trim() || " ").split(/\r?\n/).filter((l) => l.trim() || text.trim() === "").map((l) => para(l.trim(), { after: 0, line: 264, size: 21, ...o }));
  /** سطر بالنص (الغلاف وعناوين الملاحق) */
  const mid = (text: string, size: number, o: Q = {}) => para(text, { size, bold: true, center: true, line: 300, after: 140, ...o });

  let mark = 0;
  const heads: { id: string; text: string }[] = [];
  const render = (b: Block): (P | T)[] => {
    switch (b.k) {
      case "h": {
        const { num, main, alt } = splitHead(b.text);
        const text = `${num ? `${num}. ` : ""}${main}${alt ? ` (${alt})` : ""}`;
        const rtl = isRtl(main, doc.rtl);
        const id = `s${++mark}`;
        if (b.level === 1 || b.toc) heads.push({ id, text: b.toc ?? text });
        const size = b.big ? 40 : b.level === 1 ? 32 : b.level === 2 ? 26 : 24;
        return [new Paragraph({
          heading: b.level === 1 ? HeadingLevel.HEADING_1 : b.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
          bidirectional: rtl, keepNext: true, pageBreakBefore: b.page || b.big, alignment: b.big ? AlignmentType.CENTER : undefined,
          spacing: { before: b.page || b.big ? 0 : b.level === 1 ? 320 : 220, after: b.big ? 260 : b.level === 1 ? 160 : 100, line: 288, lineRule: LineRuleType.AUTO },
          children: [new Bookmark({ id, children: runs(text, rtl, { size, bold: true }) })],
        })];
      }
      case "p": {
        const rtl = b.rtl ?? isRtl(b.text, doc.rtl);
        const strong = b.tone === "strong" || b.tone === "caption";
        const o: R = strong ? { bold: true } : b.tone === "muted" ? { color: INK.soft } : {};
        return [new Paragraph({ bidirectional: rtl, keepNext: strong, alignment: strong ? undefined : AlignmentType.BOTH, spacing: { before: strong ? 120 : 0, after: 170, line: lead, lineRule: LineRuleType.AUTO }, children: [...(b.lead ? runs(`${b.lead} `, rtl, { bold: true }) : []), ...runs(b.text, rtl, o), ...(b.flag ? runs(`  ${b.flag}`, rtl, { bold: true, size: 20 }) : [])] })];
      }
      case "li": {
        const rtl = isRtl(b.text, doc.rtl);
        const left = b.deep ? 900 : 440;
        return [new Paragraph({ bidirectional: rtl, spacing: { after: 90, line: lead, lineRule: LineRuleType.AUTO }, indent: { left, hanging: 440 }, tabStops: [{ type: TabStopType.LEFT, position: left }], children: [...runs(b.mark, rtl), new TextRun({ text: "\t", font: FONT }), ...runs(b.text, rtl)] })];
      }
      case "kv": {
        const w = split([b.w ?? 36, 100 - (b.w ?? 36)]);
        return [table(w, b.rows.map(([a, v]) => new TableRow({ cantSplit: true, children: [cell(inCell(a, { bold: true, rtl: doc.rtl }), w[0]), cell(inCell(v, { rtl: v.length < 40 ? doc.rtl : undefined }), w[1])] }))), gap()];
      }
      case "table": {
        const w = split(b.w ?? widths(b.cols, b.rows));
        const size = b.cols.length > 5 ? 18 : 21;
        const rtl = isRtl(b.cols.join(" "), doc.rtl);
        return [
          table(w, [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.cols.map((c, i) => cell(inCell(c, { bold: true, size, rtl, center: true }), w[i], { pad: 90, mid: true })) }),
            ...b.rows.map((r) => new TableRow({ cantSplit: true, children: w.map((x, i) => cell(inCell(r[i] ?? "", { size, center: b.mid && i > 0, rtl: /^[^☐]{0,13}$/.test(r[i] ?? "") ? rtl : undefined }), x, { mid: b.mid })) })),
          ], rtl),
          gap(),
        ];
      }
      case "refs":
        return b.items.map((r) => {
          const rtl = isRtl(r, false);
          return new Paragraph({ bidirectional: rtl, spacing: { after: 160, line: 312, lineRule: LineRuleType.AUTO }, indent: { left: 560, hanging: 560 }, children: runs(r, rtl) });
        });
      case "sign": {
        const w = split(b.cols.map(() => 100 / b.cols.length));
        return [
          gap(60),
          table(w, [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.cols.map((c, i) => cell(inCell(c, { bold: true, rtl: doc.rtl }), w[i])) }),
            ...b.rows.map((r) => new TableRow({ cantSplit: true, height: { value: 560, rule: HeightRule.ATLEAST }, children: w.map((x, i) => cell(inCell(r[i] ?? "", { rtl: doc.rtl }), x, { mid: true })) })),
          ]),
          gap(),
        ];
      }
      case "miss":
        return [para(b.text, { color: INK.soft, rtl: doc.rtl })];
    }
  };
  // الجسم أول، عشان المحتويات تعرف العناوين
  const lead0 = (doc.front ?? []).flatMap(render);
  const body = doc.blocks.flatMap(render);

  const logo = (() => {
    const m = /^data:image\/(png|jpe?g|gif);base64,(.+)$/s.exec(doc.logo ?? "");
    if (!m) return [];
    const bytes = Uint8Array.from(atob(m[2].replace(/\s/g, "")), (c) => c.charCodeAt(0));
    return [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: m[1] === "png" ? "png" : m[1] === "gif" ? "gif" : "jpg", data: bytes, transformation: { width: 80, height: 80 } })] })];
  })();
  const org = (rows: string[]) => rows.map((t) => para(t, { size: 22, bold: true, after: 60, line: 276 }));
  const title = (size: number, o: { page?: boolean; before?: number } = {}) => {
    const rtl = isRtl(doc.title, doc.rtl);
    return new Paragraph({ heading: HeadingLevel.TITLE, bidirectional: rtl, alignment: AlignmentType.CENTER, pageBreakBefore: o.page, spacing: { before: o.before ?? 0, after: doc.sub ? 80 : 280, line: 340, lineRule: LineRuleType.AUTO }, children: runs(doc.title, rtl, { size, bold: true }) });
  };

  const front: (P | T)[] = [];
  if (doc.cover) {
    const c = doc.cover;
    front.push(...org(c.org), gap(500), ...logo, ...c.lines.map((t) => mid(t, 28, { after: 200 })));
    for (const g of c.groups) front.push(mid(g.title, 40, { before: 420, after: 200 }), ...g.lines.map((t) => mid(t, 24, { after: 110 })));
    if (c.foot) front.push(mid(c.foot, 32, { before: 520 }));
    front.push(title(doc.title.length > 140 ? 34 : 42, { page: true }));
  } else front.push(...org(doc.org ?? []), ...logo, title(34, { before: doc.org ? 240 : 0 }));
  if (doc.sub) front.push(mid(doc.sub, 24, { bold: false, after: 280 }));
  if (doc.meta?.length) front.push(...render({ k: "kv", rows: doc.meta }));
  front.push(...lead0);
  if (doc.toc) {
    front.push(new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 260 }, children: runs(doc.toc, doc.rtl, { size: 32, bold: true }) }));
    for (const h of heads) {
      const rtl = isRtl(h.text, doc.rtl);
      front.push(new Paragraph({ bidirectional: rtl, spacing: { after: 120, line: 300, lineRule: LineRuleType.AUTO }, children: [new InternalHyperlink({ anchor: h.id, children: runs(h.text, rtl) })] }));
    }
  }
  const end = doc.stamp ? [para(`${doc.stamp[0]}: ${doc.stamp[1]}`, { bold: true, rtl: doc.rtl, before: 160 })] : [];

  const pageNo = [new TextRun({ children: [PageNumber.CURRENT], size: 20, font: FONT })];
  const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: pageNo })] });
  const blank = new Footer({ children: [new Paragraph({ children: [] })] });

  const style = (id: string, name: string) => ({ id, name, basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, bold: true, color: INK.text } });
  return setBlobTitle(await Packer.toBlob(new Document({
    creator: "Wesync",
    title: doc.title,
    styles: {
      default: { document: { run: { font: FONT, size: 24, sizeComplexScript: 28, color: INK.text }, paragraph: { spacing: { line: 360, lineRule: LineRuleType.AUTO } } } },
      paragraphStyles: [style("Title", "Title"), style("Heading1", "heading 1"), style("Heading2", "heading 2"), style("Heading3", "heading 3")],
    },
    sections: [{
      properties: {
        titlePage: !!doc.cover,
        page: {
          size: doc.landscape ? { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE } : { width: 11906, height: 16838 },
          margin: { top: doc.landscape ? 1100 : 1440, bottom: doc.landscape ? 1000 : 1300, left: page.m, right: page.m, header: 560, footer: 480 },
        },
      },
      footers: { default: footer, first: blank },
      children: [...front, ...body, ...end],
    }],
  })), doc.title);
}
