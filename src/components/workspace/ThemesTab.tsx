import { useMemo, useState } from "react";
import { AlertCircle, Check, Plus, X } from "lucide-react";
import WMark from "../brand/WMark";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useProposal } from "../../hooks/useProposal";
import { useResearchProject } from "../../hooks/useResearchProject";
import { suggestThemes, type ThemeSuggestion } from "../../hooks/useWorkspaceAgent";
import { useScreening, useThemes } from "../../hooks/useWorkspaceData";
import { tr } from "../../lib/i18n";
import { Busy, Empty, LocalNotice, PaperChip } from "./shared";

/** ثيمات ديناميكية: تنبني من دراساتكم ولموضوعكم (مو قائمة ثابتة)، وكل ثيم مربوط بدراسات حقيقية */
export default function ThemesTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { papers } = useEvidencePapers();
  const { project } = useResearchProject();
  const { aim, questions } = useProposal();
  const { screening } = useScreening();
  const { themes, local, addTheme, updateTheme, link, unlink, papersOf, themesOf } = useThemes();
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState<(ThemeSuggestion & { keep: boolean })[] | null>(null);
  const [name, setName] = useState("");
  const [assign, setAssign] = useState<Record<string, string>>({});
  const byId = useMemo(() => new Map(papers.map((p) => [p.id, p])), [papers]);
  const pool = papers.filter((p) => screening.get(p.id)?.decision !== "exclude");
  const unassigned = pool.filter((p) => themesOf(p.id).length === 0);

  const suggest = async () => {
    setBusy(true);
    const r = await suggestThemes(pool.slice(0, 60), [project?.title, aim.statement, ...questions.map((q) => q.text)].filter(Boolean).join("\n"), themes.map((t) => t.name));
    setBusy(false);
    if (!r.data) return showToast({ title: tr("ما طلعت ثيمات"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    setSugg(r.data.list.map((t) => ({ ...t, keep: true })));
  };

  const accept = async () => {
    if (!sugg) return;
    for (const s of sugg.filter((x) => x.keep)) {
      const existing = themes.find((t) => t.name.trim() === s.name.trim());
      const theme = existing ?? (await addTheme(s.name, s.description));
      if (!theme) continue;
      for (const pid of s.paperIds) await link(pid, theme.id);
    }
    showToast({ title: tr("انحفظت الثيمات"), desc: tr("تقدرون تنقلون أي دراسة بين الثيمات."), icon: Check, tone: "brand" });
    setSugg(null);
  };

  return (
    <div className="pw-grid">
      <section className="pw-card s4">
        <h2>{tr("الثيمات")}</h2>
        <p className="pw-sub">{tr("بدل التصنيف الثابت: ويسي يقترح ثيمات تناسب موضوعكم من دراساتكم، وأنتم تعتمدون وتعدّلون.")}</p>
        <LocalNotice show={local} />
        <button type="button" className="pw-btn primary" disabled={busy || pool.length < 2 || !canWrite} onClick={() => void suggest()}>
          <WMark size={16} aria-hidden /> {themes.length ? tr("اقترحوا ترتيب جديد") : tr("اقترحوا ثيمات")}
        </button>
        {pool.length < 2 && <p className="pw-sub text-xs">{tr("تحتاجون دراستين على الأقل بالمكتبة.")}</p>}
        <form
          className="pw-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void addTheme(name.trim()).then(() => setName(""));
          }}
        >
          <input className="pw-in !w-auto flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("ثيم جديد")} aria-label={tr("اسم الثيم")} maxLength={80} />
          <button type="submit" className="pw-btn" disabled={!name.trim() || !canWrite} aria-label={tr("أضيفوا ثيم")}>
            <Plus size={16} />
          </button>
        </form>
        {busy && <Busy label={tr("ويسي يقرأ الدراسات ويرتّبها…")} />}
        {unassigned.length > 0 && themes.length > 0 && (
          <div className="pw-note">
            <span>{tr("{0} دراسة بدون ثيم.", unassigned.length)}</span>
          </div>
        )}
      </section>

      <section className="pw-card s8">
        {sugg ? (
          <>
            <h2>{tr("راجعوا الثيمات المقترحة")}</h2>
            <ul className="pw-list">
              {sugg.map((s, i) => (
                <li key={i} className={`pw-item${s.keep ? "" : " dim"}`}>
                  <input type="checkbox" className="pw-check" checked={s.keep} onChange={(e) => setSugg((l) => l?.map((x, j) => (j === i ? { ...x, keep: e.target.checked } : x)) ?? null)} aria-label={tr("اختاروا الثيم")} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <input className="pw-in" dir="auto" value={s.name} onChange={(e) => setSugg((l) => l?.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) ?? null)} aria-label={tr("اسم الثيم")} />
                    <div className="d">{s.description}</div>
                    <div className="pw-row">
                      {s.paperIds.map((id) => (
                        <PaperChip key={id} paper={byId.get(id)} />
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pw-row">
              <button type="button" className="pw-btn primary" onClick={() => void accept()}>
                <Check size={16} aria-hidden /> {tr("اعتمدوا المختار")}
              </button>
              <button type="button" className="pw-btn ghost" onClick={() => setSugg(null)}>
                {tr("إلغاء")}
              </button>
            </div>
          </>
        ) : themes.length === 0 ? (
          <Empty title={tr("ما فيه ثيمات بعد")} sub={tr("اقترحوها من ويسي أو أضيفوها بأيديكم.")} />
        ) : (
          <div className="flex flex-col gap-3">
            {themes.map((t) => (
              <div key={t.id} className="pw-phase">
                <header>
                  <input className="pw-in !w-auto flex-1 !bg-transparent !border-transparent !px-1 text-base" dir="auto" defaultValue={t.name} onBlur={(e) => e.target.value.trim() && e.target.value !== t.name && void updateTheme(t.id, { name: e.target.value.trim() })} aria-label={tr("اسم الثيم")} disabled={!canWrite} />
                  <span className="pw-chip mut">{tr("{0} دراسة", papersOf(t.id).length)}</span>
                </header>
                <ul>
                  {t.description && <li className="d px-2 text-[13px] text-[#A1A1AA]">{t.description}</li>}
                  <li className="pw-row px-2">
                    {papersOf(t.id).map((id) => (
                      <span key={id} className="pw-chip">
                        <span title={byId.get(id)?.title}>{byId.get(id)?.title.slice(0, 48) ?? tr("دراسة محذوفة")}</span>
                        {canWrite && (
                          <button type="button" aria-label={tr("فكّوا الربط")} onClick={() => void unlink(id, t.id)}>
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))}
                  </li>
                  {canWrite && (
                    <li className="pw-row px-2 pb-1">
                      <select className="pw-sel !w-auto flex-1" value={assign[t.id] ?? ""} onChange={(e) => setAssign((a) => ({ ...a, [t.id]: e.target.value }))} aria-label={tr("أضيفوا دراسة للثيم")}>
                        <option value="">{tr("أضيفوا دراسة…")}</option>
                        {pool
                          .filter((p) => !papersOf(t.id).includes(p.id))
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title.slice(0, 90)}
                            </option>
                          ))}
                      </select>
                      <button type="button" className="pw-btn sm" disabled={!assign[t.id]} onClick={() => (void link(assign[t.id], t.id), setAssign((a) => ({ ...a, [t.id]: "" })))}>
                        {tr("أضيفوا")}
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
