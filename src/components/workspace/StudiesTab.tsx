import { useMemo, useState } from "react";
import { AlertCircle, Check, Copy, Download, Filter, Search } from "lucide-react";
import WMark from "../brand/WMark";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useProposal } from "../../hooks/useProposal";
import { useResearchProject } from "../../hooks/useResearchProject";
import { findGaps, screenPapers, type GapsResult, type ScreenResult } from "../../hooks/useWorkspaceAgent";
import { useOutputs, useRequirements, useScreening, useThemes } from "../../hooks/useWorkspaceData";
import { comparisonSheet, findDuplicates, referencesFor } from "../../lib/workspaceTools";
import { literatureRows, LITERATURE_COLUMNS } from "../../lib/literatureTable";
import { exportOutput, type DocSpec } from "../../lib/outputs";
import { tr } from "../../lib/i18n";
import { useSearchLog } from "../../hooks/useSearchLog";
import { prismaCounts, prismaSvg, svgToPng } from "../../lib/prisma";
import { download } from "../../lib/outputs";
import { Busy, Clamp, Empty, LocalNotice, PaperChip } from "./shared";

const DECISION: Record<string, { label: string; cls: string }> = {
  include: { label: "مقبولة", cls: "ok" },
  exclude: { label: "مستبعدة", cls: "mut" },
  maybe: { label: "تحتاج قراءة كاملة", cls: "warn" },
};

type View = "list" | "screen" | "compare" | "gaps" | "prisma";

