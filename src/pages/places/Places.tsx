import { useState } from "react";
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
    <Link to={tool.to} className={`pl-card ${photo ? "" : "pl-card--plain"}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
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

/** الرحلة: هيرو + بطاقة لكل مرحلة (رقمها واسمها)، وضغطها يفتح ورقة فيها أدوات المرحلة */
export function JourneyPage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState<JourneyStage | null>(null);
  return (
    <div className="pl pl--journey">
      <Hero id="journey" action={tr("ابدأ من البداية")} onAction={() => setOpen(JOURNEY_STAGES[0])} />
      <ol className="pl-stages" aria-label={tr("مراحل البحث")}>
        {JOURNEY_STAGES.map((s, i) => (
          <li key={s.id}>
            <button type="button" className={`pl-stage ${s.photo ? "pl-stage--photo" : ""}`} style={s.photo ? { backgroundImage: `url(${s.photo})` } : undefined} onClick={() => setOpen(s)}>
              {s.photo && <span className="pl-shade" aria-hidden="true" />}
              <span className="pl-stage__n" aria-hidden="true">
                {i + 1}
              </span>
              <b>{s.label}</b>
              <span className="pl-stage__why">{s.why}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="pl-note">{tr("المرحلة الحالية والجاهزية تجي من الروبرك المؤكد — قريباً")}</p>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.label ?? ""}>
        {open && (
          <>
            <p className="pl-sheet__why">{open.why}</p>
            <ul className="pl-list">
              {open.tools.map((t) => (
                <li key={t.to}>
                  <button type="button" className="pl-row" onClick={() => navigate(t.to)}>
                    <b>{t.label}</b>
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
