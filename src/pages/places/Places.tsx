import WesyLoad from "../../components/brand/WesyLoad";
import { useEffect, useState } from "react";
import { useResearchProject } from "../../hooks/useResearchProject";
import { loadJourney, type JourneyData } from "../../lib/journeyData";
import { behind, STAGE_BY_KEY, stageTitle, type DueKind } from "../../lib/journeyEngine";
import { submissionCountdown } from "../../lib/date";
import { currentStage } from "../../lib/stagePage";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { isEn, tr } from "../../lib/i18n";
import { FILES_TOOLS, JOURNEY_STAGES, PLACES, TEAM_TOOLS, type JourneyStage, type PlaceId, type Tool } from "../../lib/places";
import { Button, Sheet } from "../../components/ds";
import "../../styles/places.css";

/* صفحات الأماكن بنفس أسلوب الرئيسية اللي اعتمده المالك (٢٠٢٦-١٢-١٦):
   هيرو بصورة فوق (اسم المكان + سطر وش هو + زر واحد) ← بعدين بطاقات أقسامه.
   الآيباد والكمبيوتر: شاشة وحدة بدون سكرول. الجوال يتمرّر.
   كل أداة موجودة لها بطاقة هنا (A4) — ما فيه شي انحذف. */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const Chev = isEn ? ChevronRight : ChevronLeft;

function placeOf(id: PlaceId) {
  return PLACES.find((p) => p.id === id)!;
}

function Hero({ id, action, onAction }: { id: PlaceId; action: string; onAction: () => void }) {
  const p = placeOf(id);
  const photo = p.photo;
  return (
    <section className="pl-hero" style={{ backgroundImage: `url(${photo})` }}>
      <span className="pl-shade" aria-hidden="true" />
      <div className="pl-hero__body">
        <h1 className="pl-hero__title" data-own-color="">
          {p.label}
        </h1>
        <p className="pl-hero__text">{p.what}</p>
        <Button icon={<Arrow size={18} />} onClick={onAction}>
          {action}
        </Button>
      </div>
    </section>
  );
}