/** المكتبة الذكية: كشف التكرار، فحص على الشروط، جدول مقارنة، اتفاق/تعارض/فجوات — كله من دراسات المكتبة الحقيقية */
export default function StudiesTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { papers, loading } = useEvidencePapers();
  const { project } = useResearchProject();
  const { aim, questions } = useProposal();
  const { requirements } = useRequirements();
  const { screening, save, local } = useScreening();
  const { themes, themesOf, papersOf } = useThemes();
  const outputs = useOutputs();
  const { rows: searchRows } = useSearchLog();
  const [view, setView] = useState<View>("list");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "include" | "exclude" | "maybe" | "none">("all");

  const approvedCrit = (k: "inclusion" | "exclusion") => requirements.filter((r) => r.status === "approved" && r.kind === k).map((r) => (r.detail ? `${r.title}: ${r.detail}` : r.title));
  const [inc, setInc] = useState<string | null>(null);
  const [exc, setExc] = useState<string | null>(null);
  const incText = inc ?? approvedCrit("inclusion").join("\n");
  const excText = exc ?? approvedCrit("exclusion").join("\n");
  const [screenOut, setScreenOut] = useState<ScreenResult[] | null>(null);
  const [gaps, setGaps] = useState<GapsResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const dups = useMemo(() => findDuplicates(papers), [papers]);
  const byId = useMemo(() => new Map(papers.map((p) => [p.id, p])), [papers]);
  const themeName = (id: string) => themes.find((t) => t.id === id)?.name ?? "";
  const context = [project?.title, aim.statement, ...questions.map((x) => x.text)].filter(Boolean).join("\n");

  const shown = papers.filter((p) => {
    const s = screening.get(p.id)?.decision;
    if (filter === "none" ? !!s : filter !== "all" && s !== filter) return false;
    const t = q.trim().toLowerCase();
    return !t || `${p.title} ${p.authors} ${p.year}`.toLowerCase().includes(t);
  });

  const runScreen = async () => {
    const list = papers.filter((p) => !screening.has(p.id)).slice(0, 30);
    const target = list.length ? list : papers.slice(0, 30);
    setBusy(tr("ويسي يفحص {0} دراسة على الشروط…", target.length));
    const r = await screenPapers(target, incText.split("\n").map((x) => x.trim()).filter(Boolean), excText.split("\n").map((x) => x.trim()).filter(Boolean));
    setBusy(null);
    if (!r.data) return showToast({ title: tr("ما تم الفحص"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    setScreenOut(r.data.results);
  };
  const saveScreen = async () => {
    if (!screenOut) return;
    for (const s of screenOut) await save({ paper_id: s.paperId, decision: s.decision, reason: s.reason, checks: s.checks, by_ai: true });
    showToast({ title: tr("حفظنا قرار {0} دراسة", screenOut.length), desc: tr("تقدرون تغيّرون أي قرار من القائمة."), icon: Check, tone: "brand" });
    setScreenOut(null);
    setView("list");
  };

  const runGaps = async () => {
    const pool = papers.filter((p) => screening.get(p.id)?.decision !== "exclude").slice(0, 60);
    setBusy(tr("ويسي يقارن {0} دراسة…", pool.length));
    const r = await findGaps(pool, context, themes.map((t) => ({ name: t.name, paperIds: papersOf(t.id) })));
    setBusy(null);
    if (!r.data) return showToast({ title: tr("ما تمت المقارنة"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    setGaps(r.data);
  };

  const sheet = () =>
    comparisonSheet({
      title: tr("جدول الدراسات — {0}", project?.title ?? ""),
      papers: papers.filter((p) => screening.get(p.id)?.decision !== "exclude"),
      themeNames: (id) => themesOf(id).map(themeName).filter(Boolean),
      decision: (id) => (screening.get(id) ? tr(DECISION[screening.get(id)!.decision].label) : ""),
    });

  const gapsDoc = (g: GapsResult): DocSpec => {
    const cite = (ids: string[]) => ids.map((id) => byId.get(id)).filter(Boolean).map((p) => `${(p!.authors.split(/,|;/)[0] || "").trim()}, ${p!.year}`).join("; ");
    const lines = (list: GapsResult["gaps"]) => list.map((x) => `${x.text} (${cite(x.paperIds)})`);
    const ids = new Set([...g.agreements, ...g.contradictions, ...g.gaps, ...g.methodNotes].flatMap((x) => x.paperIds));
    return {
      type: "document",
      title: tr("المقارنة والفجوات — {0}", project?.title ?? ""),
      rtl: true,
      blocks: [
        { heading: tr("نقاط الاتفاق"), bullets: lines(g.agreements) },
        { heading: tr("نقاط التعارض"), bullets: lines(g.contradictions) },
        { heading: tr("الفجوات"), bullets: lines(g.gaps) },
        { heading: tr("ملاحظات منهجية"), bullets: lines(g.methodNotes) },
        { heading: tr("مسودة عبارة الفجوة"), paragraphs: [g.gapStatement] },
      ],
      references: referencesFor(papers, ids),
    };
  };

  if (!loading && papers.length === 0)
    return (
      <section className="pw-card">
        <Empty title={tr("المكتبة فاضية")} sub={tr("ابحثوا عن دراسات حقيقية (PubMed وOpenAlex) أو ارفعوا PDF دراسة، وبعدها ترجعون هنا للفحص والمقارنة.")}>
          <div className="pw-row justify-center">
            <Link to="/research-search/studies" className="pw-btn primary">
              <Search size={16} aria-hidden /> {tr("ابحثوا عن دراسات")}
            </Link>
            <Link to="/evidence" className="pw-btn">
              {tr("مكتبة الأدلة")}
            </Link>
          </div>
        </Empty>
      </section>
    );

  const counts = { include: 0, exclude: 0, maybe: 0 };
  for (const s of screening.values()) if (byId.has(s.paper_id)) counts[s.decision]++;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="pw-stats">
        <div className="pw-stat">
          <span className="pw-k">{papers.length}</span>
          <small>{tr("دراسة بالمكتبة")}</small>
        </div>
        <div className="pw-stat">
          <span className="pw-k">{counts.include}</span>
          <small>{tr("مقبولة بعد الفحص")}</small>
        </div>
        <div className="pw-stat">
          <span className="pw-k">{counts.maybe}</span>
          <small>{tr("تحتاج قراءة كاملة")}</small>
        </div>
        <div className="pw-stat">
          <span className="pw-k">{dups.length}</span>
          <small>{tr("مجموعات مكررة")}</small>
        </div>
      </div>
      <LocalNotice show={local} />
      {dups.length > 0 && (
        <div className="pw-note">
          <AlertCircle size={16} aria-hidden className="mt-0.5 flex-none" />
          <span>
            <b className="text-white">{tr("دراسات مكررة:")}</b> {dups.map((g) => `«${g[0].title.slice(0, 60)}» ×${g.length}`).join(" · ")}.{" "}
            <Link to="/evidence" className="text-[#5B9DFF] underline">
              {tr("رتّبوها بالمكتبة")}
            </Link>
          </span>
        </div>
      )}

      <div className="pw-sects" role="tablist" aria-label={tr("أدوات المكتبة")}>
        {(
          [
            ["list", tr("الدراسات")],
            ["screen", tr("الفحص على الشروط")],
            ["compare", tr("جدول المقارنة")],
            ["gaps", tr("الاتفاق والفجوات")],
            ["prisma", tr("مخطط PRISMA")],
          ] as [View, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" className="pw-sect" aria-pressed={view === k} onClick={() => setView(k)}>
            {label}
          </button>
        ))}
      </div>
      {busy && <Busy label={busy} />}

      {view === "list" && (
        <section className="pw-card">
          <div className="pw-row">
            <input className="pw-in !w-auto flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا بالعنوان أو المؤلف")} aria-label={tr("بحث")} />
            <Filter size={16} aria-hidden className="text-[#A1A1AA]" />
            <select className="pw-sel !w-auto" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label={tr("فلتر")}>
              <option value="all">{tr("الكل")}</option>
              <option value="include">{tr("مقبولة")}</option>
              <option value="maybe">{tr("تحتاج قراءة كاملة")}</option>
              <option value="exclude">{tr("مستبعدة")}</option>
              <option value="none">{tr("ما انفحصت")}</option>
            </select>
          </div>
          <ul className="pw-list">
            {shown.map((p) => {
              const s = screening.get(p.id);
              return (
                <li key={p.id} className={`pw-item${s?.decision === "exclude" ? " dim" : ""}`}>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="t" dir="auto">
                      {p.link ? (
                        <a href={p.link} target="_blank" rel="noreferrer" className="hover:underline">
                          {p.title}
                        </a>
                      ) : (
                        p.title
                      )}
                    </div>
                    <div className="d" dir="auto">
                      {[p.authors, p.year, p.studyDesign, p.country].filter(Boolean).join(" · ")}
                    </div>
                    {p.keyFinding && (
                      <div className="d" dir="auto">
                        <Clamp text={p.keyFinding} max={180} />
                      </div>
                    )}
                    <div className="pw-row">
                      {p.doi && (
                        <a className="pw-chip mut" href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer" dir="ltr">
                          DOI {p.doi}
                        </a>
                      )}
                      {p.pmid && (
                        <a className="pw-chip mut" href={`https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`} target="_blank" rel="noreferrer" dir="ltr">
                          PMID {p.pmid}
                        </a>
                      )}
                      {s && <span className={`pw-chip ${DECISION[s.decision].cls}`}>{tr(DECISION[s.decision].label)}{s.by_ai ? ` · ${tr("ويسي")}` : ""}</span>}
                      {themesOf(p.id).map((id) => (
                        <span key={id} className="pw-chip mut">
                          <span>{themeName(id)}</span>
                        </span>
                      ))}
                    </div>
                    {s?.reason && <div className="d">{s.reason}</div>}
                  </div>
                  {canWrite && (
                    <select className="pw-sel !w-auto flex-none" value={s?.decision ?? ""} onChange={(e) => e.target.value && void save({ paper_id: p.id, decision: e.target.value as "include", reason: tr("قرار الفريق"), checks: s?.checks ?? [], by_ai: false })} aria-label={tr("قرار الفحص")}>
                      <option value="">{tr("القرار…")}</option>
                      <option value="include">{tr("مقبولة")}</option>
                      <option value="maybe">{tr("تحتاج قراءة")}</option>
                      <option value="exclude">{tr("مستبعدة")}</option>
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {view === "screen" && (
        <section className="pw-card">
          <h2>{tr("الفحص على شروط القبول والاستبعاد")}</h2>
          <p className="pw-sub">{tr("الشروط تجي من متطلبات الدكتورة المعتمدة، وتقدرون تعدّلونها. ويسي يحكم من بيانات الدراسة بس، وأي شي مو مذكور يطلع «غير واضح» ويحتاج قراءة كاملة.")}</p>
          <div className="pw-grid">
            <label className="pw-lbl s6">
              {tr("شروط القبول (سطر لكل شرط)")}
              <textarea className="pw-ta" dir="auto" value={incText} onChange={(e) => setInc(e.target.value)} placeholder={tr("مثلًا: دراسات من 2019 وطالع\nممرضين بالعناية المركزة")} />
            </label>
            <label className="pw-lbl s6">
              {tr("شروط الاستبعاد")}
              <textarea className="pw-ta" dir="auto" value={excText} onChange={(e) => setExc(e.target.value)} placeholder={tr("مثلًا: مراجعات منهجية\nلغة غير الإنجليزية")} />
            </label>
          </div>
          <div className="pw-row">
            <button type="button" className="pw-btn primary" disabled={!!busy || !canWrite || (!incText.trim() && !excText.trim())} onClick={() => void runScreen()}>
              <WMark size={16} aria-hidden /> {tr("افحصوا الدراسات")}
            </button>
            <span className="pw-sub text-xs">{tr("يفحص اللي ما انفحصت (حتى 30 كل مرة)")}</span>
          </div>
          {screenOut && (
            <>
              <ul className="pw-list">
                {screenOut.map((s) => (
                  <li key={s.paperId} className="pw-item">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="t" dir="auto">
                        {byId.get(s.paperId)?.title}
                      </div>
                      <div className="pw-row">
                        <select className="pw-sel !w-auto" value={s.decision} onChange={(e) => setScreenOut((l) => l?.map((x) => (x.paperId === s.paperId ? { ...x, decision: e.target.value as ScreenResult["decision"] } : x)) ?? null)} aria-label={tr("القرار")}>
                          <option value="include">{tr("مقبولة")}</option>
                          <option value="maybe">{tr("تحتاج قراءة كاملة")}</option>
                          <option value="exclude">{tr("مستبعدة")}</option>
                        </select>
                        <span className="d">{s.reason}</span>
                      </div>
                      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px]">
                        {s.checks.map((c, i) => (
                          <li key={i} className="flex gap-2">
                            <span className={`pw-chip ${c.met === "yes" ? "ok" : c.met === "no" ? "mut" : "warn"}`}>{c.met === "yes" ? tr("ينطبق") : c.met === "no" ? tr("ما ينطبق") : tr("غير واضح")}</span>
                            <span className="text-[#A1A1AA]" dir="auto">
                              {c.criterion} — <i>{c.evidence}</i>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="pw-row">
                <button type="button" className="pw-btn primary" onClick={() => void saveScreen()}>
                  <Check size={16} aria-hidden /> {tr("احفظوا القرارات")}
                </button>
                <button type="button" className="pw-btn ghost" onClick={() => setScreenOut(null)}>
                  {tr("إلغاء")}
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {view === "compare" && (
        <section className="pw-card">
          <div className="pw-row between">
            <h2>{tr("جدول المقارنة")}</h2>
            <div className="pw-row">
              <button type="button" className="pw-btn sm" onClick={() => void exportOutput(sheet(), "xlsx")}>
                <Download size={14} aria-hidden /> Excel
              </button>
              <button type="button" className="pw-btn sm" onClick={() => void outputs.add({ kind: "xlsx", title: sheet().title, source: "library", spec: { type: "recipe", what: "literature_table" } }).then(() => showToast({ title: tr("انحفظ بالمخرجات"), icon: Check, tone: "brand" }))}>
                {tr("احفظوه بالمخرجات")}
              </button>
            </div>
          </div>
          <p className="pw-sub">{tr("نفس أعمدة نموذج الدكتورة + الثيم وقرار الفحص. الدراسات المستبعدة ما تطلع.")}</p>
          <div className="pw-table-wrap">
            <table className="pw-table" dir="ltr">
              <thead>
                <tr>
                  {[...LITERATURE_COLUMNS, "Themes"].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const list = papers.filter((p) => screening.get(p.id)?.decision !== "exclude");
                  return literatureRows(list).map((r, i) => (
                    <tr key={list[i].id}>
                      {r.map((c, j) => (
                        <td key={j} dir="auto">
                          {c || "—"}
                        </td>
                      ))}
                      <td dir="auto">{themesOf(list[i].id).map(themeName).join("، ") || "—"}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view === "prisma" && (() => {
        // سبب الاستبعاد = أول شرط ما انطبق (أوضح من جملة طويلة)، وإلا سبب القرار
        const reasonOf = (sc: { reason: string; checks: { criterion: string; type: string; met: string }[] }) =>
          sc.checks.find((c) => (c.type === "exclusion" && c.met === "yes") || (c.type === "inclusion" && c.met === "no"))?.criterion ?? sc.reason;
        const byDb = new Map<string, number>();
        for (const r of searchRows) {
          const n = Number(r.results ?? 0) || 0;
          byDb.set(r.database, (byDb.get(r.database) ?? 0) + n);
        }
        const counts = prismaCounts({
          byDatabase: [...byDb].map(([database, results]) => ({ database, results })),
          library: papers.length,
          duplicates: dups.reduce((a, g) => a + g.length - 1, 0),
          decisions: papers.flatMap((p) => {
            const sc = screening.get(p.id);
            return sc ? [{ decision: sc.decision, reason: reasonOf(sc) }] : [];
          }),
        });
        const svg = prismaSvg(counts);
        return (
          <section className="pw-card">
            <div className="pw-row between">
              <h2>{tr("مخطط PRISMA 2020")}</h2>
              <div className="pw-row">
                <button type="button" className="pw-btn sm" onClick={() => download(new Blob([svg], { type: "image/svg+xml" }), "prisma-flow.svg")}>
                  <Download size={14} aria-hidden /> SVG
                </button>
                <button type="button" className="pw-btn sm" onClick={() => void svgToPng(svg).then((b) => download(b, "prisma-flow.png"))}>
                  <Download size={14} aria-hidden /> PNG
                </button>
              </div>
            </div>
            <p className="pw-sub">{tr("الأرقام من سجل البحث بالقواعد، ومكتبتكم، وكشف التكرار، وقرارات الفحص — مو تقدير. لو قاعدة ما انسجلت نتائجها يطلع «not logged». راجعوا كل رقم قبل التسليم.")}</p>
            {counts.identified === null && (
              <p className="pw-note">
                <span>
                  {tr("ما فيه بحث مسجّل بالقواعد بعد.")}{" "}
                  <Link to="/research-search/studies" className="text-[#5B9DFF] underline">
                    {tr("سجّلوا بحثكم بخطة البحث")}
                  </Link>
                </span>
              </p>
            )}
            <div className="overflow-x-auto rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: svg }} />
          </section>
        );
      })()}

      {view === "gaps" && (
        <section className="pw-card">
          <div className="pw-row between">
            <h2>{tr("الاتفاق والتعارض والفجوات")}</h2>
            <button type="button" className="pw-btn primary" disabled={!!busy || papers.length < 2 || !canWrite} onClick={() => void runGaps()}>
              <WMark size={16} aria-hidden /> {gaps ? tr("حدّثوها") : tr("قارنوا الدراسات")}
            </button>
          </div>
          <p className="pw-sub">{tr("كل جملة مربوطة بدراسات من مكتبتكم. اضغطوا على الدراسة تشوفونها.")}</p>
          {gaps ? (
            <>
              {(
                [
                  [tr("نقاط الاتفاق"), gaps.agreements],
                  [tr("نقاط التعارض"), gaps.contradictions],
                  [tr("الفجوات"), gaps.gaps],
                  [tr("ملاحظات منهجية"), gaps.methodNotes],
                ] as [string, GapsResult["gaps"]][]
              )
                .filter(([, l]) => l.length)
                .map(([title, list]) => (
                  <div key={title} className="flex flex-col gap-2">
                    <h3>{title}</h3>
                    <ul className="pw-list">
                      {list.map((x, i) => (
                        <li key={i} className="pw-item">
                          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <div className="t">{x.text}</div>
                            <div className="pw-row">
                              {x.paperIds.map((id) => (
                                <PaperChip key={id} paper={byId.get(id)} />
                              ))}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              {gaps.gapStatement && (
                <div className="pw-para">
                  <b className="mb-1 block text-sm text-[#5B9DFF]">{tr("مسودة عبارة الفجوة")}</b>
                  {gaps.gapStatement}
                </div>
              )}
              <div className="pw-row">
                <button type="button" className="pw-btn" onClick={() => void navigator.clipboard?.writeText(gaps.gapStatement).then(() => showToast({ title: tr("نسخناها"), desc: tr("الصقوها بقسم الفجوة بالمقترح وعدّلوها."), icon: Copy, tone: "brand" }))}>
                  <Copy size={16} aria-hidden /> {tr("انسخوا عبارة الفجوة")}
                </button>
                <button type="button" className="pw-btn" onClick={() => void exportOutput(gapsDoc(gaps), "docx")}>
                  <Download size={16} aria-hidden /> Word
                </button>
                <button
                  type="button"
                  className="pw-btn"
                  onClick={() => {
                    const spec = gapsDoc(gaps);
                    void outputs.add({ kind: "docx", title: spec.title, source: "library", spec: spec as unknown as Record<string, unknown> }).then(() => showToast({ title: tr("انحفظ بالمخرجات"), icon: Check, tone: "brand" }));
                  }}
                >
                  {tr("احفظوه بالمخرجات")}
                </button>
              </div>
            </>
          ) : (
            <Empty title={tr("ما قارنّا بعد")} sub={tr("الأفضل بعد ما تفحصون الدراسات وترتّبون الثيمات.")} />
          )}
        </section>
      )}
    </div>
  );
}
