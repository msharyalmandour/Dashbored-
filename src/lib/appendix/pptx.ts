import { appendixLabel, type ABlock, type Appendix, type AppendixSet, type DeckTheme } from "./types";
import type { PdfMeta } from "./pdf";

/* PowerPoint حقيقي وقابل للتعديل من الملاحق (2026-12-10): نصوص وجداول ورسوم «أصلية» داخل PowerPoint (مو صور)،
   شريحة عنوان، فهرس، فاصل لكل ملحق، توزيع المحتوى على شرائح، ثلاث تصاميم، وعربي من اليمين لليسار. */

interface Palette {
  bg: string;
  title: string;
  text: string;
  muted: string;
  accent: string;
  headFill: string;
  headText: string;
  border: string;
  bar: string;
}

export const THEMES: Record<DeckTheme, { label: string; labelEn: string; p: Palette }> = {
  academic: { label: "أكاديمي فاتح", labelEn: "Academic light", p: { bg: "FFFFFF", title: "102454", text: "0C0E14", muted: "5A6478", accent: "4C8DF6", headFill: "E3E9F6", headText: "102454", border: "BEC6D6", bar: "1A3D8C" } },
  navy: { label: "كحلي", labelEn: "Navy", p: { bg: "102454", title: "FFFFFF", text: "FFFFFF", muted: "AEB8C9", accent: "8EB4FF", headFill: "1A3D8C", headText: "FFFFFF", border: "4C8DF6", bar: "8EB4FF" } },
  ink: { label: "داكن", labelEn: "Ink", p: { bg: "0C0E14", title: "FFFFFF", text: "FFFFFF", muted: "AEB8C9", accent: "4C8DF6", headFill: "102454", headText: "FFFFFF", border: "1A3D8C", bar: "4C8DF6" } },
};

/** تصميم يناسب طبيعة البحث: الكمي/السريري للطباعة (فاتح)، النوعي والمراجعات كحلي */
export function suggestTheme(researchType: string | undefined): DeckTheme {
  return /qual|نوعي|review|مراجع/i.test(researchType ?? "") ? "navy" : "academic";
}

const W = 13.333;
const H = 7.5;
const hasAr = (s: string) => /[؀-ۿ]/.test(s);

export interface DeckPlanSlide {
  kind: "title" | "agenda" | "divider" | "text" | "table" | "chart" | "image";
  title: string;
  lines?: string[];
  table?: { columns: string[]; rows: string[][] };
  chart?: { title: string; bars: { label: string; value: number }[]; unit?: string };
  image?: { data: string; caption?: string; w?: number; h?: number };
}

