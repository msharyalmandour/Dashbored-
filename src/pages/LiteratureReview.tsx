import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { BookMarked, ExternalLink } from "lucide-react";
import EmptyState from "../components/ui/EmptyState";
import { ResearchHeader, SourceTag, glassCard, gradientPill, sourceFromLink, themeLabelAr } from "../components/ui/researchUi";
import PhotoCard, { GlassStats, PhotoGrid } from "../components/ui/PhotoCard";
import { photoFor } from "../lib/doorPhotos";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import type { LiteratureTheme } from "../data/types";
import { tr, tre, trxe } from "../lib/i18n";

const themeOrder: LiteratureTheme[] = [
  "Delirium",
  "Nursing Knowledge",
  "Detection Tools",
  "Tool Utilization",
  "Patient Outcomes",
];

/** أرقام غربية 0–9 بكل مكان */
const arDigit = (n: number) => String(n);

export default function LiteratureReview() {
  const { papers } = useEvidencePapers();
  const reviewed = papers.filter((p) => p.reviewStatus === "reviewed").length;
  const collected = papers.length;
  const pct = collected > 0 ? Math.round((reviewed / collected) * 100) : 0;

  // المحاور اللي فيها دراسات فقط، بنفس الترتيب القديم
  const themes = themeOrder
    .map((theme) => ({ theme, studies: papers.filter((p) => p.theme === theme) }))
    .filter((t) => t.studies.length > 0);
  const [picked, setPicked] = useState<LiteratureTheme | null>(null);
  const current = themes.find((t) => t.theme === picked) ?? themes[0];

  if (collected === 0) {
    return (
      <div className="space-y-6">
        <ResearchHeader title={tre("مراجعة الأدبيات")} subtitle={tre("المحاور وكل دراسة فيها، مجموعة من مكتبة أدلتكم.")} />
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

  const statusOf = (studies: typeof papers) => {
    const done = studies.filter((s) => s.reviewStatus === "reviewed").length;
    return done === studies.length ? tre("تمت مراجعتها") : done > 0 ? tre("قيد المراجعة") : tre("لم تبدأ");
  };

  return (
    <div dir="ltr" lang="en" className="space-y-6">
      <ResearchHeader
        title={tre("مراجعة الأدبيات")}
        subtitle={tre("المحاور وكل دراسة فيها. {0} من {1} دراسة تمت مراجعتها ({2}%).", reviewed, collected, pct)}
        action={
          <Link to="/evidence" className={gradientPill}>{tre("مكتبة الأدلة")}</Link>
        }
      />
      <div className="h-1.5 max-w-md overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-l from-ws-accent3 to-ws-accent transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>

      {collected > 0 && (
        <div dir="rtl" lang="ar">
          <PhotoGrid cols={4}>
            {themes.slice(0, 4).map(({ theme, studies }, i) => {
              const done = studies.filter((x) => x.reviewStatus === "reviewed").length;
              return (
                <PhotoCard
                  key={theme}
                  photo={photoFor("search", i)}
                  pill={`${studies.length}`}
                  tag={statusOf(studies)}
                  tagState={studies.length > 0 && done === studies.length ? "go" : done > 0 ? "wait" : "plain"}
                  title={themeLabelAr[theme] ?? theme}
                  meta={tr("{0} من {1} تمت مراجعتها", done, studies.length)}
                  onClick={() => setPicked(theme)}
                />
              );
            })}
          </PhotoGrid>
          <GlassStats
            items={[
              { label: tr("المحاور"), value: themes.length, note: tr("في الفصل") },
              { label: tr("الدراسات"), value: collected, note: tr("مجموعة") },
              { label: tr("مراجَعة"), value: reviewed, note: tr("خلصت") },
              { label: tr("الإنجاز"), value: `${pct}%`, note: tr("من الفصل") },
            ]}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <p className="mb-3 text-sm text-ws-muted">{tre("المحاور")}</p>
          <div className="space-y-3">
            {themes.map(({ theme, studies }, i) => {
              const on = theme === current.theme;
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => setPicked(theme)}
                  aria-pressed={on}
                  className={clsx(
                    "flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-start transition-colors",
                    on
                      ? "border-ws-accent2/70 bg-ws-accent/[0.12]"
                      : "border-[rgba(255,107,0,.2)] bg-[rgba(24,16,8,.88)] hover:border-ws-accent2/50",
                  )}
                >
                  <span
                    className={clsx(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold",
                      on ? "border-ws-accent3 text-ws-accent3" : "border-white/20 text-ws-muted",
                    )}
                  >
                    {arDigit(i + 1)}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-ws-text">{themeLabelAr[theme]}</span>
                    <span className="block text-xs text-ws-muted">
                      {arDigit(studies.length)} {studies.length === 1 ? tre("دراسة") : tre("دراسات")} · {statusOf(studies)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <section className={clsx(glassCard, "space-y-5 p-6 md:p-7")}>
          <div>
            <p className="text-sm text-ws-accent3">{trxe("المحور {0}", arDigit(themes.indexOf(current) + 1))}</p>
            <h2 className="mt-1 font-kufi text-3xl font-extrabold leading-tight">{themeLabelAr[current.theme]}</h2>
            <p className="mt-1.5 text-sm text-ws-muted">
              {arDigit(current.studies.length)} {current.studies.length === 1 ? tre("دراسة") : tre("دراسات")} · {statusOf(current.studies)}
            </p>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-5">
            {current.studies.map((study) => {
              const done = study.reviewStatus === "reviewed";
              return (
                <article key={study.id} className="rounded-2xl bg-white/[0.04] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SourceTag label={sourceFromLink(study.link)} />
                      <span className={clsx("text-xs font-semibold", done ? "text-ws-accent3" : "text-ws-accent3")}>
                        {done ? tre("✓ تمت مراجعتها") : tre("تم جمعها")}
                      </span>
                    </div>
                    <span className="text-sm text-ws-muted">{study.year}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold leading-snug" dir="auto">
                    {study.title}
                  </h3>
                  <p className="mt-1 text-xs text-ws-muted" dir="auto">
                    {[study.authors, study.studyDesign].filter(Boolean).join(" · ")}
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white/[0.04] p-3.5">
                      <p className="text-xs font-bold text-ws-muted">{tre("أهم النتائج")}</p>
                      <p className="mt-1 text-sm leading-relaxed">{study.keyFinding || "—"}</p>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] p-3.5">
                      <p className="text-xs font-bold text-ws-muted">{tre("الصلة بالبحث")}</p>
                      <p className="mt-1 text-sm leading-relaxed">{study.relevance || "—"}</p>
                    </div>
                  </div>

                  <div className="mt-3 text-sm">
                    {study.link ? (
                      <a href={study.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-ws-muted hover:text-ws-text">
                        <ExternalLink size={13} />{tre("الأصل")}</a>
                    ) : (
                      <span className="text-ws-muted/60">{tre("لا يوجد رابط مرفق")}</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
