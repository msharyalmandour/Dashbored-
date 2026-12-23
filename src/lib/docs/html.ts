import { englishDoc, englishFileName } from "./english";
import { INK, hasArabic, isRtl, segs, splitHead, widths, type Block, type Doc } from "./model";
import { isSupabaseConfigured, supabase } from "../supabaseClient";

/* PDF من نفس وصف المستند: HTML يرسمه Chromium بالسيرفر (/api/minutes-pdf)، ولو ما رد
   نفتح نافذة طباعة بنفس الصفحة. الخط توأم Times New Roman مع نسخ عربي، مثل ملف Word. */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dirOf = (rtl: boolean) => (rtl ? "rtl" : "ltr");

/** ☐ ✓ ○ مرسومة، لأن خطوط السيرفر ما فيها هالرموز */
const marks = (s: string) => s.replace(/☐/g, '<u class="bx"></u>').replace(/○/g, '<u class="bx ro"></u>').replace(/[✔✓]/g, '<u class="ck"></u>');

export function docToHtml(doc: Doc, o: { numbers?: boolean } = {}): string {
  const inline = (text: string, rtl: boolean) => marks(segs(text, rtl).map((s) => (s.rtl === rtl || !/[\p{L}\p{N}]/u.test(s.t) ? esc(s.t) : `<bdi dir="${dirOf(s.rtl)}">${esc(s.t)}</bdi>`)).join(""));
  /** عنصر باتجاه نصه */
  const el = (tag: string, text: string, cls = "", force?: boolean) => {
    const rtl = force ?? isRtl(text, doc.rtl);
    return `<${tag}${cls ? ` class="${cls}"` : ""} dir="${dirOf(rtl)}">${inline(text, rtl)}</${tag}>`;
  };
  const lines = (text: string, force?: boolean) => text.split(/\r?\n/).filter((l) => l.trim()).map((l) => el("div", l.trim(), "", force)).join("");
  const cols = (w: number[]) => `<colgroup>${w.map((x) => `<col style="width:${x.toFixed(2)}%">`).join("")}</colgroup>`;

  let n = 0;
  const heads: { id: string; text: string }[] = [];
  const render = (b: Block): string => {
    switch (b.k) {
      case "h": {
        const { num, main, alt } = splitHead(b.text);
        const text = `${num ? `${num}. ` : ""}${main}${alt ? ` (${alt})` : ""}`;
        const rtl = isRtl(main, doc.rtl);
        const id = `s${++n}`;
        if (b.level === 1 || b.toc) heads.push({ id, text: b.toc ?? text });
        return `<h${b.level} id="${id}" dir="${dirOf(rtl)}" class="${b.big ? "big" : b.page ? "page" : ""}">${inline(text, rtl)}</h${b.level}>`;
      }
      case "p": {
        const rtl = b.rtl ?? isRtl(b.text, doc.rtl);
        return `<p dir="${dirOf(rtl)}"${b.tone ? ` class="${b.tone}"` : ""}>${b.lead ? `<b>${inline(b.lead, rtl)}</b> ` : ""}${inline(b.text, rtl)}${b.flag ? ` <mark>${esc(b.flag)}</mark>` : ""}</p>`;
      }
      case "li": {
        const rtl = isRtl(b.text, doc.rtl);
        return `<div class="li${b.deep ? " deep" : ""}" dir="${dirOf(rtl)}"><span>${marks(esc(b.mark))}</span><span>${inline(b.text, rtl)}</span></div>`;
      }
      case "kv":
        return `<table class="kv">${cols([b.w ?? 36, 100 - (b.w ?? 36)])}<tbody>${b.rows.map(([a, v]) => `<tr><th>${lines(a, doc.rtl)}</th><td>${lines(v, v.length < 40 ? doc.rtl : undefined)}</td></tr>`).join("")}</tbody></table>`;
      case "table": {
        const rtl = isRtl(b.cols.join(" "), doc.rtl);
        return `<table class="grid${b.cols.length > 5 ? " many" : ""}${b.mid ? " mid" : ""}" dir="${dirOf(rtl)}">${cols(b.w ?? widths(b.cols, b.rows))}<thead><tr>${b.cols.map((c) => `<th>${lines(c, rtl)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${b.cols.map((_, i) => `<td>${lines(r[i] ?? "", /^[^☐]{0,13}$/.test(r[i] ?? "") ? rtl : undefined)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
      case "refs":
        return `<div class="refs">${b.items.map((r) => el("p", r, "", hasArabic(r) ? undefined : false)).join("")}</div>`;
      case "sign":
        return `<table class="sign"><thead><tr>${b.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${b.cols.map((_, i) => `<td>${lines(r[i] ?? "", doc.rtl)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      case "miss":
        return `<p class="muted" dir="${dirOf(doc.rtl)}">${inline(b.text, doc.rtl)}</p>`;
    }
  };
  const front = (doc.front ?? []).map(render).join("\n");
  const body = doc.blocks.map(render).join("\n");

  const logo = doc.logo && /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(doc.logo) && doc.logo.length < 1_500_000 ? `<img class="logo" src="${doc.logo}" alt="">` : "";
  const org = (rows: string[]) => `<div class="org">${rows.map((t) => el("div", t)).join("")}</div>`;
  const c = doc.cover;
  const cover = c
    ? `<section class="cover">${org(c.org)}${logo}<div class="course">${c.lines.map((t) => el("div", t)).join("")}</div>${c.groups.map((g) => `<div class="grp">${el("h4", g.title)}${g.lines.map((t) => el("div", t)).join("")}</div>`).join("")}${c.foot ? el("div", c.foot, "foot") : ""}</section>`
    : `${doc.org ? org(doc.org) : ""}${logo}`;
  const head = `${cover}<header>${el("h1", doc.title, c ? "title main" : "title")}${doc.sub ? el("div", doc.sub, "sub") : ""}</header>`;
  const toc = doc.toc ? `<nav class="toc"><h2>${esc(doc.toc)}</h2>${heads.map((h) => { const rtl = isRtl(h.text, doc.rtl); return `<a href="#${h.id}" dir="${dirOf(rtl)}">${inline(h.text, rtl)}</a>`; }).join("")}</nav>` : "";
  const stamp = doc.stamp ? `<p class="strong">${esc(doc.stamp[0])}: <bdi>${esc(doc.stamp[1])}</bdi></p>` : "";

  return `<!doctype html><html lang="${doc.rtl ? "ar" : "en"}" dir="${dirOf(doc.rtl)}"><head><meta charset="utf-8"><title>${esc(doc.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tinos:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700&display=swap" rel="stylesheet">
<style>
@page { size: A4${doc.landscape ? " landscape" : ""}; margin: ${doc.landscape ? "18mm 17mm" : "24mm 25mm 22mm"};${o.numbers === false ? "" : ` @bottom-center { content: counter(page); font: 10pt Tinos, serif; }`} }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 12pt/${c ? 1.62 : 1.5} Tinos, 'Noto Naskh Arabic', 'Times New Roman', serif; color: #000; overflow-wrap: break-word; }
h1, h2, h3, h4, p { margin: 0; text-align: start; }
h1, h2, h3 { break-after: avoid; break-inside: avoid; line-height: 1.4; } h1 { margin: 24px 0 12px; font-size: 16pt; } h2 { margin: 18px 0 8px; font-size: 13pt; } h3 { margin: 16px 0 6px; font-size: 12pt; }
.page { break-before: page; margin-top: 0; } .big { break-before: page; margin: 0 0 18px; font-size: 20pt; text-align: center; }
p { margin-bottom: 12px; text-align: justify; orphans: 3; widows: 3; } .strong, .caption { margin-top: 10px; font-weight: 700; text-align: start; break-after: avoid; } .muted { color: #${INK.soft}; }
mark { background: none; font-weight: 700; font-size: 10pt; }
.li { display: flex; gap: 8px; margin-bottom: 7px; } .li > span:first-child { flex: none; min-width: 20px; } .deep { margin-inline-start: 30px; }
table { width: calc(100% - 1px); margin: 8px 0 18px; border-collapse: collapse; table-layout: fixed; line-height: 1.4; font-size: 10.5pt; } th, td { padding: 6px 8px; border: 1px solid #000; text-align: start; vertical-align: top; } tr { break-inside: avoid; } thead { display: table-header-group; }
.grid thead th { padding: 8px 6px; text-align: center; vertical-align: middle; } .many { font-size: 9.5pt; } .mid td { vertical-align: middle; } .mid td + td, .mid th + th { text-align: center; }
.refs p { padding-inline-start: 34px; text-indent: -34px; margin-bottom: 13px; line-height: 1.5; text-align: start; break-inside: avoid; }
.sign { break-inside: avoid; } .sign td { height: 36px; vertical-align: middle; }
.bx { display: inline-block; width: 10px; height: 10px; margin-inline-end: 3px; border: 1px solid #000; vertical-align: -1px; } .ro { border-radius: 50%; } .ck { display: inline-block; width: 6px; height: 12px; border: solid #000; border-width: 0 2px 2px 0; transform: rotate(42deg); vertical-align: 1px; }
.org { font-size: 11pt; font-weight: 700; line-height: 1.6; } .logo { display: block; width: 84px; height: 84px; margin: 0 auto 14px; object-fit: contain; }
.cover { break-after: page; text-align: center; font-weight: 700; } .cover .org { margin-bottom: 40px; text-align: start; } .course { font-size: 14pt; line-height: 2.1; } .grp { margin-top: 30px; line-height: 1.95; } .grp h4 { margin-bottom: 8px; font-size: 20pt; line-height: 1.4; text-align: center; } .foot { margin-top: 38px; font-size: 16pt; }
.title { margin: 14px 0 16px; font-size: 17pt; text-align: center; } .main { margin: 0 0 26px; font-size: ${doc.title.length > 140 ? 17 : 21}pt; line-height: 1.5; } .sub { margin: -8px 0 18px; text-align: center; }
.toc { break-before: page; } .toc h2 { margin: 0 0 18px; font-size: 16pt; text-align: center; } .toc a { display: block; margin-bottom: 9px; color: inherit; text-decoration: none; }
</style></head><body>${head}
${doc.meta?.length ? render({ k: "kv", rows: doc.meta }) : ""}
${front}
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
export async function savePdf(input: Doc, fileName: string): Promise<"server" | "print" | "failed"> {
  const doc = await englishDoc(input);
  const name = englishFileName(fileName, doc.title);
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
