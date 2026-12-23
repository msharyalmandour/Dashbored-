import PixelWesy from "../brand/PixelWesy";
import WMark from "../brand/WMark";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Check, Timer, Users, X } from "lucide-react";
import type { Task } from "../../data/types";
import { useWesyProfile, useTeamStrengths } from "../../hooks/useWesyProfile";
import { openAgent } from "../../lib/agentBus";
import { HOUR_FOR, MOODS, STRENGTHS, STRENGTH_WORDS, STRESSORS, WORK_TIME, type ReminderStyle, type Strength, type Stressor, type WesyProfile, type WorkTime } from "../../lib/wesyStyle";
import { tr } from "../../lib/i18n";
import PixelSky from "../wesychat/PixelSky";
import "../../styles/wy.css";
import "../../styles/work27.css";

/* «ويسي يفهمك» (2026-12-09): بطاقة الأسلوب، كرت ويسي بالرئيسية (كيف حالك)، كاسر التأجيل، واقتراح التوزيع للقائد.
   ويسي مو معالج نفسي: ما يشخّص، ولو الضغط تكرر يصغّر الخطوات ويدل على الدعم الرسمي. */

/** خط الاستشارات النفسية (المركز الوطني لتعزيز الصحة النفسية / وزارة الصحة) — تأكدنا منه 2026-12-09 */
export const SUPPORT_LINE = "920033360";
const OPEN_CARD = "wesy:open-style-card";
export const openStyleCard = () => window.dispatchEvent(new Event(OPEN_CARD));

/* ───────────── بطاقة أسلوبك ───────────── */

export function StyleCardHost() {
  const w = useWesyProfile();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN_CARD, on);
    return () => window.removeEventListener(OPEN_CARD, on);
  }, []);
  if (!open || !w.uid) return null;
  return <StyleCard initial={w.profile} onClose={() => setOpen(false)} onSave={w.saveProfile} />;
}

