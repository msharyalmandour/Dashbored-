/* ماركداون بسيط وآمن لردود ويسي (بدون HTML): عناوين، قوائم، جداول، اقتباس، **غامق**، `كود`، روابط http،
   ورموز الاستشهاد [S3] [P2] [F1:4] اللي تتحوّل لشرائح تفتح المصدر. */

export type Inline =
  | { t: "text"; v: string }
  | { t: "b"; v: string }
  | { t: "code"; v: string }
  | { t: "cite"; v: string }
  | { t: "link"; v: string; href: string };

export type MdBlock =
  | { t: "h"; level: 1 | 2 | 3; inl: Inline[] }
  | { t: "p"; inl: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "quote"; inl: Inline[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "hr" };

const INLINE_RE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[(?:S\d{1,2}|P\d{1,3}|F\d{1,2}:\d{1,4})\]|\[[^\]\n]{1,120}\]\(https?:\/\/[^\s)]+\))/g;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of s.matchAll(INLINE_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: "text", v: s.slice(last, i) });
    const tok = m[0];
    if (tok.startsWith("**")) out.push({ t: "b", v: tok.slice(2, -2) });
    else if (tok.startsWith("`")) out.push({ t: "code", v: tok.slice(1, -1) });
    else if (/^\[[SPF]\d/.test(tok) && !tok.includes("](")) out.push({ t: "cite", v: tok.slice(1, -1) });
    else {
      const lm = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(tok);
      if (lm) out.push({ t: "link", v: lm[1], href: lm[2] });
      else out.push({ t: "text", v: tok });
    }
    last = i + tok.length;
  }
  if (last < s.length) out.push({ t: "text", v: s.slice(last) });
  return out;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
const isSep = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

export function parseMd(src: string): MdBlock[] {
  const lines = src.replace(/\r/g, "").split("\n");
  const out: MdBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: "p", inl: parseInline(para.join("\n")) });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const tline = line.trim();
    if (!tline) {
      flush();
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(tline);
    if (h) {
      flush();
      out.push({ t: "h", level: Math.min(3, h[1].length) as 1 | 2 | 3, inl: parseInline(h[2].replace(/\s*#+$/, "")) });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(tline)) {
      flush();
      out.push({ t: "hr" });
      continue;
    }
    // جدول: سطر فيه | وبعده سطر فاصل
    if (tline.includes("|") && i + 1 < lines.length && isSep(lines[i + 1])) {
      flush();
      const head = cells(tline).map(parseInline);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(cells(lines[i]).map(parseInline));
        i++;
      }
      i--;
      out.push({ t: "table", head, rows });
      continue;
    }
    const ul = /^[-*•]\s+(.*)$/.exec(tline);
    const ol = /^(\d{1,3}|[٠-٩]{1,3})[.)-]\s+(.*)$/.exec(tline);
    if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const items: Inline[][] = [parseInline((ul ? ul[1] : ol![2]).trim())];
      while (i + 1 < lines.length) {
        const nx = lines[i + 1].trim();
        const m = kind === "ul" ? /^[-*•]\s+(.*)$/.exec(nx) : /^(\d{1,3}|[٠-٩]{1,3})[.)-]\s+(.*)$/.exec(nx);
        if (!m) break;
        items.push(parseInline((kind === "ul" ? m[1] : m[2]).trim()));
        i++;
      }
      out.push({ t: kind, items });
      continue;
    }
    if (tline.startsWith(">")) {
      flush();
      out.push({ t: "quote", inl: parseInline(tline.replace(/^>\s?/, "")) });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

export const inlineText = (inl: Inline[]) => inl.map((x) => x.v).join("");

/** نص عادي (للنسخ والتصدير) بدون رموز الماركداون */
export function plainText(src: string): string {
  return parseMd(src)
    .map((b) => {
      if (b.t === "hr") return "";
      if (b.t === "table") return [b.head, ...b.rows].map((r) => r.map(inlineText).join("\t")).join("\n");
      if ("items" in b) return b.items.map((it, i) => `${b.t === "ol" ? `${i + 1}.` : "•"} ${inlineText(it)}`).join("\n");
      return inlineText(b.inl);
    })
    .filter(Boolean)
    .join("\n\n");
}

/** أول جدول بالرد (للتصدير Excel) */
export function firstTable(src: string): { columns: string[]; rows: string[][] } | null {
  const t = parseMd(src).find((b): b is Extract<MdBlock, { t: "table" }> => b.t === "table");
  return t ? { columns: t.head.map(inlineText), rows: t.rows.map((r) => r.map(inlineText)) } : null;
}
