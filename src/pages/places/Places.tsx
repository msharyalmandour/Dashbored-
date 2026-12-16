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
const PHOTOS = ["/home/photo-5.webp", "/home/photo-3.webp", "/home/photo-2.webp", "/home/photo-1.webp"];

function placeOf(id: PlaceId) {
  return PLACES.find((p) => p.id === id)!;
}

function Hero({ id, photo, action, onAction }: { id: PlaceId; photo: string; action: string; onAction: () => void }) {
  const p = placeOf(id);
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

/** بطاقة أداة: أول البطاقات بصور، والباقي سادة عشان ما تزحم */
function ToolCard({ tool, photo }: { tool: Tool; photo?: string }) {
  return (
    <Link to={tool.to} className={`pl-card ${photo ? "" : "pl-card--plain"}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
      {photo && <span className="pl-shade" aria-hidden="true" />}
      <b>{tool.label}</b>
      {tool.hint && <span>{tool.hint}</span>}
      <Chev className="pl-card__go" size={18} aria-hidden="true" />
    </Link>
  );
}

function ActionPlace({ id, photo, action, heroTo, tools, photoCards }: { id: PlaceId; photo: string; action: string; heroTo: string; tools: Tool[]; photoCards: number }) {
  const navigate = useNavigate();
  const rest = tools.filter((t) => t.to !== heroTo);
  return (
    <div className="pl" data-count={rest.length}>
      <Hero id={id} photo={photo} action={action} onAction={() => navigate(heroTo)} />
      <nav className="pl-cards" aria-label={placeOf(id).label}>
        {rest.map((t, i) => (
          <ToolCard key={t.to} tool={t} photo={i < photoCards ? PHOTOS[i % PHOTOS.length] : undefined} />
        ))}
      </nav>
    </div>
  );
}

export function TeamPlacePage() {
  return <ActionPlace id="team" photo="/home/photo-3.webp" action={tr("افتحوا المهام")} heroTo="/tasks" tools={TEAM_TOOLS} photoCards={3} />;
}

export function FilesPlacePage() {
  return <ActionPlace id="files" photo="/home/photo-2.webp" action={tr("ارموا ملف")} heroTo="/drop" tools={FILES_TOOLS} photoCards={3} />;
}

/** الرحلة: هيرو + بطاقة لكل مرحلة (رقمها واسمها)، وضغطها يفتح ورقة فيها أدوات المرحلة */
export function JourneyPage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState<JourneyStage | null>(null);
  return (
    <div className="pl pl--journey">
      <Hero id="journey" photo="/home/photo-5.webp" action={tr("ابدأ من البداية")} onAction={() => setOpen(JOURNEY_STAGES[0])} />
      <ol className="pl-stages" aria-label={tr("مراحل البحث")}>
        {JOURNEY_STAGES.map((s, i) => (
          <li key={s.id}>
            <button type="button" className="pl-stage" onClick={() => setOpen(s)}>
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