function StyleCard({ initial, onClose, onSave }: { initial: WesyProfile | null; onClose: () => void; onSave: (p: WesyProfile) => Promise<{ error: string | null }> }) {
  const [i, setI] = useState(0);
  const [p, setP] = useState<WesyProfile>(initial ?? { workTime: null, reminderStyle: null, stressors: [], strengths: [], remindHour: null, observe: true });
  const [saving, setSaving] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    card.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const steps = [
    {
      q: tr("متى تشتغل أحسن؟"),
      sub: tr("ويسي يعرف وقتك، ويقترح عليك على قده."),
      ok: !!p.workTime,
      body: (
        <div className="wy-opts">
          {(Object.keys(WORK_TIME) as WorkTime[]).map((k) => (
            <button key={k} type="button" className="wy-opt" aria-pressed={p.workTime === k} onClick={() => setP({ ...p, workTime: k, remindHour: HOUR_FOR[k] })}>
              {WORK_TIME[k]}
            </button>
          ))}
        </div>
      ),
    },
    {
      q: tr("كيف تحب ويسي يذكّرك؟"),
      sub: tr("بعض الناس يحبون الكلام المباشر، وبعضهم يحبونه بهدوء."),
      ok: !!p.reminderStyle,
      body: (
        <div className="wy-opts col">
          {(
            [
              ["direct", tr("مباشر"), tr("«عليك صياغة الفجوة اليوم.»")],
              ["gentle", tr("لطيف"), tr("«لو عندك وقت اليوم، نبدأ الفجوة؟»")],
            ] as [ReminderStyle, string, string][]
          ).map(([k, l, ex]) => (
            <button key={k} type="button" className="wy-opt big" aria-pressed={p.reminderStyle === k} onClick={() => setP({ ...p, reminderStyle: k })}>
              <b>{l}</b>
              <small>{ex}</small>
            </button>
          ))}
        </div>
      ),
    },
    {
      q: tr("وش أكثر شي يضغطك بالبحث؟"),
      sub: tr("اختر اللي ينطبق. ويسي يجهّز لك قبله ويصغّره لخطوات."),
      ok: true,
      body: (
        <div className="wy-opts">
          {(Object.keys(STRESSORS) as Stressor[]).map((k) => (
            <button key={k} type="button" className="wy-opt" aria-pressed={p.stressors.includes(k)} onClick={() => setP({ ...p, stressors: toggle(p.stressors, k) })}>
              {STRESSORS[k]}
            </button>
          ))}
        </div>
      ),
    },
    {
      q: tr("وش قوتك؟"),
      sub: tr("هذي بس تطلع لفريقك، عشان ويسي يقترح على القائد توزيع الشغل حسب القوة."),
      ok: true,
      body: (
        <div className="wy-opts">
          {(Object.keys(STRENGTHS) as Strength[]).map((k) => (
            <button key={k} type="button" className="wy-opt" aria-pressed={p.strengths.includes(k)} onClick={() => setP({ ...p, strengths: toggle(p.strengths, k) })}>
              {STRENGTHS[k]}
            </button>
          ))}
        </div>
      ),
    },
  ];
  const last = i === steps.length - 1;
  const cur = steps[i];

  return createPortal(
    <div className="wy-modal" role="dialog" aria-modal="true" aria-labelledby="wy-q" onClick={onClose}>
      <div className="wy-card" ref={card} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="wy-x" aria-label={tr("إغلاق")} onClick={onClose}>
          <X size={18} aria-hidden />
        </button>
        <div className="wy-head">
          <PixelWesy act="wave" size={84} />
          <div>
            <span className="wy-kick">{tr("بطاقة أسلوبك · {0} من {1}", String(i + 1), String(steps.length))}</span>
            <div className="wy-dots" aria-hidden>
              {steps.map((_, k) => (
                <i key={k} className={k <= i ? "on" : undefined} />
              ))}
            </div>
          </div>
        </div>
        <h2 id="wy-q">{cur.q}</h2>
        <p className="wy-sub">{cur.sub}</p>
        {cur.body}
        <p className="wy-private">{tr("خاص فيك: ما يشوفه القائد ولا الدكتورة (إلا نقاط القوة لفريقك). تقدر تعدّله أو تمسحه من «وش يعرف ويسي عني».")}</p>
        <div className="wy-foot">
          {i > 0 ? (
            <button type="button" className="wy-link" onClick={() => setI(i - 1)}>
              {tr("السابق")}
            </button>
          ) : (
            <button type="button" className="wy-link" onClick={onClose}>
              {tr("بعدين")}
            </button>
          )}
          <button
            type="button"
            className="wy-btn white"
            disabled={!cur.ok || saving}
            onClick={async () => {
              if (!last) return setI(i + 1);
              setSaving(true);
              await onSave(p);
              setSaving(false);
              onClose();
            }}
          >
            {last ? tr("احفظ بطاقتي ✓") : tr("التالي ←")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ───────────── كرت ويسي بالرئيسية ───────────── */

export function WesyHomeCard() {
  const w = useWesyProfile();
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<1 | 2 | 3 | null>(null);
  if (!w.loaded) return null;

  // ١) ما عبّى البطاقة
  if (!w.profile)
    return (
      <section className="wy-home" aria-labelledby="wy-h">
        <h2 id="wy-h">{tr("ويسي يبي يعرفك")}</h2>
        <div className="wy-hc">
          <PixelWesy className="wy-face" head size={54} />
          <p>{tr("أربع أسئلة بدقيقة: متى تشتغل، وكيف تحب التذكير، ووش يضغطك. ويسي يمشي على أسلوبك.")}</p>
          <button type="button" className="wy-btn white sm" onClick={openStyleCard}>
            {tr("بطاقة أسلوبك")}
          </button>
        </div>
      </section>
    );

  // ٢) ضغط أسبوعين ورا بعض: خطوات أصغر + الدعم
  if (w.stressedTwice && !w.moodNow)
    return <SupportCard />;

  // ٣) ما جاوب «كيف حالك» هالأسبوع
  if (!w.moodNow)
    return (
      <section className="wy-home" aria-labelledby="wy-h">
        <h2 id="wy-h">{tr("كيف حالك مع البحث هالأسبوع؟")}</h2>
        <div className="wy-hc">
          <PixelWesy className="wy-face" head size={54} />
          <p className="wy-ask">{tr("جاوب بضغطة، وويسي يمشي على قدّك هالأسبوع.")}</p>
          <div className="wy-moods" role="radiogroup" aria-label={tr("كيف حالك")}>
            {MOODS.map((m) => (
              <button key={m.v} type="button" role="radio" aria-checked={picked === m.v} className="wy-mood" onClick={() => setPicked(m.v)}>
                <span aria-hidden>{m.face}</span>
                {m.label}
              </button>
            ))}
          </div>
          {picked && (
            <>
              <input className="wy-in" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={tr("كلمة عن السبب (اختياري، خاص فيك)")} />
              <button type="button" className="wy-btn white sm" onClick={() => void w.setMood(picked, note)}>
                {tr("خلاص")}
              </button>
            </>
          )}
        </div>
      </section>
    );

  if (w.moodNow.mood === 1 && w.stressedTwice) return <SupportCard />;

  // ٤) الوضع العادي: سطر من ويسي حسب الأسبوع
  return (
    <Link to="/wesy/me" className="wys" aria-label={tr("ويسي معك")}>
      <PixelSky className="wys-sky" full />
      <span>
        <b>
          {w.moodNow.mood === 1
            ? tr("أسبوع ثقيل. خذ خطوة وحدة صغيرة اليوم، والباقي بكرة.")
            : w.moodNow.mood === 3
              ? tr("حلو! استغل الأسبوع وتقدّم خطوة زيادة.")
              : tr("أسبوع عادي. خطوة كل يوم تكفي.")}
        </b>
        <small>{tr("وش يعرف ويسي عنك ←")}</small>
      </span>
      <PixelWesy act="wave" rounds={2} size={132} />
    </Link>
  );
}

function SupportCard() {
  return (
    <section className="wy-home" aria-labelledby="wy-s">
      <h2 id="wy-s">{tr("خلّنا نخففها")}</h2>
      <div className="wy-hc support">
        <p>{tr("لاحظت إن الأسابيع الأخيرة ثقيلة عليك. هذا طبيعي بالبحث، ومو لازم تشيله لحالك.")}</p>
        <div className="wy-acts">
          <button type="button" className="wy-btn white sm" onClick={() => openAgent(tr("أنا مضغوط من البحث. أعطني خطوة وحدة صغيرة (15 دقيقة) أبدأ فيها اليوم من مهامي، وبس."))}>
            <Timer size={15} aria-hidden />
            {tr("خطوة 15 دقيقة")}
          </button>
          <Link to="/chat" className="wy-btn sm">
            <Users size={15} aria-hidden />
            {tr("كلّم فريقك")}
          </Link>
        </div>
        <p className="wy-help">
          {tr("ولو الضغط أكبر من البحث، كلّم الإرشاد الطلابي بجامعتك، أو خط الاستشارات النفسية المجاني")}{" "}
          <a href={`tel:${SUPPORT_LINE}`} dir="ltr">
            {SUPPORT_LINE}
          </a>
          {tr(". وبالحالات الطارئة اتصل")}{" "}
          <a href="tel:911" dir="ltr">
            911
          </a>
          .
        </p>
      </div>
    </section>
  );
}

/* ───────────── كاسر التأجيل ───────────── */

/** مهمة وحدة لك: متأخرة أو باقي عليها يومين وما بدأت — ويسي يقسمها لأول خطوة 15 دقيقة */
export function BreakerRow({ tasks, meId, todayIso }: { tasks: Task[]; meId: string; todayIso: string }) {
  const [hidden, setHidden] = useState<string | null>(null);
  const t = useMemo(() => {
    const soon = new Date(todayIso);
    soon.setDate(soon.getDate() + 2);
    const lim = soon.toISOString().slice(0, 10);
    return tasks
      .filter((x) => x.assigneeId === meId && (x.status === "todo" || x.status === "overdue") && x.dueDate && x.dueDate <= lim)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  }, [tasks, meId, todayIso]);
  if (!t || hidden === t.id) return null;
  return (
    <section className="brk" aria-label={tr("كاسر التأجيل")}>
      <p className="brk-n"><b>15</b>{tr("دقيقة بس")}</p>
      <div>
        <h3 dir="auto">{t.title}</h3>
        <p>{tr("ما بدأت بعد. نبدأها بأول خطوة بس؟")}</p>
        <div className="brk-a">
          <button type="button" className="hbtn" onClick={() => openAgent(tr("مهمتي «{0}» ما بدأتها وموعدها {1}. قسّمها لي خطوات صغيرة، وأعطني أول خطوة أقدر أخلصها بـ 15 دقيقة الحين. لا تنفّذ شي.", t.title, t.dueDate))}>{tr("أول خطوة")}</button>
          <button type="button" className="brk-x" onClick={() => setHidden(t.id)}>{tr("مو الحين")}</button>
        </div>
      </div>
    </section>
  );
}

/* ───────────── اقتراح التوزيع (للقائد) ───────────── */

export function TeamHint({ tasks, roster, isLeader }: { tasks: Task[]; roster: { id: string; name: string }[]; isLeader: boolean }) {
  const strengths = useTeamStrengths();
  const hint = useMemo(() => {
    if (!isLeader || roster.length < 2) return null;
    const first = (id: string) => roster.find((m) => m.id === id)?.name.split(" ")[0] ?? "";
    const open = tasks.filter((t) => t.status !== "done");
    const load = roster.map((m) => ({ id: m.id, n: open.filter((t) => t.assigneeId === m.id).length }));
    const avg = load.reduce((s, x) => s + x.n, 0) / load.length;
    const heavy = [...load].sort((a, b) => b.n - a.n)[0];
    if (heavy && heavy.n >= 4 && heavy.n >= avg * 2) return tr("{0} شايل {1} مهام مفتوحة — أكثر من ضعف الباقين. وزّعوا شوي؟", first(heavy.id), String(heavy.n));
    // مهمة نوعها قوة واحد ثاني
    for (const t of open) {
      const owner = strengths[t.assigneeId] ?? [];
      for (const [k, re] of Object.entries(STRENGTH_WORDS) as [Strength, RegExp][]) {
        if (!re.test(t.title) || owner.includes(k)) continue;
        const who = roster.find((m) => m.id !== t.assigneeId && (strengths[m.id] ?? []).includes(k));
        if (who) return tr("«{0}» تناسب {1} (قوته {2}).", t.title, first(who.id), STRENGTHS[k]);
      }
    }
    return null;
  }, [tasks, roster, strengths, isLeader]);
  if (!hint) return null;
  return (
    <Link to="/team" className="wy-teamhint">
      <WMark size={15} aria-hidden />
      <span>
        {tr("ويسي يقترح:")} {hint}
      </span>
    </Link>
  );
}

/** علامة صغيرة: «انحفظ» */
export const SavedMark = () => (
  <span className="wy-saved">
    <Check size={14} aria-hidden /> {tr("انحفظ")}
  </span>
);
