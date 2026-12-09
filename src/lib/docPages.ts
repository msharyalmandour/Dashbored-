/* قراءة الملفات صفحة صفحة بالمتصفح (2026-12-09) — عشان كل متطلب يطلع معه «الملف + رقم الصفحة»
   ونقدر نتحقق إن الاقتباس موجود فعلًا بالصفحة.
   PDF ← صفحات (pdf.js)، Word ← صفحات حسب فواصل الصفحات اللي حفظها Word، PowerPoint ← شرائح، Excel ← أوراق،
   صور/PDF ممسوح ← صور تنرسل للقراءة (بدون تحقق نصي). */

export interface DocPage {
  n: number;
  text: string;
}
export interface DocImage {
  n: number;
  data: string;
  type: string;
}
export interface DocPages {
  name: string;
  kind: "pdf" | "docx" | "pptx" | "xlsx" | "text" | "image";
  pages: DocPage[];
  images: DocImage[];
  /** «صفحة» أو «شريحة» أو «ورقة» */
  unit: "page" | "slide" | "sheet";
}

export const DOC_ACCEPT =
  "application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.csv,text/csv,.txt,.md,text/plain,text/markdown,image/*";

export const MAX_DOC_BYTES = 25 * 1024 * 1024;

export function docKind(name: string, type: string): DocPages["kind"] | null {
  const n = name.toLowerCase();
  if (type === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".docx")) return "docx";
  if (n.endsWith(".pptx")) return "pptx";
  if (n.endsWith(".xlsx")) return "xlsx";
  if (/\.(csv|txt|md)$/.test(n) || type.startsWith("text/")) return "text";
  if (type.startsWith("image/")) return "image";
  return null;
}

const decodeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");

const tidy = (s: string) => s.replace(/[ \t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

/** Word: نقسم على فواصل الصفحات اللي حفظها Word نفسه (lastRenderedPageBreak) أو الفواصل اليدوية */
export function docxXmlToPages(xml: string): DocPage[] {
  const body = xml.replace(/<w:lastRenderedPageBreak\/>|<w:br [^>]*w:type="page"[^>]*\/>/g, "\u000c");
  const pages: string[] = [""];
  for (const para of body.split(/<\/w:p>/)) {
    const pieces = para.split("\u000c");
    pieces.forEach((piece, i) => {
      if (i > 0) pages.push("");
      const text = [...piece.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g)].map((m) => (m[1] === undefined ? "\t" : decodeXml(m[1]))).join("");
      if (text) pages[pages.length - 1] += `${text}\n`;
    });
  }
  const out = pages.map((t, i) => ({ n: i + 1, text: tidy(t) })).filter((p) => p.text);
  // ملف بدون فواصل محفوظة: نقسمه كل ~٣٠٠٠ حرف (تقريب صفحة)
  if (out.length === 1 && out[0].text.length > 4500) return chunkText(out[0].text, 3000);
  return out;
}

/** PowerPoint: نص الشريحة من <a:t>، كل فقرة بسطر */
export function slideXmlToText(xml: string): string {
  return tidy(
    xml
      .split(/<\/a:p>/)
      .map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(""))
      .filter(Boolean)
      .join("\n"),
  );
}

/** Excel: كل ورقة صفحة، الصفوف بسطور والخلايا بـ « | » */
export function sheetXmlToText(xml: string, shared: string[]): string {
  const rows: string[] = [];
  for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of row[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const inner = c[2] ?? "";
      const t = /t="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      let val = "";
      if (t === "s" && v !== undefined) val = shared[Number(v)] ?? "";
      else if (t === "inlineStr") val = [...inner.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => decodeXml(m[1])).join("");
      else if (v !== undefined) val = decodeXml(v);
      if (val.trim()) cells.push(val.trim());
    }
    if (cells.length) rows.push(cells.join(" | "));
  }
  return rows.join("\n");
}

export function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((si) => [...si[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => decodeXml(m[1])).join(""));
}

export function chunkText(text: string, size = 3000): DocPage[] {
  const out: DocPage[] = [];
  let rest = text.trim();
  while (rest) {
    let cut = rest.length <= size ? rest.length : rest.lastIndexOf("\n", size);
    if (cut < size * 0.5) cut = Math.min(rest.length, size);
    out.push({ n: out.length + 1, text: rest.slice(0, cut).trim() });
    rest = rest.slice(cut).trim();
  }
  return out;
}

const numIn = (path: string) => Number(/(\d+)\.xml$/.exec(path)?.[1] ?? 0);

async function readZip(file: File) {
  const { default: JSZip } = await import("jszip");
  return JSZip.loadAsync(await file.arrayBuffer());
}

async function imageToBase64(file: Blob, max = 1600): Promise<DocImage["data"]> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82).split(",")[1] ?? "";
}

async function readPdf(file: File): Promise<Pick<DocPages, "pages" | "images">> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: DocPage[] = [];
  const images: DocImage[] = [];
  const total = Math.min(doc.numPages, 80);
  for (let n = 1; n <= total; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = tidy(
      content.items
        .map((it) => ("str" in it ? `${it.str}${it.hasEOL ? "\n" : " "}` : ""))
        .join(""),
    );
    if (text.length >= 40) pages.push({ n, text });
    else if (images.length < 6) {
      // صفحة ممسوحة (صورة): نرسمها ونرسلها كصورة
      const viewport = page.getViewport({ scale: 1.6 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
      images.push({ n, data: canvas.toDataURL("image/jpeg", 0.8).split(",")[1] ?? "", type: "image/jpeg" });
    }
  }
  return { pages, images };
}

export async function readDocPages(file: File): Promise<DocPages> {
  const kind = docKind(file.name, file.type);
  if (!kind) throw new Error("unsupported");
  if (file.size > MAX_DOC_BYTES) throw new Error("too_big");
  const base = { name: file.name, kind, pages: [] as DocPage[], images: [] as DocImage[] };
  if (kind === "pdf") return { ...base, unit: "page", ...(await readPdf(file)) };
  if (kind === "image") return { ...base, unit: "page", images: [{ n: 1, data: await imageToBase64(file), type: "image/jpeg" }] };
  if (kind === "text") return { ...base, unit: "page", pages: chunkText(await file.text()) };
  const zip = await readZip(file);
  if (kind === "docx") {
    const xml = (await zip.file("word/document.xml")?.async("string")) ?? "";
    return { ...base, unit: "page", pages: docxXmlToPages(xml) };
  }
  if (kind === "pptx") {
    const slides = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
      .sort((a, b) => numIn(a) - numIn(b));
    const pages: DocPage[] = [];
    for (const p of slides) {
      const text = slideXmlToText((await zip.file(p)!.async("string")) ?? "");
      if (text) pages.push({ n: numIn(p), text });
    }
    return { ...base, unit: "slide", pages };
  }
  // xlsx
  const shared = sharedStrings((await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "");
  const wb = (await zip.file("xl/workbook.xml")?.async("string")) ?? "";
  const names = [...wb.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => decodeXml(m[1]));
  const sheets = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p))
    .sort((a, b) => numIn(a) - numIn(b));
  const pages: DocPage[] = [];
  for (const p of sheets) {
    const text = sheetXmlToText((await zip.file(p)!.async("string")) ?? "", shared);
    const n = numIn(p);
    if (text) pages.push({ n, text: `${names[n - 1] ? `[${names[n - 1]}]\n` : ""}${text}`.slice(0, 6000) });
  }
  return { ...base, unit: "sheet", pages };
}
