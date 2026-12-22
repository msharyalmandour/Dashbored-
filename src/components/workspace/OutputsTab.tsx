import { useState } from "react";
import { AlertCircle, FileSpreadsheet, FileText, Presentation } from "lucide-react";
import WMark from "../brand/WMark";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useProposal } from "../../hooks/useProposal";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useTasksData } from "../../hooks/useTasksData";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { buildDeck } from "../../hooks/useWorkspaceAgent";
import { useOutputs, useRequirements, useScreening, useThemes, useWriting, type OutputKind, type OutputRow } from "../../hooks/useWorkspaceData";
import type { OutputWhat } from "../../hooks/useProjectAgent";
import { exportOutput, type DeckSpec, type DocSpec, type OutputSpec, type SheetSpec } from "../../lib/outputs";
import { buildReportSpec, WRITING_SECTIONS } from "../../lib/workspaceReport";
import { comparisonSheet, referencesFor, requirementsDoc } from "../../lib/workspaceTools";
import { tr } from "../../lib/i18n";
import { Busy, Empty, LocalNotice } from "./shared";

const ICON: Record<OutputKind, typeof FileText> = { docx: FileText, pdf: FileText, pptx: Presentation, xlsx: FileSpreadsheet };
const WHAT_LABEL: Record<OutputWhat, string> = {
  report: "التقرير الكامل بالمراجع",
  literature_table: "جدول الدراسات والمقارنة",
  requirements: "متطلبات المشروع",
  themes: "الثيمات ودراساتها",
  deck: "عرض تقديمي",
  plan: "خطة المهام",
};