/** خطة الشرائح (نفسها للمعاينة وللملف) */
export function planDeck(set: AppendixSet, ids: string[] | null, meta: PdfMeta): DeckPlanSlide[] {
  const list = ids ? set.appendices.filter((a) => ids.includes(a.id)) : set.appendices;
  const ar = (list[0]?.lang ?? "ar") === "ar";
  const slides: DeckPlanSlide[] = [{ kind: "title", title: ar ? "ملاحق البحث" : "Research Appendices", lines: [meta.researchTitle, meta.team, meta.supervisor, meta.date].filter(Boolean) as string[] }];
  const labels = list.map((a) => appendixLabel(a, set.appendices.findIndex((x) => x.id === a.id), set.style));
  if (list.length > 1) slides.push({ kind: "agenda", title: ar ? "المحتويات" : "Contents", lines: labels });
  list.forEach((a, k) => {
    slides.push({ kind: "divider", title: labels[k], lines: a.source ? [a.source] : [] });
    let cur: DeckPlanSlide | null = null;
    let chars = 0;
    const flushText = () => {
      if (cur?.lines?.length) slides.push(cur);
      cur = null;
      chars = 0;
    };
    const addLine = (line: string, sub?: string) => {
      if (!cur || (cur.lines?.length ?? 0) >= 7 || chars + line.length > 620) {
        flushText();
        cur = { kind: "text", title: sub ?? a.title, lines: [] };
      }
      cur.lines!.push(line);
      chars += line.length;
    };
    let sub: string | undefined;
    for (const b of a.blocks as ABlock[]) {
      if (b.t === "h") {
        flushText();
        sub = b.text;
      } else if (b.t === "p") addLine(b.text, sub);
      else if (b.t === "list") b.items.forEach((it, i) => addLine(b.ordered ? `${i + 1}. ${it}` : it, sub));
      else if (b.t === "choice") addLine(`${b.q} — ${b.options.join(" / ")}`, sub);
      else if (b.t === "open") addLine(b.q, sub);
      else if (b.t === "sign") addLine(b.lines.join(" · "), sub);
      else {
        flushText();
        if (b.t === "table" || b.t === "likert") {
          const columns = b.t === "table" ? b.columns : ["#", a.lang === "ar" ? "العبارة" : "Statement", ...b.scale];
          const rows = b.t === "table" ? b.rows : b.items.map((t, i) => [String(i + 1), t, ...b.scale.map(() => "")]);
          // نوزّع الصفوف حسب طولها (حد ٨ صفوف للشريحة)
          let chunk: string[][] = [];
          let len = 0;
          const push = () => {
            if (chunk.length) slides.push({ kind: "table", title: b.t === "table" && b.caption ? b.caption : sub ?? a.title, table: { columns, rows: chunk } });
            chunk = [];
            len = 0;
          };
          for (const r of rows) {
            const l = r.join(" ").length;
            if (chunk.length >= 8 || (chunk.length && len + l > 900)) push();
            chunk.push(r);
            len += l;
          }
          push();
        } else if (b.t === "chart") slides.push({ kind: "chart", title: b.title, chart: b });
        else if (b.t === "image") slides.push({ kind: "image", title: b.caption || sub || a.title, image: b });
      }
    }
    flushText();
  });
  return slides;
}

