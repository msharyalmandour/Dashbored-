import type { DeckSpec, DocBlock, DocSpec, SheetSpec } from "../outputs";
import { inlineText, parseMd, type Inline } from "./md";

/* ردود ويسي ← ملفات حقيقية (Word/PDF/PowerPoint/Excel) بنفس محرّك المخرجات. رموز الاستشهاد تتحوّل لاسم ومؤلف وسنة. */

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

export type CiteResolver = (tag: string) => string | null;

const flat = (inl: Inline[], cite?: CiteResolver) =>
  inl
    .map((x) => (x.t === "cite" ? (cite?.(x.v) ? `(${cite(x.v)})` : "") : x.v))
    .join("")
    .replace(/\s+\./g, ".")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

export function mdToDoc(title: string, md: string, opts: { cite?: CiteResolver; references?: string[]; subtitle?: string } = {}): DocSpec {
  const blocks: DocBlock[] = [];
  let cur: DocBlock = {};
  const push = () => {
    if (cur.heading || cur.paragraphs?.length || cur.bullets?.length || cur.table) blocks.push(cur);
    cur = {};
  };
  for (const b of parseMd(md)) {
    if (b.t === "h") {
      push();
      cur = { heading: flat(b.inl, opts.cite), level: b.level === 1 ? 1 : 2 };
    } else if (b.t === "p" || b.t === "quote") {
      if (cur.table || cur.bullets?.length) push();
      cur.paragraphs = [...(cur.paragraphs ?? []), flat(b.inl, opts.cite)];
    } else if (b.t === "ul" || b.t === "ol") {
      if (cur.table) push();
      cur.bullets = [...(cur.bullets ?? []), ...b.items.map((it, i) => `${b.t === "ol" ? `${i + 1}. ` : ""}${flat(it, opts.cite)}`)];
    } else if (b.t === "table") {
      if (cur.table) push();
      cur.table = { columns: b.head.map((c) => flat(c, opts.cite)), rows: b.rows.map((r) => r.map((c) => flat(c, opts.cite))) };
    }
  }
  push();
  return { type: "document", title, subtitle: opts.subtitle, rtl: hasArabic(`${title} ${md.slice(0, 400)}`), blocks, references: opts.references?.length ? opts.references : undefined };
}

export function tableToSheet(title: string, columns: string[], rows: (string | number)[][], name = "Sheet 1"): SheetSpec {
  return { type: "sheet", title, rtl: hasArabic(`${title} ${columns.join(" ")}`), sheets: [{ name: name.slice(0, 31), columns, rows }] };
}

/** احتياطي للعرض لو ما توفر ويسي: كل عنوان شريحة ونقاطه من الفقرات والقوائم */
export function mdToDeck(title: string, md: string, cite?: CiteResolver): DeckSpec {
  const slides: DeckSpec["slides"] = [];
  let cur: { title: string; bullets: string[] } | null = null;
  for (const b of parseMd(md)) {
    if (b.t === "h") {
      if (cur) slides.push(cur);
      cur = { title: flat(b.inl, cite), bullets: [] };
    } else {
      cur ??= { title, bullets: [] };
      if (b.t === "ul" || b.t === "ol") cur.bullets.push(...b.items.map((i) => flat(i, cite)));
      else if (b.t === "p" || b.t === "quote") cur.bullets.push(...flat(b.inl, cite).split(/(?<=[.؟!])\s+/).filter(Boolean));
      else if (b.t === "table") cur.bullets.push(...b.rows.slice(0, 5).map((r) => r.map(inlineText).join(" — ")));
    }
  }
  if (cur) slides.push(cur);
  return { type: "deck", title, rtl: hasArabic(title), slides: slides.map((s) => ({ ...s, bullets: s.bullets.map((x) => (x.length > 140 ? `${x.slice(0, 137)}…` : x)).slice(0, 6) })).filter((s) => s.bullets.length || s.title).slice(0, 16) };
}
