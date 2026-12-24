import { useState } from "react";
import { ArrowLeft, CalendarDays, MessageCircle } from "lucide-react";
import PixelPhoto from "../brand/PixelPhoto";
import PixelWesy from "../brand/PixelWesy";
import PixelSky from "../wesychat/PixelSky";
import type { Act } from "../brand/pixelFrames";
import { tr } from "../../lib/i18n";
import { formatDateShort } from "../../lib/date";
import { loadTeams } from "../../lib/supervisorLocal";
import { TEAM_TONE, TONE_RANK, teamStatus, type TeamData, type WaitItem, type WaitKind } from "../../lib/supervisorDash";

/* بوابة الدكتورة — الرئيسية (2026-12-23): ترحيب وويسي ← شي واحد ينتظر ردها بكرت أبيض ← مواعيد اليوم ← فرقها بكروت لها صور.
   فعل واحد واضح بكل كرت، والتفاصيل داخل صفحة الفريق. */

const SHOTS: [string, string][] = [["/pic/t1.webp", "50% 22%"], ["/pic/t3.webp", "50% 25%"], ["/pic/s3.webp", "50% 20%"], ["/pic/t2.webp", "50% 15%"], ["/pic/w4.webp", "50% 20%"], ["/pic/s1.webp", "50% 15%"]];
/** لكل فريق صورة ثابتة حسب ترتيبه عند الدكتورة */
export const teamShot = (token: string) => SHOTS[Math.max(0, loadTeams().findIndex((t) => t.token === token)) % SHOTS.length];

export function DocHello({ hi, name, line, act = "wave" }: { hi: string; name: string; line: string; act?: Act }) {
  return (
    <section className="dx-hi">
      <PixelSky full deep className="dx-sky" />
      <div>
        <p>{hi}</p>
        <h1><bdi>{name}</bdi></h1>
        <span>{line}</span>
      </div>
      <span className="dx-hi-w"><PixelWesy act={act} size={170} /></span>
    </section>
  );
}

const KIND: Record<WaitKind, { label: () => string; go: () => string; act: Act }> = {
  extension: { label: () => tr("طلب وقت"), go: () => tr("شوفوه وردّوا"), act: "coffee" },
  receipt: { label: () => tr("خلّصوا طلبك"), go: () => tr("شوفوا اللي سووه"), act: "cheer" },
  minutes: { label: () => tr("محضر اجتماع"), go: () => tr("اقروه واعتمدوه"), act: "write" },
  decision: { label: () => tr("ينتظرون قرارك"), go: () => tr("جاوبوهم"), act: "think" },
  booking: { label: () => tr("طلب موعد"), go: () => tr("ردّوا على الموعد"), act: "wave" },
  question: { label: () => tr("سؤال من الفريق"), go: () => tr("جاوبوهم"), act: "think" },
  radar: { label: () => tr("انتبهوا"), go: () => tr("افتحوا الفريق"), act: "search" },
};

/** شي واحد كبير بالمرة، و«اللي بعده» يقلّب الباقي */
export function DocWait({ waits, onOpen, onAll }: { waits: WaitItem[]; onOpen: (w: WaitItem) => void; onAll: () => void }) {
  const list = waits.filter((w) => w.kind !== "radar");
  const [at, setAt] = useState(0);
  if (!list.length)
    return (
      <section className="dx-now calm">
        <h2>{tr("ما فيه شي ينتظرك")}</h2>
        <p>{tr("كل الطلبات ماشية مع الطلاب.")}</p>
        <span className="dx-now-w"><PixelWesy act="coffee" size={120} /></span>
      </section>
    );
  const i = at % list.length;
  const w = list[i];
  const k = KIND[w.kind];
  const detail = w.sub.startsWith(`${w.team} · `) ? w.sub.slice(w.team.length + 3) : w.sub;
  return (
    <section className="dx-now" data-more={list.length > 1 || undefined} aria-labelledby="dx-now-h">
      <header>
        <b id="dx-now-h">{list.length === 1 ? tr("شي واحد ينتظرك") : tr("{0} أشياء تنتظرك", list.length)}</b>
        {list.length > 1 && <button type="button" onClick={onAll}>{tr("كلها")}</button>}
      </header>
      <div className="dx-now-b" key={w.key}>
        <small>{k.label()} · <bdi>{w.team}</bdi></small>
        <h2 dir="auto">{w.kind === "extension" || w.kind === "question" ? w.title : detail || w.title}</h2>
        {(w.kind === "extension" || w.kind === "question") && detail && <p dir="auto">{detail}</p>}
      </div>
      <span className="dx-now-w" key={w.kind}><PixelWesy act={k.act} size={120} /></span>
      <footer>
        <button type="button" className="dx-go" onClick={() => onOpen(w)}>{k.go()}</button>
        {list.length > 1 && (
          <button type="button" className="dx-next" onClick={() => setAt(i + 1)}>
            {tr("التالي")} <bdi>{(i % list.length) + 1}/{list.length}</bdi>
          </button>
        )}
      </footer>
    </section>
  );
}