/** ملف PPTX حقيقي (Blob) */
export async function appendixPptx(set: AppendixSet, ids: string[] | null, meta: PdfMeta = {}, theme: DeckTheme = set.theme): Promise<Blob> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_WIDE";
  const plan = planDeck(set, ids, meta);
  const ar = plan.some((s) => hasAr(s.title));
  pres.rtlMode = ar;
  pres.title = plan[0].title;
  const p = THEMES[theme].p;
  const FONT = "Arial";
  const tx = (s: string) => ({ fontFace: FONT, rtlMode: hasAr(s), lang: hasAr(s) ? "ar-SA" : "en-US", align: (hasAr(s) || ar ? "right" : "left") as "right" | "left" });

  pres.defineSlideMaster({
    title: "WESYNC",
    background: { color: p.bg },
    objects: [{ rect: { x: 0, y: 0, w: W, h: 0.09, fill: { color: p.accent } } }],
    slideNumber: { x: ar ? 0.4 : W - 0.9, y: H - 0.5, w: 0.5, h: 0.3, fontFace: FONT, fontSize: 10, color: p.muted },
  });
  const titleOf = (slide: ReturnType<typeof pres.addSlide>, t: string) =>
    slide.addText(t, { x: 0.6, y: 0.35, w: W - 1.2, h: 0.8, fontSize: 26, bold: true, color: p.title, valign: "middle", ...tx(t) });

  for (const s of plan) {
    const slide = pres.addSlide({ masterName: "WESYNC" });
    if (s.kind === "title") {
      slide.addText(s.title, { x: 0.8, y: 2.2, w: W - 1.6, h: 1.2, fontSize: 40, bold: true, color: p.title, align: "center", fontFace: FONT, rtlMode: hasAr(s.title) });
      slide.addShape(pres.ShapeType.rect, { x: W / 2 - 0.8, y: 3.55, w: 1.6, h: 0.06, fill: { color: p.accent } });
      if (s.lines?.length) slide.addText(s.lines.join("\n"), { x: 0.8, y: 3.8, w: W - 1.6, h: 2, fontSize: 18, color: p.muted, align: "center", fontFace: FONT, rtlMode: ar });
    } else if (s.kind === "divider") {
      slide.addText(s.title, { x: 0.8, y: 2.6, w: W - 1.6, h: 1.4, fontSize: 34, bold: true, color: p.title, align: "center", fontFace: FONT, rtlMode: hasAr(s.title) });
      if (s.lines?.length) slide.addText(s.lines.join(" · "), { x: 0.8, y: 4.0, w: W - 1.6, h: 0.6, fontSize: 16, color: p.muted, align: "center", fontFace: FONT, rtlMode: ar });
    } else if (s.kind === "agenda" || s.kind === "text") {
      titleOf(slide, s.title);
      const lines = s.lines ?? [];
      slide.addText(
        lines.map((l) => ({ text: l, options: { bullet: s.kind === "agenda" ? { type: "number" as const } : true, breakLine: true, paraSpaceAfter: 8, ...tx(l) } })),
        { x: 0.7, y: 1.4, w: W - 1.4, h: H - 2.2, fontSize: lines.join("").length > 420 ? 16 : 20, color: p.text, valign: "top", fontFace: FONT },
      );
    } else if (s.kind === "table" && s.table) {
      titleOf(slide, s.title);
      const rtl = hasAr(s.table.columns.join(" ") + s.table.rows.flat().join(" "));
      const order = (r: string[]) => (rtl ? [...r].reverse() : r);
      const n = s.table.columns.length;
      const lens = s.table.columns.map((c, j) => Math.max(c.length, ...s.table!.rows.map((r) => Math.min((r[j] ?? "").length, 60))) + 4);
      const total = lens.reduce((a, b) => a + b, 0);
      const colW = order(lens.map((l) => String((l / total) * (W - 1.2)))).map(Number);
      const head = order(s.table.columns).map((c) => ({ text: c, options: { bold: true, fill: { color: p.headFill }, color: p.headText, align: "center" as const, fontFace: FONT, rtlMode: hasAr(c) } }));
      const body = s.table.rows.map((r) => order(Array.from({ length: n }, (_, j) => r[j] ?? "")).map((c) => ({ text: c, options: { color: p.text, align: (hasAr(c) ? "right" : rtl ? "center" : "left") as "right" | "center" | "left", fontFace: FONT, rtlMode: hasAr(c) } })));
      slide.addTable([head, ...body], { x: 0.6, y: 1.35, w: W - 1.2, colW, fontSize: n > 6 ? 11 : 14, border: { type: "solid", pt: 0.75, color: p.border }, valign: "middle" });
    } else if (s.kind === "chart" && s.chart) {
      titleOf(slide, s.title);
      slide.addChart(pres.ChartType.bar, [{ name: s.chart.unit || s.title, labels: s.chart.bars.map((b) => b.label), values: s.chart.bars.map((b) => b.value) }], {
        x: 0.8,
        y: 1.4,
        w: W - 1.6,
        h: H - 2.2,
        barDir: "bar",
        chartColors: [p.bar],
        showValue: true,
        dataLabelColor: p.text,
        dataLabelFontSize: 12,
        catAxisLabelColor: p.text,
        valAxisLabelColor: p.muted,
        catAxisLabelFontFace: FONT,
        catAxisLabelFontSize: 12,
        valGridLine: { color: p.border, size: 0.5 },
        catAxisOrientation: "minMax",
      });
    } else if (s.kind === "image" && s.image) {
      titleOf(slide, s.title);
      const ratio = s.image.w && s.image.h ? s.image.h / s.image.w : 0.6;
      let w = W - 2;
      let h = w * ratio;
      if (h > H - 2.6) {
        h = H - 2.6;
        w = h / ratio;
      }
      slide.addImage({ data: s.image.data, x: (W - w) / 2, y: 1.35, w, h });
      if (s.image.caption) slide.addText(s.image.caption, { x: 0.8, y: H - 1.05, w: W - 1.6, h: 0.4, fontSize: 12, color: p.muted, align: "center", fontFace: FONT, rtlMode: hasAr(s.image.caption) });
    }
  }
  return (await pres.write({ outputType: "blob" })) as Blob;
}

export type { Appendix };
