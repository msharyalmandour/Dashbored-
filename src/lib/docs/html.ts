import { INK, hasArabic, isRtl, segs, splitHead, widths, type Block, type Doc } from "./model";
import { isSupabaseConfigured, supabase } from "../supabaseClient";

/* PDF من نفس وصف المستند: HTML يرسمه Chromium بالسيرفر (/api/minutes-pdf)، ولو ما رد
   نفتح نافذة طباعة بنفس الصفحة. الخط توأم Times New Roman مع نسخ عربي، مثل ملف Word. */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dirOf = (rtl: boolean) => (rtl ? "rtl" : "ltr");

export function docToHtml(doc: Doc, o: { numbers?: boolean } = {}): string {
  const inline = (text: string, rtl: boolean) => segs(text, rtl).map((s) => (s.rtl === rtl || !/[\p{L}\p{N}]/u.test(s.t) ? esc(s.t) : `<bdi dir="${dirOf(s.rtl)}">${esc(s.t)}</bdi>`)).join("");
  /** عنصر باتجاه نصه */
  const el = (tag: string, text: string, cls = "", force?: boolean) => {
    const rtl = force ?? isRtl(text, doc.rtl);
    return `<${tag}${cls ? ` class="${cls}"` : ""} dir="${dirOf(rtl)}">${inline(text, rtl)}</${tag}>`;
  };
  const lines = (text: string, force?: boolean) => (text.trim() || "—").split(/\r?\n/).filter((l) => l.trim()).map((l) => el("div", l.trim(), "", force)).join("");
  const kv = (rows: [string, string][], wide?: boolean) => `<table class="kv${wide ? " wide" : ""}"><tbody>${rows.map(([a, b]) => `<tr><th>${lines(a, doc.rtl)}</th><td>${lines(b, b.length < 40 ? doc.rtl : undefined)}</td></tr>`).join("")}</tbody></table>`;

  let n = 0;
  const heads: { id: string; num: string; main: string }[] = [];
  const render = (b: Block): string => {
    switch (b.k) {
      case "h": {
        const { num, main, alt } = splitHead(b.text);
        const rtl = isRtl(main, doc.rtl);
        const id = `s${++n}`;
        if (b.level === 1) heads.push({ id, num, main });
        return `<h${b.level} id="${id}" dir="${dirOf(rtl)}"${b.page ? ` class="page"` : ""}>${num ? `<i>${num}.</i> ` : ""}${inline(main, rtl)}${alt ? ` <small>${inline(alt, rtl)}</small>` : ""}</h${b.level}>`;
      }
      case "p": {
        const rtl = b.rtl ?? isRtl(b.text, doc.rtl);
        return `<p dir="${dirOf(rtl)}"${b.tone ? ` class="${b.tone}"` : ""}>${inline(b.text, rtl)}${b.flag ? ` <mark>${esc(b.flag)}</mark>` : ""}</p>`;
      }
      case "li": {
        const rtl = isRtl(b.text, doc.rtl);
        return `<div class="li${b.deep ? " deep" : ""}" dir="${dirOf(rtl)}"><b>${esc(b.mark)}</b><span>${inline(b.text, rtl)}</span></div>`;
      }
      case "note":
        return `<section class="note">${el("b", b.title)}${b.text.split(/\r?\n/).filter((l) => l.trim()).map((l) => el("p", l.trim())).join("")}</section>`;
      case "kv":
        return kv(b.rows, b.wide);
      case "table": {
        const rtl = isRtl(b.cols.join(" "), doc.rtl);
        const w = b.w ?? widths(b.cols, b.rows);
        return `<table class="grid${b.cols.length > 4 ? " many" : ""}" dir="${dirOf(rtl)}"><colgroup>${w.map((x) => `<col style="width:${x.toFixed(2)}%">`).join("")}</colgroup><thead><tr>${b.cols.map((c) => `<th>${lines(c, rtl)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${b.cols.map((_, i) => `<td>${lines(r[i] ?? "", (r[i] ?? "").length < 14 ? rtl : undefined)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
      case "refs":
        return `<div class="refs">${b.items.map((r) => el("p", r, "", hasArabic(r) ? undefined : false)).join("")}</div>`;
      case "sign":
        return `<table class="sign"><thead><tr>${b.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${b.cols.map((_, i) => `<td>${r[i] ? lines(r[i], doc.rtl) : ""}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      case "miss":
        return `<p class="muted" dir="${dirOf(doc.rtl)}">${inline(b.text, doc.rtl)}</p>`;
    }
  };
  const body = doc.blocks.map(render).join("\n");

  const logo = doc.logo && /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(doc.logo) && doc.logo.length < 1_500_000 ? `<img class="logo" src="${doc.logo}" alt="">` : "";
  const kick = doc.kicker ? splitHead(doc.kicker) : null;
  const len = doc.title.length;
  const head = `${doc.head === "plain" ? logo : ""}<header class="${doc.head}${len > 140 ? " xl" : len > 80 ? " lg" : ""}">${doc.head === "plain" ? "" : logo}${kick && doc.head !== "plain" ? `<div class="kick" dir="${dirOf(doc.rtl)}">${inline(kick.main, doc.rtl)}${kick.alt ? `<small>${esc(kick.alt)}</small>` : ""}</div>` : ""}${el("h1", doc.title, "title")}${doc.sub ? el("div", doc.sub, "sub") : ""}</header>`;
  const toc = doc.toc
    ? `<nav class="toc">${render({ k: "h", level: 2, text: doc.toc, page: true })}${heads.map((h) => { const rtl = isRtl(h.main, doc.rtl); return `<a href="#${h.id}" dir="${dirOf(rtl)}">${h.num ? `<i>${h.num}.</i> ` : ""}${inline(h.main, rtl)}</a>`; }).join("")}</nav>`
    : "";
  const stamp = doc.stamp ? `<div class="stamp"><b>${esc(doc.stamp[0])}</b><bdi dir="ltr">${esc(doc.stamp[1])}</bdi></div>` : "";

  return `<!doctype html><html lang="${doc.rtl ? "ar" : "en"}" dir="${dirOf(doc.rtl)}"><head><meta charset="utf-8"><title>${esc(doc.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tinos:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700&display=swap" rel="stylesheet">
<style>
@page { size: A4${doc.landscape ? " landscape" : ""}; margin: 15mm ${doc.landscape ? 14 : 19}mm 16mm;${o.numbers === false ? "" : ` @bottom-center { direction: ltr; content: counter(page) " / " counter(pages); font: 9pt Tinos, serif; color: #${INK.muted}; }`} }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 12pt/1.65 Tinos, 'Noto Naskh Arabic', 'Times New Roman', serif; color: #${INK.text}; overflow-wrap: anywhere; }
h1, h2, h3, p { margin: 0; text-align: start; } i { font-style: normal; }
h1, h2, h3 { color: #${INK.navy}; break-after: avoid; break-inside: avoid; line-height: 1.5; } h1 i, h2 i, h3 i, .toc i { color: #${INK.blue}; }
h1 { margin: 28px 0 12px; padding-bottom: 7px; border-bottom: 1.6px solid #${INK.navy}; font-size: 18pt; } h2 { margin: 24px 0 8px; font-size: 14.5pt; } h3 { margin: 18px 0 4px; font-size: 12.5pt; } .page { break-before: page; margin-top: 0; }
small { font-weight: 400; color: #${INK.muted}; } h1 small, h2 small { display: block; font-size: 11pt; line-height: 1.4; } h3 small { margin-inline-start: 12px; font-size: 10pt; }
p { margin-bottom: 10px; orphans: 3; widows: 3; } .muted { color: #${INK.muted}; font-size: 11pt; } .strong { font-weight: 700; break-after: avoid; } .caption { margin-top: 12px; font-weight: 700; font-size: 11pt; color: #${INK.navy}; break-after: avoid; }
mark { background: #${INK.soft}; color: #${INK.blue}; font-weight: 700; font-size: 10pt; padding: 1px 8px; border-radius: 9px; }
.li { display: flex; gap: 10px; margin-bottom: 6px; } .li b { flex: none; min-width: 18px; color: #${INK.blue}; } .deep { margin-inline-start: 30px; }
.note { margin: 14px 0; padding: 16px 20px; border-radius: 14px; background: #${INK.soft}; break-inside: avoid; } .note b { display: block; margin-bottom: 4px; color: #${INK.blue}; } .note p:last-child { margin: 0; }
table { width: 100%; margin: 12px 0 18px; border-collapse: collapse; table-layout: fixed; line-height: 1.5; } th, td { padding: 5px 10px; text-align: start; vertical-align: top; } tr { break-inside: avoid; } thead { display: table-header-group; }
.kv th, .kv td { border-bottom: 1px solid #${INK.line}; } .kv tr:first-child > * { border-top: 1px solid #${INK.line}; } .kv th { width: 28%; color: #${INK.muted}; } .kv { font-size: 11.5pt; } .kv.wide th { width: 72%; color: inherit; font-weight: 400; } .kv.wide td { font-weight: 700; }
.grid { font-size: 11pt; } .many { font-size: 9.5pt; line-height: 1.5; } .grid th { background: #${INK.navy}; color: #fff; vertical-align: middle; } .grid th:first-child { border-start-start-radius: 10px; } .grid th:last-child { border-start-end-radius: 10px; } .grid td { border-bottom: 1px solid #${INK.line}; } .grid tbody tr:nth-child(even) { background: #${INK.soft}; }
.refs p { padding-inline-start: 30px; text-indent: -30px; margin-bottom: 11px; line-height: 1.6; break-inside: avoid; }
.sign th { font-size: 10.5pt; color: #${INK.muted}; border-bottom: 1px solid #${INK.line}; } .sign { break-inside: avoid; } .sign td { height: 44px; vertical-align: middle; border-bottom: 1px solid #${INK.text}; } .sign td + td { border-inline-start: 14px solid #fff; }
header { break-inside: avoid; } .cover, .band { display: flex; flex-direction: column; justify-content: flex-end; border-radius: 20px; background: #${INK.navy}; color: #fff; } .cover { min-height: 158mm; margin-bottom: 30px; padding: 44px 42px; } .band { margin-bottom: 20px; padding: 26px 30px; }
.title { margin: 0; padding: 0; border: 0; color: #fff; line-height: 1.45; } .cover .title { font-size: 31pt; } .cover.lg .title { font-size: 25pt; } .cover.xl .title { font-size: 20pt; } .band .title { font-size: 21pt; } .band.lg .title, .band.xl .title { font-size: 16pt; } .sub { margin-top: 10px; font-size: 12.5pt; line-height: 1.6; } .kick { margin-bottom: 12px; color: #${INK.sky}; font-weight: 700; } .kick small { display: block; color: inherit; font-size: 10.5pt; }
.plain .title { margin-bottom: 22px; padding-bottom: 10px; border-bottom: 1.6px solid #${INK.navy}; color: #${INK.navy}; font-size: 17pt; } .logo { width: 72px; height: 72px; margin-bottom: 18px; object-fit: contain; border-radius: 12px; background: #fff; }
.toc a { display: block; padding: 8px 0; border-bottom: 1px solid #${INK.line}; color: inherit; text-decoration: none; }
.stamp { display: inline-grid; place-items: center; align-content: center; width: 104px; height: 104px; margin-top: 14px; border: 3px double #${INK.blue}; border-radius: 50%; color: #${INK.blue}; font-size: 11pt; line-height: 1.5; transform: rotate(-9deg); break-inside: avoid; }
</style></head><body>${head}
${doc.meta?.length ? kv(doc.meta) : ""}
${toc}
${body}
${stamp}</body></html>`;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** ينزّل PDF حقيقي من السيرفر، ولو تعذر يفتح نافذة طباعة بنفس الشكل. failed = المتصفح منع النافذة */
export async function savePdf(doc: Doc, name: string): Promise<"server" | "print" | "failed"> {
  try {
    const token = isSupabaseConfigured ? (await supabase!.auth.getSession()).data.session?.access_token : null;
    if (token) {
      const r = await fetch("/api/minutes-pdf", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ html: docToHtml(doc, { numbers: false }), name }) });
      if (r.ok && (r.headers.get("content-type") ?? "").includes("pdf")) {
        saveBlob(await r.blob(), name);
        return "server";
      }
    }
  } catch {
    /* نكمل للطباعة */
  }
  const w = window.open("", "_blank");
  if (!w) return "failed";
  w.document.open();
  w.document.write(docToHtml(doc));
  w.document.close();
  // ننتظر الخط العربي ينزل قبل ما تنفتح الطباعة
  w.onload = () => void Promise.resolve(w.document.fonts?.ready).then(() => setTimeout(() => w.print(), 300));
  return "print";
}
