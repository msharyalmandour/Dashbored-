import type { CSSProperties } from "react";

/* أوراق «ارموا أي شي»: ورقة كريمية بزاوية مطوية وشارة ملونة بنوع الملف */
const TAG_COLOR: Record<string, string> = { PDF: "var(--wx-blue-text)", IMG: "var(--wx-blue-deep)", DOC: "#3E73C4", DOCX: "#3E73C4", WORD: "#3E73C4", XLS: "var(--wx-blue-deep)", XLSX: "var(--wx-blue-deep)", CSV: "var(--wx-blue-deep)", URL: "var(--wx-blue)", VOICE: "var(--wx-blue)" };
const colorOf = (tag: string) => TAG_COLOR[tag.toUpperCase()] ?? "#1B2A44";

export function Paper({ tag, name, className = "", style }: { tag: string; name?: string; className?: string; style?: CSSProperties }) {
  const img = tag.toUpperCase() === "IMG";
  return (
    <span aria-hidden className={`pp ${className}`} style={style}>
      <svg viewBox="0 0 120 152">
        <path d="M12 0h76l32 32v108a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12V12A12 12 0 0 1 12 0z" fill="#F8F1E8" />
        <path d="M88 0v20a12 12 0 0 0 12 12h20z" fill="#D9CCBB" />
        {img ? (
          <g>
            <rect x="16" y="44" width="88" height="58" rx="8" fill="#CFE2FF" />
            <circle cx="38" cy="62" r="8" fill="var(--wx-blue-light)" />
            <path d="m16 96 26-24 18 16 16-12 28 22a8 8 0 0 1-8 4H24a8 8 0 0 1-8-6z" fill="#5E8FD8" />
          </g>
        ) : (
          <path d="M18 48h72M18 62h84M18 76h84M18 90h52" stroke="#CFC2B1" strokeWidth="6" strokeLinecap="round" />
        )}
      </svg>
      <b dir="ltr" style={{ background: colorOf(tag) }}>{tag}</b>
      {name && <em dir="auto">{name}</em>}
    </span>
  );
}

/** ثلاث أوراق كمروحة: الوسطى تطيح بالوعاء وتترك ظلها مكانها، وترجع وحدة جديدة. ثلاث مرات وتهدا. */
export default function PaperFan({ tags = ["IMG", "PDF", "DOC"], lift = false, className = "", style }: { tags?: string[]; lift?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <div className={`pf-fan${lift ? " lift" : ""} ${className}`} style={style} aria-hidden>
      <Paper tag={tags[0]} className="l" />
      <Paper tag={tags[2] ?? tags[0]} className="r" />
      <span className="pp-ghost" />
      <Paper tag={tags[1] ?? tags[0]} className="m" />
    </div>
  );
}
