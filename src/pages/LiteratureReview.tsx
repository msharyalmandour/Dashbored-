import { HNum, HRing, HeroData } from "../components/hero/HeroData";
import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { BookMarked, ExternalLink } from "lucide-react";
import EmptyState from "../components/ui/EmptyState";
import { glassCard, themeLabelAr } from "../components/ui/researchUi";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import type { LiteratureTheme } from "../data/types";
import { tr, tre } from "../lib/i18n";

const themeOrder: LiteratureTheme[] = [
  "Delirium",
  "Nursing Knowledge",
  "Detection Tools",
  "Tool Utilization",
  "Patient Outcomes",
];

export default function LiteratureReview() {
  const { papers, updateReviewStatus } = useEvidencePapers();
  const reviewed = papers.filter((p) => p.reviewStatus === "reviewed").length;
  const collected = papers.length;
  const pct = collected > 0 ? Math.round((reviewed / collected) * 100) : 0;

  // المحاور اللي فيها دراسات فقط، بنفس الترتيب القديم — ودراسات «عام»
  // (يدوية/مستوردة بلا محور هذيان قديم) بمجموعة أخيرة بدل ما تختفي الصفحة
  const general = papers.filter((p) => !themeOrder.includes(p.theme));
  const themes = [
    ...themeOrder.map((theme) => ({ theme: theme as string, studies: papers.filter((p) => p.theme === theme) })),
    ...(general.length ? [{ theme: "عام", studies: general }] : []),
  ].filter((t) => t.studies.length > 0);
  const [picked, setPicked] = useState<string | null>(null);
  const [studyId, setStudyId] = useState<string | null>(null);
  const current = themes.find((t) => t.theme === picked) ?? themes[0];

  if (collected === 0) {
    return (
      <div className="space-y-6">
        <div className={clsx(glassCard, "p-2")}>
          <EmptyState
            icon={BookMarked}
            title={tre("ما فيه دراسات لسا")}
            desc={tre("أضيفوا أول دراسة من مكتبة الأدلة عشان تبدأ مراجعة الأدبيات تتجمّع هنا.")}
          />
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="rv" dir="rtl">
      <HeroData>
        <HRing pct={pct} label={tr("راجعتوها")} />
        <HNum n={reviewed} of={collected} label={tr("دراسة")} />
        <HNum n={themes.length} label={tr("موضوع")} />
      </HeroData>
      <div className="rv-themes">
        {themes.map(({ theme, studies }) => (
          <button key={theme} type="button" className={theme === current.theme ? "on" : ""} onClick={() => { setPicked(theme); setStudyId(null); }}>
            {themeLabelAr[theme as LiteratureTheme] ?? tre("دراساتكم")}
            <span>{studies.length}</span>
          </button>
        ))}
        <Link to="/evidence">{tre("المراجع")}</Link>
      </div>
      <div className="rd">
        <div className="rd-list">
          {current.studies.map((study) => (
            <button key={study.id} type="button" className={study.id === (studyId ?? current.studies[0]?.id) ? "on" : ""} onClick={() => setStudyId(study.id)}>
              <b>{study.title}</b>
              <span>{study.year}{study.reviewStatus === "reviewed" ? ` · ${tre("مراجَعة")}` : ""}</span>
            </button>
          ))}
        </div>
        {(() => {
          const study = current.studies.find((s) => s.id === studyId) ?? current.studies[0];
          if (!study) return null;
          const bits = [
            [tre("الهدف"), study.aim],
            [tre("العينة"), study.sample],
            [tre("جمع البيانات"), study.dataCollection],
            [tre("أهم النتائج"), study.keyFinding],
            [tre("الصلة ببحثكم"), study.relevance],
          ];
          return (
            <article className="rd-read">
              <p className="rd-k">{[study.authors, study.year, study.country, study.studyDesign].filter(Boolean).join(" · ")}</p>
              <h2 data-own-color="" dir="auto">{study.title}</h2>
              {bits.filter(([, v]) => v).map(([k, v]) => (
                <section key={k}>
                  <p>{k}</p>
                  <div dir="auto">{v}</div>
                </section>
              ))}
              <div className="rd-acts">
                {study.link && (
                  <a href={study.link} target="_blank" rel="noreferrer">
                    <ExternalLink size={14} /> {tre("الأصل")}
                  </a>
                )}
                <button type="button" onClick={() => updateReviewStatus(study.id, study.reviewStatus === "reviewed" ? "collected" : "reviewed")}>
                  {study.reviewStatus === "reviewed" ? tre("راجعتها") : tre("علّموها مراجَعة")}
                </button>
              </div>
            </article>
          );
        })()}
      </div>
    </div>
  );
}
