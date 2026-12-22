import { textBlocks, type Block, type Doc } from "./docs/model";
import { downloadWordDoc } from "./wordExport";

/** نموذج مكتوب كنص (موافقة، إذن، خطاب) ← مستند مرتب: الأسئلة المرقمة عناوين، و«الاسم: ____» خانة تتوقّع.
    letter = خطاب رسمي بدون شريط ملون */
export function textToDoc(title: string, text: string, rtl: boolean, letter = false): Doc {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines[0] && title.startsWith(lines[0])) lines.shift();
  const blocks: Block[] = [];
  let pairs: [string, string][] = [];
  const flush = () => {
    if (pairs.length > 1) blocks.push({ k: "kv", rows: pairs });
    else pairs.forEach(([a, b]) => blocks.push({ k: "p", text: `${a}: ${b}` }));
    pairs = [];
  };
  for (const l of lines) {
    const kv = letter ? null : /^([^:.؟?_☐]{2,36}):\s+(\S[^_]*)$/.exec(l);
    if (kv) {
      pairs.push([kv[1], kv[2]]);
      continue;
    }
    flush();
    if (/_{4,}/.test(l)) {
      const cols = [...l.matchAll(/([^_:/]+):\s*[_/\s]{4,}/g)].map((m) => m[1].trim());
      if (cols.length) {
        blocks.push({ k: "sign", cols, rows: [cols.map(() => "")] });
        continue;
      }
    }
    if (!letter && /^\d{1,2}[.)]\s/.test(l)) blocks.push({ k: "h", level: 3, text: l });
    else if (letter && !rtl) blocks.push({ k: "p", text: l, rtl: false });
    else blocks.push(...textBlocks(l));
  }
  flush();
  return { title: title.replace(/\s*\((?:عربي|إنجليزي|English|Arabic)\)$/, ""), head: letter ? "plain" : "band", rtl, blocks };
}

export async function downloadTextAsWord(title: string, text: string, rtl: boolean, filename: string, letter = false) {
  downloadWordDoc(await (await import("./docs/word")).docToWord(textToDoc(title, text, rtl, letter)), filename);
}
