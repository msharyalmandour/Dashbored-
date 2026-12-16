import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isEn, tr } from "../../lib/i18n";
import { FILES_TOOLS, JOURNEY_STAGES, PLACES, TEAM_TOOLS, type PlaceId, type Tool } from "../../lib/places";
import { Badge, Button } from "../../components/ds";
import "../../styles/places.css";

/* صفحات الأماكن (المرحلة ٦، ui_v2). كل أداة موجودة لها مدخل هنا (A4) — ما فيه شي انحذف.
   الرحلة هنا ترتيب المراحل وأدواتها بس؛ المرحلة الحالية والجاهزية من الروبرك المؤكد تجي بالمرحلة ١١. */

const Chevron = isEn ? ChevronRight : ChevronLeft;

function placeOf(id: PlaceId) {
  return PLACES.find((p) => p.id === id)!;
}

function ToolList({ tools, label }: { tools: Tool[]; label: string }) {
  return (
    <ul className="pl-list" aria-label={label}>
      {tools.map((t) => (
        <li key={t.to}>
          <Link to={t.to} className="pl-row">
            <span className="pl-row__text">
              <b>{t.label}</b>
              {t.hint && <span>{t.hint}</span>}
            </span>
            <Chevron size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function JourneyPage() {
  const p = placeOf("journey");
  return (
    <div className="pl">
      <header className="pl-head">
        <h1 className="ds-display">{p.label}</h1>
        <p className="pl-what">{p.what}</p>
        <Badge>{tr("المرحلة الحالية والجاهزية تجي من الروبرك المؤكد — قريباً")}</Badge>
      </header>
      <ol className="pl-path">
        {JOURNEY_STAGES.map((s, i) => (
          <li key={s.id} className="pl-stage">
            <span className="pl-stage__dot" aria-hidden="true">
              {i + 1}
            </span>
            <div className="pl-stage__body">
              <h2 className="pl-stage__title">{s.label}</h2>
              <p className="pl-stage__why">{s.why}</p>
              <div className="pl-chips">
                {s.tools.map((t) => (
                  <Link key={t.to} to={t.to} className="pl-chip">
                    {t.label}
                  </Link>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** صفحة عمل (A8.6): كرت كبير بزر أساسي واحد فوق، وبعدها باقي الأدوات كقائمة */
function ActionPlace({ id, heroTitle, heroText, heroAction, heroTo, tools }: { id: PlaceId; heroTitle: string; heroText: string; heroAction: string; heroTo: string; tools: Tool[] }) {
  const p = placeOf(id);
  const navigate = useNavigate();
  return (
    <div className="pl">
      <header className="pl-head">
        <h1 className="ds-display">{p.label}</h1>
        <p className="pl-what">{p.what}</p>
      </header>
      <section className="pl-hero">
        <h2 className="pl-hero__title" data-own-color="">{heroTitle}</h2>
        <p className="pl-hero__text">{heroText}</p>
        <Button onGradient onClick={() => navigate(heroTo)}>
          {heroAction}
        </Button>
      </section>
      <ToolList tools={tools.filter((t) => t.to !== heroTo)} label={p.label} />
    </div>
  );
}

export function TeamPlacePage() {
  return (
    <ActionPlace
      id="team"
      heroTitle={tr("وش عليكم اليوم؟")}
      heroText={tr("مهامكم أول، وبعدها مهام الفريق.")}
      heroAction={tr("افتحوا المهام")}
      heroTo="/tasks"
      tools={TEAM_TOOLS}
    />
  );
}

export function FilesPlacePage() {
  return (
    <ActionPlace
      id="files"
      heroTitle={tr("ارموا أي شي")}
      heroText={tr("ملف، دراسة، موعد، ملاحظة — ويسي يرتّبه بمكانه، وأنتم تأكدون اللي مو واضح.")}
      heroAction={tr("ارموا ملف")}
      heroTo="/drop"
      tools={FILES_TOOLS}
    />
  );
}