export interface DaySlot {
  id: string;
  time: string;
  durationMin: number;
  team: string;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

export function DocDay({ slots, nowMin, onAll }: { slots: DaySlot[]; nowMin: number; onAll: () => void }) {
  const upcoming = slots.filter((s) => toMin(s.time) + s.durationMin > nowMin);
  const next = upcoming[0];
  const shown = (upcoming.length ? upcoming : slots).slice(0, 3);
  return (
    <section className="dx-day" aria-labelledby="dx-day-h">
      <header>
        <h2 id="dx-day-h">{tr("يومك")}</h2>
        <button type="button" onClick={onAll}>{tr("كل المواعيد")}</button>
      </header>
      {shown.length === 0 ? (
        <p className="dx-none"><CalendarDays size={26} aria-hidden />{tr("ما فيه اجتماعات اليوم.")}</p>
      ) : (
        <ol>
          {shown.map((s) => {
            const inMin = toMin(s.time) - nowMin;
            return (
              <li key={s.id} className={s === next ? "on" : ""}>
                <b dir="ltr">{s.time}</b>
                <span>
                  <strong><bdi>{s.team}</bdi></strong>
                  <small>{s === next && inMin <= 0 ? tr("الحين") : s === next && inMin < 60 ? tr("بعد {0} دقيقة", inMin) : tr("{0} دقيقة", s.durationMin)}</small>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** التقدّم عشر مربعات بدل حلقة: نفس لغة البكسل */
export function PxBar({ pct }: { pct: number | null }) {
  const n = Math.round((pct ?? 0) / 10);
  return (
    <span className="dx-bar" role="img" aria-label={pct === null ? tr("ما فيه بيانات كافية بعد") : `${pct}%`}>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? "on" : ""} style={{ animationDelay: `${0.3 + i * 0.05}s` }} />)}
    </span>
  );
}

export function DocTeams({ teams, waits, onChat, onOpen, onDeadlines }: { teams: TeamData[]; waits: WaitItem[]; onChat: (t: TeamData) => void; onOpen: (t: TeamData) => void; onDeadlines?: (t: TeamData) => void }) {
  const rows = teams
    .filter((t) => t.state === "ok")
    .map((t) => ({ t, s: teamStatus(t, waits) }))
    .sort((a, b) => TONE_RANK[a.s.tone] - TONE_RANK[b.s.tone] || (a.s.pct ?? 0) - (b.s.pct ?? 0));
  if (!rows.length) return null;
  return (
    <section className="dx-teams" aria-labelledby="dx-teams-h">
      <h2 id="dx-teams-h">{tr("فرقك")}</h2>
      <div>
        {rows.map(({ t, s }) => {
          const [src, at] = teamShot(t.token);
          const due = t.dash?.project?.deadline;
          return (
            <article key={t.token} className="dx-team" data-tone={s.tone}>
              <button type="button" className="dx-team-o" onClick={() => onOpen(t)}>
                <span className="dx-team-p"><PixelPhoto src={src} focus={at} /></span>
                <em>{tr(TEAM_TONE[s.tone].label)}</em>
                <h3><bdi>{t.name || tr("فريق بدون اسم")}</bdi></h3>
                <span className="dx-team-n"><b dir="ltr">{s.pct === null ? "—" : `${s.pct}%`}</b><PxBar pct={s.pct} /></span>
                <span className="dx-team-y" dir="auto">{s.reason}</span>
              </button>
              <footer>
                <button type="button" onClick={() => onOpen(t)}>{tr("افتحوا البحث")}<ArrowLeft size={20} className="ltr:rotate-180" aria-hidden /></button>
                <button type="button" className="ic" onClick={() => onChat(t)} aria-label={tr("كلّموا {0}", t.name)}><MessageCircle size={22} aria-hidden /></button>
                {onDeadlines && t.dash && (
                  <button type="button" className="wide" onClick={() => onDeadlines(t)}><CalendarDays size={20} aria-hidden />{due ? tr("التسليم {0}", formatDateShort(due)) : tr("حددوا موعد التسليم")}</button>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
