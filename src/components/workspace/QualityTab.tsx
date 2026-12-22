import { useMemo } from "react";
import { AlertCircle, Check, CircleAlert, Download, ExternalLink, X as XIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useProposal } from "../../hooks/useProposal";
import { useMethodology } from "../../hooks/useMethodology";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useOutputs, useRequirements, useScreening, useWriting } from "../../hooks/useWorkspaceData";
import { DESIGNS, GUIDELINES, PROFILE_KEY, designOf, parseProfile, suggestDesign, type Profile } from "../../lib/researchProfile";
import { checkCitations } from "../../lib/referenceIO";
import { NEEDS_RE, WRITING_SECTIONS } from "../../lib/workspaceReport";
import { exportOutput, type DocSpec } from "../../lib/outputs";
import { tr } from "../../lib/i18n";
import { qualityReport } from "../../lib/researchQuality";
import { LocalNotice } from "./shared";

type Level = "ok" | "warn" | "fix";
interface Check_ {
  area: string;
  level: Level;
  text: string;
  to?: string;
}

/** الجودة والإرشادات: نوع الدراسة ← أدواتها وإرشاد الإبلاغ المناسب، وتقرير جودة من بيانات المشروع الحقيقية (بدون ذكاء ولا تخمين) */
export default function QualityTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { project } = useResearchProject();
  const { papers } = useEvidencePapers();
  const { aim, questions } = useProposal();
  const { methodology } = useMethodology();
  const { requirements } = useRequirements();
  const { screening } = useScreening();
  const { sections, meta, save, local } = useWriting();
  const outputs = useOutputs();

  const profile: Profile = parseProfile(meta(PROFILE_KEY));
  const designId = profile.design ?? suggestDesign(project?.researchType ?? "");
  const design = designOf(designId);
  const guide = design ? GUIDELINES[design.guideline] : undefined;
  const done = new Set(guide ? (profile.done?.[guide.id] ?? []) : []);
  const saveProfile = (p: Profile) => void save(PROFILE_KEY, { content: JSON.stringify(p), title: "profile" });
  const toggle = (i: number) => {
    if (!guide) return;
    const next = new Set(done);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    saveProfile({ ...profile, design: designId, done: { ...(profile.done ?? {}), [guide.id]: [...next].sort((a, b) => a - b) } });
  };

  const checks = useMemo<Check_[]>(() => {
    const out: Check_[] = [];
    const approved = requirements.filter((r) => r.status === "approved");
    // ١) الأقسام اللي طلبتها الدكتورة مقابل المكتوب
    for (const r of approved.filter((x) => x.kind === "section")) {
      const sec = WRITING_SECTIONS.find((s) => s.match.test(`${r.title} ${r.detail}`));
      const written = sec ? (sections.get(sec.key)?.content.trim().length ?? 0) > 80 : false;
      out.push({ area: tr("قسم مطلوب"), level: written ? "ok" : "fix", text: written ? tr("«{0}» مكتوب", r.title) : tr("«{0}» مطلوب وما انكتب بعد", r.title), to: "/project/writing" });
    }
    // ٢) عدد الدراسات المطلوب
    const need = approved.find((r) => r.kind === "study_count");
    const included = papers.filter((p) => screening.get(p.id)?.decision === "include").length;
    if (need) {
      const n = Number(/\d+/.exec(`${need.title} ${need.detail}`)?.[0] ?? 0);
      const have = included || papers.length;
      out.push({ area: tr("عدد الدراسات"), level: n && have >= n ? "ok" : "warn", text: n ? tr("المطلوب {0}، عندكم {1} {2}", n, have, included ? tr("مقبولة") : tr("بالمكتبة")) : need.title, to: "/project/studies" });
    }
    // ٣) الملاحق المطلوبة
    for (const r of approved.filter((x) => x.kind === "appendix")) {
      const app = sections.get("appendices")?.content ?? "";
      const named = app && r.title.split(/\s+/).some((w) => w.length > 3 && app.toLowerCase().includes(w.toLowerCase()));
      out.push({ area: tr("ملحق"), level: named ? "ok" : "warn", text: named ? tr("«{0}» مذكور بالملاحق", r.title) : tr("«{0}» مطلوب — أضيفوه لقسم الملاحق", r.title), to: "/project/writing" });
    }
    // ٤) المراجع والاستشهادات
    const texts = [...sections.values()].map((s) => s.content.replace(NEEDS_RE, ""));
    const cited = new Set([...sections.values()].flatMap((s) => s.citations));
    const cc = checkCitations(texts, papers.filter((p) => cited.has(p.id)));
    if (texts.some((t) => t.trim())) {
      out.push({ area: tr("الاستشهادات"), level: cc.missing.length ? "fix" : "ok", text: cc.missing.length ? tr("{0} استشهاد بالنص بدون دراسة بالمكتبة", cc.missing.length) : tr("كل استشهاد بالنص له دراسة بالمكتبة ({0})", cc.matched), to: "/project/writing" });
      if (cc.uncited.length) out.push({ area: tr("المراجع"), level: "warn", text: tr("{0} مصادر مربوطة بالأقسام بس ما انذكرت بالنص", cc.uncited.length), to: "/project/writing" });
    }
    const flagged = [...sections.values()].reduce((a, s) => a + (s.content.match(/\[يحتاج مصدر\]/g) ?? []).length, 0);
    if (flagged) out.push({ area: tr("بدون مصدر"), level: "fix", text: tr("{0} فقرات معلّمة «يحتاج مصدر»", flagged), to: "/project/writing" });
    // ٥) اتساق الهدف والأسئلة والمنهجية
    out.push({ area: tr("الهدف"), level: aim.statement.trim() ? "ok" : "fix", text: aim.statement.trim() ? tr("الهدف مكتوب") : tr("الهدف ما انكتب"), to: "/proposal" });
    out.push({ area: tr("أسئلة البحث"), level: questions.length ? "ok" : "fix", text: questions.length ? tr("{0} أسئلة بحث", questions.length) : tr("ما فيه أسئلة بحث"), to: "/proposal" });
    if (design && design.family !== "review") {
      out.push({ area: tr("التصميم"), level: methodology.studyDesign.trim() ? "ok" : "fix", text: methodology.studyDesign.trim() ? tr("التصميم بالمنهجية: {0}", methodology.studyDesign) : tr("التصميم ما انكتب بالمنهجية"), to: "/methodology" });
      out.push({ area: tr("العينة"), level: methodology.sampling.sampleSize.trim() ? "ok" : "warn", text: methodology.sampling.sampleSize.trim() ? tr("حجم العينة: {0}", methodology.sampling.sampleSize) : tr("حجم العينة ما انحسب — استعملوا حاسبة الإحصاء"), to: "/stats" });
    }
    if (design?.family === "review") {
      const unscreened = papers.filter((p) => !screening.has(p.id)).length;
      out.push({ area: tr("الفحص"), level: unscreened ? "warn" : "ok", text: unscreened ? tr("{0} دراسة ما انفحصت على الشروط", unscreened) : tr("كل الدراسات انفحصت"), to: "/project/studies" });
    }
    // ٦) إرشاد الإبلاغ
    if (guide) {
      const pct = Math.round((done.size / guide.items.length) * 100);
      out.push({ area: guide.name, level: pct >= 90 ? "ok" : pct >= 50 ? "warn" : "fix", text: tr("{0}% من بنود {1} مغطاة", pct, guide.name) });
    }
    return out;
  }, [requirements, sections, papers, screening, aim.statement, questions.length, methodology, design, guide, done]);

  const quality = qualityReport(checks);
  const counts = quality.counts;

  const report = (): DocSpec => ({
    type: "document",
    title: tr("تقرير جودة البحث — {0}", project?.title ?? ""),
    subtitle: `${new Date().toISOString().slice(0, 10)}${design ? ` · ${design.ar}` : ""}${guide ? ` · ${guide.name}` : ""}`,
    rtl: true,
    blocks: [
      { heading: tr("يحتاج تعديل"), bullets: checks.filter((c) => c.level === "fix").map((c) => `${c.area}: ${c.text}`) },
      { heading: tr("يحتاج مراجعة"), bullets: checks.filter((c) => c.level === "warn").map((c) => `${c.area}: ${c.text}`) },
      { heading: tr("مكتمل"), bullets: checks.filter((c) => c.level === "ok").map((c) => `${c.area}: ${c.text}`) },
      ...(guide ? [{ heading: tr("بنود {0} الناقصة", guide.name), bullets: guide.items.filter((_, i) => !done.has(i)) }] : []),
    ],
  });

  const Icon = { ok: Check, warn: CircleAlert, fix: XIcon };

  return (
    <div className="pw-grid">
      <section className="pw-card s5">
        <h2>{tr("مسار بحثكم")}</h2>
        <p className="pw-sub">{tr("نوع الدراسة يحدد الأدوات والخطوات وإرشاد الإبلاغ. ويسي ما يفرض كل الأدوات على كل مشروع.")}</p>
        <LocalNotice show={local} />
        <label className="pw-lbl">
          {tr("تصميم الدراسة")}
          <select className="pw-sel" value={designId ?? ""} disabled={!canWrite} onChange={(e) => saveProfile({ ...profile, design: e.target.value || undefined })}>
            <option value="">{tr("اختاروا التصميم…")}</option>
            {(["quantitative", "qualitative", "mixed", "review", "case", "improvement"] as const).map((f) => (
              <optgroup key={f} label={{ quantitative: tr("كمي"), qualitative: tr("نوعي"), mixed: tr("مختلط"), review: tr("مراجعات"), case: tr("حالات"), improvement: tr("تحسين جودة") }[f]}>
                {DESIGNS.filter((d) => d.family === f).map((d) => (
                  <option key={d.id} value={d.id}>
                    {tr(d.ar)} — {d.en}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {design ? (
          <>
            <p className="pw-sub">{tr(design.why)}</p>
            {!profile.design && <p className="pw-note"><span>{tr("هذا اقتراح من نوع مشروعكم ({0}). اختاروا التصميم الدقيق عشان يتحفظ.", project?.researchType ?? "")}</span></p>}
            <div className="flex flex-col gap-1.5">
              <small className="text-[#A1A1AA]">{tr("أدوات هذا التصميم:")}</small>
              <div className="pw-row">
                {design.tools.map((t) => (
                  <Link key={t.to} to={t.to} className="pw-chip">
                    <span>{tr(t.label)}</span>
                  </Link>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="pw-note"><span>{tr("اختاروا التصميم عشان يطلع لكم إرشاد الإبلاغ والأدوات المناسبة.")}</span></p>
        )}

        {guide && (
          <div className="pw-phase">
            <header>
              <b>{guide.name}</b>
              <span className="pw-chip mut">
                {done.size}/{guide.items.length}
              </span>
              <span className="pw-spacer" />
              <a href={guide.url} target="_blank" rel="noreferrer" className="pw-btn sm ghost">
                <ExternalLink size={14} aria-hidden /> {tr("القائمة الرسمية")}
              </a>
            </header>
            <ul>
              <li className="px-2 text-[12px] text-[#A1A1AA]">
                {guide.full}
                {guide.note ? ` — ${tr(guide.note)}` : ""}
              </li>
              {guide.items.map((it, i) => (
                <li key={it}>
                  <label className="pw-item !py-2 cursor-pointer">
                    <input type="checkbox" className="pw-check" checked={done.has(i)} disabled={!canWrite} onChange={() => toggle(i)} />
                    <span className="t !text-[14px]" dir="ltr">
                      {i + 1}. {it}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pw-card s7">
        <div className="pw-row between">
          <h2>{tr("تقرير الجودة")}</h2>
          <div className="pw-row">
            <span className="pw-chip ok">{tr("{0} مكتمل", counts.ok)}</span>
            <span className="pw-chip">{tr("{0} مراجعة", counts.warn)}</span>
            <span className="pw-chip warn">{tr("{0} تعديل", counts.fix)}</span>
          </div>
        </div>
        <p className="pw-sub">{tr("يقارن مشروعكم بمتطلبات الدكتورة المعتمدة، والمراجع، والمنهجية، وإرشاد الإبلاغ — من بياناتكم مباشرة. التقرير يتحدّث كل ما عدّلتوا.")}</p>
        <div className="quality-hero" role="status">
          <b className="quality-score">{quality.score === null ? "—" : `${quality.score}%`}</b>
          <div>
            <strong>{quality.label}</strong>
            <small>{quality.blockers.length ? tr("{0} موقفات قبل التسليم — تحت بالترتيب", quality.blockers.length) : tr("ما فيه موقفات مسجلة")}</small>
          </div>
        </div>
        {quality.domains.length > 1 && (
          <div className="pw-row" aria-label={tr("جودة المجالات")}>
            {quality.domains.map((d) => (
              <span key={d.area} className="pw-chip">{d.area} · {d.score}%</span>
            ))}
          </div>
        )}
        {checks.length === 0 ? (
          <p className="pw-note"><AlertCircle size={16} aria-hidden className="mt-0.5 flex-none" /><span>{tr("ما فيه بيانات كافية للفحص. اعتمدوا متطلبات الدكتورة واكتبوا أقسامكم أول.")}</span></p>
        ) : (
          <ul className="pw-list">
            {(["fix", "warn", "ok"] as Level[]).flatMap((lv) =>
              checks
                .filter((c) => c.level === lv)
                .map((c, i) => {
                  const I = Icon[lv];
                  return (
                    <li key={`${lv}-${i}`} className={`pw-item${lv === "ok" ? " dim" : ""}`}>
                      <I size={18} aria-hidden className={`mt-0.5 flex-none ${lv === "fix" ? "text-white" : "text-[#5B9DFF]"}`} />
                      <div className="min-w-0 flex-1">
                        <div className="t">{c.text}</div>
                        <div className="d">{c.area}</div>
                      </div>
                      {c.to && lv !== "ok" && (
                        <Link to={c.to} className="pw-btn sm ghost flex-none">
                          {tr("افتحوا")}
                        </Link>
                      )}
                    </li>
                  );
                }),
            )}
          </ul>
        )}
        <div className="pw-row">
          <button type="button" className="pw-btn" onClick={() => void exportOutput(report(), "docx")}>
            <Download size={16} aria-hidden /> Word
          </button>
          <button
            type="button"
            className="pw-btn"
            disabled={!canWrite}
            onClick={() => {
              const spec = report();
              void outputs.add({ kind: "docx", title: spec.title, source: "quality", spec: spec as unknown as Record<string, unknown> }).then(() => showToast({ title: tr("انحفظ التقرير بسجل المخرجات"), icon: Check, tone: "brand" }));
            }}
          >
            {tr("احفظوه بسجل المشروع")}
          </button>
        </div>
      </section>
    </div>
  );
}
