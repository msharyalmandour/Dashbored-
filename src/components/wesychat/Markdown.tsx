import { Fragment, useMemo, useState, type ReactNode } from "react";
import { parseMd, type Inline } from "../../lib/wesyChat/md";
import type { CiteMap, Source } from "../../lib/wesyChat/types";
import type { EvidencePaper } from "../../data/types";
import { tr } from "../../lib/i18n";

/* عرض رد ويسي: ماركداون آمن + شرائح استشهاد تفتح المصدر (دراسة بالمكتبة، نتيجة بحث، ملف وصفحته). */

export interface CiteCtx {
  cites?: CiteMap;
  sources?: Source[];
  papers: EvidencePaper[];
  label: (p: EvidencePaper) => string;
}

function CiteChip({ tag, ctx }: { tag: string; ctx: CiteCtx }) {
  const [open, setOpen] = useState(false);
  let label = tag;
  let body: ReactNode = null;
  if (tag.startsWith("S")) {
    const s = ctx.sources?.find((x) => x.tag === tag);
    if (s) {
      label = `${(s.authors.split(/,|;/)[0] ?? "").trim() || "—"} ${s.year ?? ""}`.trim();
      body = (
        <>
          <b dir="auto">{s.title}</b>
          <span dir="auto">
            {s.authors} · {s.year ?? "n.d."} · {s.journal}
          </span>
          {s.url && (
            <a href={s.url} target="_blank" rel="noreferrer">
              {tr("افتح المصدر")}
            </a>
          )}
        </>
      );
    }
  } else if (tag.startsWith("P")) {
    const p = ctx.papers.find((x) => x.id === ctx.cites?.papers?.[tag]);
    if (p) {
      label = ctx.label(p);
      body = (
        <>
          <b dir="auto">{p.title}</b>
          <span dir="auto">
            {p.authors} · {p.year}
          </span>
          {p.keyFinding && <span dir="auto">{p.keyFinding}</span>}
          <span className="wc-mut">{tr("من مكتبة الدراسات")}</span>
        </>
      );
    }
  } else if (tag.startsWith("F")) {
    const [f, page] = tag.split(":");
    const name = ctx.cites?.files?.[f];
    if (name) {
      label = `${name.length > 18 ? `${name.slice(0, 16)}…` : name} · ${tr("ص{0}", page)}`;
      body = (
        <>
          <b dir="auto">{name}</b>
          <span>{tr("صفحة/شريحة {0}", page)}</span>
        </>
      );
    }
  }
  return (
    <span className="wc-cite-w">
      <button type="button" className="wc-cite" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={tag}>
        {label}
      </button>
      {open && body && (
        <span className="wc-cite-pop" role="note">
          {body}
        </span>
      )}
    </span>
  );
}

function Inl({ inl, ctx }: { inl: Inline[]; ctx: CiteCtx }) {
  return (
    <>
      {inl.map((x, i) =>
        x.t === "b" ? (
          <strong key={i}>{x.v}</strong>
        ) : x.t === "code" ? (
          <code key={i}>{x.v}</code>
        ) : x.t === "cite" ? (
          <CiteChip key={i} tag={x.v} ctx={ctx} />
        ) : x.t === "link" ? (
          <a key={i} href={x.href} target="_blank" rel="noreferrer">
            {x.v}
          </a>
        ) : (
          <Fragment key={i}>{x.v}</Fragment>
        ),
      )}
    </>
  );
}

export default function Markdown({ text, ctx }: { text: string; ctx: CiteCtx }) {
  const blocks = useMemo(() => parseMd(text), [text]);
  return (
    <div className="wc-md" dir="auto">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h":
            return b.level === 1 ? (
              <h3 key={i}>
                <Inl inl={b.inl} ctx={ctx} />
              </h3>
            ) : (
              <h4 key={i}>
                <Inl inl={b.inl} ctx={ctx} />
              </h4>
            );
          case "p":
            return (
              <p key={i}>
                <Inl inl={b.inl} ctx={ctx} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={i}>
                <Inl inl={b.inl} ctx={ctx} />
              </blockquote>
            );
          case "hr":
            return <hr key={i} />;
          case "ul":
          case "ol": {
            const L = b.t;
            return (
              <L key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inl inl={it} ctx={ctx} />
                  </li>
                ))}
              </L>
            );
          }
          case "table":
            return (
              <div key={i} className="wc-tbl-wrap">
                <table className="wc-tbl">
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j}>
                          <Inl inl={c} ctx={ctx} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k}>
                            <Inl inl={c} ctx={ctx} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