/** بطاقة أداة بصورة موضوعها (places.ts) */
function ToolCard({ tool }: { tool: Tool }) {
  const photo = tool.photo;
  return (
    <Link to={tool.to} title={tool.hint ? `${tool.label} — ${tool.hint}` : tool.label} className={`pl-card ${photo ? "" : "pl-card--plain"}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
      {photo && <span className="pl-shade" aria-hidden="true" />}
      <b>{tool.label}</b>
      {tool.hint && <span>{tool.hint}</span>}
      <Chev className="pl-card__go" size={18} aria-hidden="true" />
    </Link>
  );
}

function ActionPlace({ id, action, heroTo, tools }: { id: PlaceId; action: string; heroTo: string; tools: Tool[] }) {
  const navigate = useNavigate();
  const rest = tools.filter((t) => t.to !== heroTo);
  return (
    <div className="pl" data-count={rest.length}>
      <Hero id={id} action={action} onAction={() => navigate(heroTo)} />
      <nav className="pl-cards" aria-label={placeOf(id).label}>
        {rest.map((t) => (
          <ToolCard key={t.to} tool={t} />
        ))}
      </nav>
    </div>
  );
}

export function TeamPlacePage() {
  return <ActionPlace id="team" action={tr("افتحوا المهام")} heroTo="/tasks" tools={TEAM_TOOLS} />;
}

export function FilesPlacePage() {
  return <ActionPlace id="files" action={tr("ارموا ملف")} heroTo="/drop" tools={FILES_TOOLS} />;
}

/** يجمع مراحل المشروع (research_stages) تحت مجموعات العرض: أبعد موعد، وهل خلصت، وهل فيها مرحلة تنطبق */
function groupInfo(data: JourneyData | null, groupId: string) {
  if (!data || !data.stages.length) return null;
  const list = data.stages.filter((s) => s.applies && STAGE_BY_KEY.get(s.key)?.group === groupId);
  if (!list.length) return { applies: false, due: null as string | null, done: false, kind: null as DueKind | null, stages: list };
  const dues = list.map((s) => s.due).filter((d): d is string => !!d).sort();
  const last = list.find((s) => s.due === dues.at(-1));
  return { applies: true, due: dues.at(-1) ?? null, done: list.every((s) => s.status === "done"), kind: last?.kind ?? null, stages: list };
}

/** الرحلة: هيرو + بطاقة لكل مرحلة (رقمها واسمها وموعدها من الخطة)، وضغطها يفتح ورقة فيها مراحلها الدقيقة وأدواتها */
export function JourneyPage() {
  const navigate = useNavigate();
  const { project, loading: projectLoading } = useResearchProject();
  const [open, setOpen] = useState<JourneyStage | null>(null);
  const [data, setData] = useState<JourneyData | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const journeyLoading = projectLoading || (!!project?.id && loadedFor !== project.id);
  useEffect(() => {
    if (projectLoading || !project?.id) return;
    let alive = true;
    const pid = project.id;
    void loadJourney(pid)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null))
      .finally(() => alive && setLoadedFor(pid));
    return () => {
      alive = false;
    };
  }, [project?.id, projectLoading]);
  const hasPlan = !!data?.stages.some((s) => s.due);
  const current = data ? currentStage(data.stages) : null;
  // خريطة المالك النهائية 10 مراحل دائمًا (2026-12-19): ما نخفي مرحلة لأن الروبرك
  // ما ذكرها — الرئيسية والخط الزمني يعرضان 10، فالرحلة تعرض نفس العشر بنفس الترتيب.
  const visible = JOURNEY_STAGES;
  const today = new Date().toISOString().slice(0, 10);
  const late = data ? behind(data.stages.map((s) => ({ key: s.key, due: s.due, done: s.status === "done", kind: s.kind, applies: s.applies })), data.deadline, today) : null;
  return (
    <div className="pl pl--journey">
      <Hero id="journey" action={journeyLoading ? tr("خطتك ومواعيدها") : hasPlan ? tr("خطتك ومواعيدها") : tr("ابنِ خطتك")} onAction={() => navigate("/journey/plan")} />
      <ol className="pl-stages" aria-label={tr("مراحل البحث")} aria-busy={journeyLoading || undefined}>
        {visible.map((s, i) => {
          const g = groupInfo(data, s.id);
          return (
            <li key={s.id}>
              <button type="button" title={`${s.label} — ${s.why}`} className={`pl-stage ${s.photo ? "pl-stage--photo" : ""} ${g?.done ? "is-done" : ""}`} style={s.photo ? { backgroundImage: `url(${s.photo})` } : undefined} onClick={() => setOpen(s)}>
                {s.photo && <span className="pl-shade" aria-hidden="true" />}
                <span className="pl-stage__n" aria-hidden="true">
                  {g?.done ? "✓" : i + 1}
                </span>
                <b>{s.label}</b>
                <span className="pl-stage__why">{s.why}</span>
                {g?.due && !g.done && (
                  <span className={`pl-stage__due ${g.kind === "official" ? "is-official" : ""}`}>
                    {tr("لين {0}", `\u2066${g.due}\u2069`)}
                    {g.kind === "official" ? ` · ${tr("رسمي")}` : g.kind === "suggested" ? ` · ${tr("مقترح")}` : ""}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {current && (
        <button type="button" className="pl-current" onClick={() => navigate(`/journey/stage/${current.key}`)} data-testid="pl-current">
          <span>{tr("أنت الحين في")}</span>
          <b>{stageTitle(current.key, isEn ? "en" : "ar")}</b>
          <Chev size={18} aria-hidden="true" />
        </button>
      )}
      {journeyLoading ? (
        <WesyLoad title={tr("ويسي يفتح رحلتكم")} />
      ) : (
      <>
      <p className="pl-note" data-testid="journey-pulse">
        {[project?.title?.trim(), current ? stageTitle(current.key, isEn ? "en" : "ar") : "", project?.targetSubmissionDate ? submissionCountdown(project.targetSubmissionDate) : data?.deadline ? submissionCountdown(data.deadline) : ""].filter(Boolean).join(" · ")}
      </p>
      <p className="pl-note">
        {late ? tr("متأخرين بـ{0} مرحلة. افتح خطتك وشوف وش ينضغط.", late.late.length) : hasPlan ? tr("المواعيد من خطتك. الرسمي من ملفاتك، والمقترح تقدر تعدّله.") : tr("ابنِ خطتك من روبركك المؤكد وموعد التسليم.")}
      </p>
      </>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.label ?? ""}>
        {open && (
          <>
            <p className="pl-sheet__why">{open.why}</p>
            {(groupInfo(data, open.id)?.stages.length ?? 0) > 0 && (
              <ul className="pl-list">
                {groupInfo(data, open.id)!.stages.map((st) => (
                  <li key={st.key}>
                    <button type="button" className="pl-row" onClick={() => navigate(`/journey/stage/${st.key}`)}>
                      <b title={tr(STAGE_BY_KEY.get(st.key)?.ar ?? st.title)}>{st.status === "done" ? "✓ " : ""}{tr(STAGE_BY_KEY.get(st.key)?.ar ?? st.title)}</b>
                      <span className="pl-row__due">{st.status === "done" ? tr("خلصت") : st.due ? tr("لين {0}", `\u2066${st.due}\u2069`) : ""}</span>
                      <Chev size={18} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <ul className="pl-list">
              {open.tools
                // لا تكرار: أداة بنفس اسم مرحلة دقيقة معروضة فوق (المقترح البحثي/المنهجية) تنحذف من قائمة الأدوات
                .filter((t) => !(groupInfo(data, open.id)?.stages ?? []).some((st) => tr(STAGE_BY_KEY.get(st.key)?.ar ?? st.title) === t.label))
                .map((t) => (
                <li key={t.to}>
                  <button type="button" className="pl-row" onClick={() => navigate(t.to)}>
                    <b title={t.label}>{t.label}</b>
                    <Chev size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sheet>
    </div>
  );
}