/** المخرجات: كل ملف ينبني من بيانات المشروع الحقيقية. «الوصفات» (من ويسي أو من هنا) تنبني من جديد كل تنزيل */
export default function OutputsTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { project } = useResearchProject();
  const { papers } = useEvidencePapers();
  const { aim, questions } = useProposal();
  const { requirements } = useRequirements();
  const { screening } = useScreening();
  const { themes, papersOf, themesOf } = useThemes();
  const { sections } = useWriting();
  const { tasks } = useTasksData();
  const { roster } = useTeamRoster();
  const { outputs, local, add } = useOutputs();
  const [busy, setBusy] = useState<string | null>(null);
  const title = project?.title ?? "";
  const kept = papers.filter((p) => screening.get(p.id)?.decision !== "exclude");

  const recipe = async (what: OutputWhat): Promise<OutputSpec | null> => {
    switch (what) {
      case "report":
        return buildReportSpec({ title, sections, papers });
      case "literature_table":
        return comparisonSheet({
          title: tr("جدول الدراسات — {0}", title),
          papers: kept,
          themeNames: (id) => themesOf(id).map((t) => themes.find((x) => x.id === t)?.name ?? "").filter(Boolean),
          decision: (id) => screening.get(id)?.decision ?? "",
        });
      case "requirements":
        return requirementsDoc(title, requirements.filter((r) => r.status === "approved"));
      case "themes": {
        const ids = new Set(themes.flatMap((t) => papersOf(t.id)));
        const doc: DocSpec = {
          type: "document",
          title: tr("الثيمات — {0}", title),
          rtl: true,
          blocks: themes.map((t) => ({
            heading: t.name,
            paragraphs: t.description ? [t.description] : [],
            bullets: papersOf(t.id)
              .map((id) => papers.find((p) => p.id === id))
              .filter(Boolean)
              .map((p) => `${p!.authors.split(/,|;/)[0]} (${p!.year}) — ${p!.title}`),
          })),
          references: referencesFor(papers, ids),
        };
        return doc;
      }
      case "plan": {
        const open = tasks.filter((t) => t.status !== "done").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        const sheet: SheetSpec = {
          type: "sheet",
          title: tr("خطة المهام — {0}", title),
          rtl: true,
          sheets: [{ name: tr("المهام"), columns: [tr("المهمة"), tr("المسؤول"), tr("الموعد"), tr("الحالة"), tr("التفاصيل")], rows: open.map((t) => [t.title, roster.find((m) => m.id === t.assigneeId)?.name ?? "", t.dueDate, t.status, t.description ?? ""]) }],
        };
        return sheet;
      }
      case "deck": {
        const parts = [
          `Title: ${title}`,
          aim.statement && `Aim: ${aim.statement}`,
          questions.length && `Questions: ${questions.map((q) => q.text).join(" | ")}`,
          themes.length && `Themes: ${themes.map((t) => `${t.name}: ${t.description}`).join(" | ")}`,
          ...WRITING_SECTIONS.map((s) => sections.get(s.key)?.content.trim() && `${s.en}: ${sections.get(s.key)!.content.replace(/\[يحتاج مصدر\]/g, "").slice(0, 1800)}`),
        ].filter(Boolean);
        setBusy(tr("ويسي يجهّز الشرائح من محتواكم…"));
        const r = await buildDeck(parts.join("\n\n"), /[؀-ۿ]/.test(parts.join(" ").slice(0, 600)) ? "ar" : "en", "defense");
        setBusy(null);
        if (!r.data) {
          showToast({ title: tr("ما انبنى العرض"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
          return null;
        }
        const deck: DeckSpec = { type: "deck", title, subtitle: project?.supervisorName ? tr("بإشراف {0}", project.supervisorName) : "", slides: r.data.slides };
        return deck;
      }
    }
  };

  const specOf = async (o: OutputRow): Promise<OutputSpec | null> => {
    const s = o.spec as { type?: string; what?: OutputWhat };
    if (s.type === "recipe" && s.what) return recipe(s.what);
    if (s.type === "document" || s.type === "deck" || s.type === "sheet") return o.spec as unknown as OutputSpec;
    return null;
  };

  const download = async (spec: OutputSpec | null, kind: OutputKind) => {
    if (!spec) return;
    // المستند يطلع Word/PDF، والجدول Excel، والعرض PowerPoint — لو الصيغة ما تناسب النوع نختار الأقرب
    const fit: OutputKind = spec.type === "deck" ? "pptx" : spec.type === "sheet" ? "xlsx" : kind === "pdf" ? "pdf" : "docx";
    const r = await exportOutput(spec, fit);
    if (!r.ok) showToast({ title: tr("ما نزل الملف"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    else if (r.message === "popup") showToast({ title: tr("نافذة الطباعة"), desc: tr("اختاروا «حفظ كـ PDF»."), icon: FileText, tone: "brand" });
  };

  const makers: { what: OutputWhat; kinds: OutputKind[]; ready: boolean; why: string }[] = [
    { what: "report", kinds: ["docx", "pdf"], ready: [...sections.values()].some((s) => s.content.trim()), why: tr("اكتبوا قسم واحد على الأقل بتبويب الكتابة") },
    { what: "literature_table", kinds: ["xlsx"], ready: kept.length > 0, why: tr("أضيفوا دراسات للمكتبة") },
    { what: "requirements", kinds: ["docx", "pdf"], ready: requirements.some((r) => r.status === "approved"), why: tr("اعتمدوا المتطلبات أول") },
    { what: "themes", kinds: ["docx", "pdf"], ready: themes.length > 0, why: tr("رتّبوا الثيمات أول") },
    { what: "deck", kinds: ["pptx"], ready: !!(aim.statement || [...sections.values()].some((s) => s.content.trim())), why: tr("تحتاجون هدف أو أقسام مكتوبة") },
    { what: "plan", kinds: ["xlsx"], ready: tasks.some((t) => t.status !== "done"), why: tr("ما فيه مهام مفتوحة") },
  ];

  return (
    <div className="pw-grid">
      <section className="pw-card s7">
        <h2>{tr("جهّزوا ملف")}</h2>
        <p className="pw-sub">{tr("كل ملف ينبني من بيانات مشروعكم الحين: الدراسات من المكتبة، والمراجع من الدراسات المستشهد فيها بس.")}</p>
        {busy && <Busy label={busy} />}
        <ul className="pw-list">
          {makers.map((m) => (
            <li key={m.what} className={`pw-item${m.ready ? "" : " dim"}`}>
              <div className="min-w-0 flex-1">
                <div className="t">{tr(WHAT_LABEL[m.what])}</div>
                {!m.ready && <div className="d">{m.why}</div>}
              </div>
              <div className="pw-row flex-none">
                {m.kinds.map((k) => {
                  const Icon = ICON[k];
                  return (
                    <button key={k} type="button" className="pw-btn sm" disabled={!m.ready || !!busy} onClick={() => void recipe(m.what).then((s) => download(s, k))}>
                      <Icon size={14} aria-hidden /> {k === "docx" ? "Word" : k === "pptx" ? "PowerPoint" : k === "xlsx" ? "Excel" : "PDF"}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="pw-btn sm ghost"
                  disabled={!m.ready || !canWrite}
                  title={tr("احفظوه بالقائمة عشان الفريق يلقاه")}
                  onClick={() => void add({ kind: m.kinds[0], title: `${tr(WHAT_LABEL[m.what])} — ${title}`, source: "outputs", spec: { type: "recipe", what: m.what } })}
                >
                  {tr("احفظوا")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p className="pw-note">
          <WMark size={16} aria-hidden className="mt-0.5 flex-none" />
          <span>{tr("تقدرون تطلبونها من ويسي بالمحادثة: «سوّ لي عرض بوربوينت للمناقشة» أو «طلّع جدول الدراسات إكسل» — وتطلع هنا.")}</span>
        </p>
      </section>

      <section className="pw-card s5">
        <h2>{tr("مخرجات الفريق")}</h2>
        <LocalNotice show={local} />
        {outputs.length === 0 ? (
          <Empty title={tr("ما فيه مخرجات محفوظة")} sub={tr("أي ملف تحفظونه أو يجهّزه ويسي يطلع هنا للفريق كامل.")} />
        ) : (
          <ul className="pw-list">
            {outputs.map((o) => {
              const Icon = ICON[o.kind] ?? FileText;
              const isRecipe = (o.spec as { type?: string }).type === "recipe";
              return (
                <li key={o.id} className="pw-item">
                  <Icon size={20} aria-hidden className="mt-0.5 flex-none text-[#5B9DFF]" />
                  <div className="min-w-0 flex-1">
                    <div className="t" dir="auto">
                      {o.title}
                    </div>
                    <div className="d">
                      {o.kind.toUpperCase()} · {o.source === "wesy" ? tr("من محادثة ويسي") : o.source === "plan" ? tr("من الخطة") : o.source === "library" ? tr("من المكتبة") : tr("من المخرجات")} · {new Date(o.created_at).toLocaleDateString("ar-SA-u-nu-latn-ca-gregory", { day: "numeric", month: "short" })}
                      {isRecipe ? ` · ${tr("يتحدّث مع بياناتكم")}` : ""}
                    </div>
                  </div>
                  <div className="flex flex-none flex-col gap-1">
                    <button type="button" className="pw-btn sm" disabled={!!busy} onClick={() => void specOf(o).then((s) => download(s, o.kind))}>
                      {tr("نزّلوه")}
                    </button>
                    {(o.kind === "docx" || o.kind === "pdf") && (
                      <button type="button" className="pw-btn sm ghost" disabled={!!busy} onClick={() => void specOf(o).then((s) => download(s, o.kind === "pdf" ? "docx" : "pdf"))}>
                        {o.kind === "pdf" ? "Word" : "PDF"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
