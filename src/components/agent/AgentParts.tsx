import WMark from "../brand/WMark";
import { useEffect, useRef, useState } from "react";
import { WSpin } from "../brand/WLogo";
import { Link } from "react-router-dom";
import { CalendarDays, Check, ChevronLeft, Clock, Flag, HelpCircle, Mic, MessageSquareText, Pause, Play, Send, ShieldCheck, Undo2, UserRound, X } from "lucide-react";
import clsx from "clsx";
import AgentOrb from "../ui/AgentOrb";
import { VoiceRecorder, canTranscribeLive, transcribeServer, uploadVoice } from "../../lib/voice";
import { agoLabel, canUndo, receiptLines, type NeedCard, type NeedIcon, type PlanRow, type Receipt } from "../../lib/agentPlan";
import { tr } from "../../lib/i18n";

const NEED_ICON: Record<NeedIcon, typeof HelpCircle> = { question: HelpCircle, note: MessageSquareText, calendar: CalendarDays, clock: Clock, user: UserRound, flag: Flag, proof: ShieldCheck };

export interface Person {
  id: string;
  name: string;
  initials: string;
}

export function Initial({ p, size = 28 }: { p?: Person | null; size?: number }) {
  const ch = (p?.name.trim()[0] ?? "؟").toUpperCase();
  return (
    <span aria-hidden className="ag-ini" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {ch}
    </span>
  );
}

// ───────────── «يحتاجكم الحين» ─────────────

/** ديسكتوب: كروت تحت بعض. الجوال (ag-now-m): كروت زجاج تنسحب بالعرض على الخلفية البرتقالية */
export function NeedsList({ needs, onGo, busy }: { needs: NeedCard[]; onGo: (n: NeedCard) => void; busy: boolean }) {
  return (
    <>
      <div className="ag-sec">
        <span>{tr("يحتاجكم الحين · {0}", needs.length)}</span>
        <i aria-hidden />
      </div>
      <div className="ag-needs" role="list">
        {needs.map((n, k) => {
          const Icon = NEED_ICON[n.icon];
          return (
            <article key={n.id} role="listitem" className={clsx("ag-need ag-cas", `ag-s${k + 1}`)}>
              <div className="flex items-start gap-3">
                <span className="ag-ic" aria-hidden>
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1 leading-[1.5]">
                  <b className="block text-base text-ws-text">{n.title}</b>
                  <span className="ag-need-sub line-clamp-2 block text-sm text-ws-text-accent">{n.sub}</span>
                </div>
              </div>
              <div className="ag-need-foot">
                <span className="ag-pill gold">
                  <WMark size={12} aria-hidden /> {n.pill}
                </span>
                <span className="flex-1" />
                <button type="button" className={clsx("ag-btn", k === 0 ? "cream" : "glass")} disabled={busy} onClick={() => onGo(n)}>
                  {n.button}
                  <ChevronLeft size={15} className="ag-m-only" aria-hidden />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

// ───────────── الخطة (AgentPlanD / AgentPlanM) ─────────────

export function PlanCard({
  rows,
  why,
  people,
  onApprove,
  running,
  today,
}: {
  rows: PlanRow[];
  why: string;
  people: Person[];
  onApprove: (picked: { row: PlanRow; ownerId: string | null; due: string | null }[]) => void;
  running: boolean;
  today: string;
}) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(rows.map((r) => [r.key, r.allowed])));
  const [edit, setEdit] = useState(false);
  const [owners, setOwners] = useState<Record<string, string | null>>(() => Object.fromEntries(rows.map((r) => [r.key, r.ownerId])));
  const [dues, setDues] = useState<Record<string, string | null>>(() => Object.fromEntries(rows.map((r) => [r.key, r.due])));
  const picked = rows.filter((r) => r.allowed && on[r.key]);
  const allTasks = rows.every((r) => r.action.type === "add_task");
  const blocked = rows.filter((r) => !r.allowed);
  const person = (id: string | null) => people.find((p) => p.id === id) ?? null;

  return (
    <section className="ag-plan ag-rise" aria-label={tr("الخطة")}>
      <div className="flex items-center gap-2">
        <span className="text-sm font-extrabold text-ws-accent3">{allTasks ? tr("الخطة · {0} مهام", rows.length) : tr("الخطة · {0} خطوات", rows.length)}</span>
        <span className="flex-1" />
        <span className="ag-pill dim">{tr("ما انحفظ شي للحين")}</span>
      </div>
      <ul className="m-0 mt-1 list-none p-0">
        {rows.map((r) => {
          const p = person(owners[r.key]);
          const canPick = r.allowed && !running;
          return (
            <li key={r.key} className={clsx("ag-prow", !on[r.key] && "off")}>
              <button
                type="button"
                role="switch"
                aria-checked={!!on[r.key] && r.allowed}
                aria-label={tr("ضمّنوا «{0}»", r.title)}
                disabled={!canPick}
                className="ag-switch"
                onClick={() => setOn((s) => ({ ...s, [r.key]: !s[r.key] }))}
              >
                <i aria-hidden />
              </button>
              <div className="min-w-0 flex-1 leading-[1.45]">
                <b className="line-clamp-2 block text-base text-ws-text" dir="auto">
                  {r.title}
                </b>
                <span className="block text-xs text-ws-muted">{r.allowed ? r.sub : r.blockedWhy}</span>
                {edit && r.allowed && (r.action.type === "add_task" || r.action.type === "add_event") && (
                  <span className="mt-2 flex flex-wrap gap-2">
                    {r.action.type === "add_task" && (
                      <select className="ag-field" aria-label={tr("لمين؟")} value={owners[r.key] ?? ""} onChange={(e) => setOwners((s) => ({ ...s, [r.key]: e.target.value || null }))}>
                        {people.map((m) => (
                          <option key={m.id} value={m.id} className="text-black">
                            {m.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <input type="date" className="ag-field" aria-label={tr("متى؟")} min={today} value={dues[r.key] ?? ""} onChange={(e) => setDues((s) => ({ ...s, [r.key]: e.target.value || null }))} />
                  </span>
                )}
              </div>
              {r.action.type === "add_task" && <Initial p={p} />}
            </li>
          );
        })}
      </ul>
      {why && (
        <p className="ag-why">
          <b>{tr("ليش كذا؟")}</b> {why}
        </p>
      )}
      {blocked.length > 0 && blocked.length === rows.length && <p className="m-0 mt-2 text-sm text-[#5B9DFF]">{tr("ما تقدرون توافقون على هالخطة: {0}. اطلبوها من القائد.", blocked[0].blockedWhy)}</p>}
      <div className="mt-3 flex items-stretch gap-2">
        <button type="button" className="ag-btn glass" disabled={running || !rows.some((r) => r.allowed)} aria-pressed={edit} onClick={() => setEdit((e) => !e)}>
          {edit ? tr("خلاص") : tr("عدّلوا")}
        </button>
        <button
          type="button"
          className="ag-go flex-1"
          disabled={running || picked.length === 0}
          onClick={() => onApprove(picked.map((row) => ({ row, ownerId: owners[row.key] ?? null, due: dues[row.key] ?? null })))}
        >
          {running ? <WSpin size={16} /> : <Check size={16} aria-hidden />}
          {running ? tr("نسوّيها…") : picked.length < rows.length ? tr("وافقوا وسوّوا {0}", picked.length) : tr("وافقوا وسوّوها")}
        </button>
      </div>
    </section>
  );
}

// ───────────── الإيصال (AgentDoneD) ─────────────

export function ReceiptCard({ r, failed, onUndo, undoing }: { r: Receipt; failed: number; onUndo: () => void; undoing: boolean }) {
  const lines = receiptLines(r.items);
  const undone = !!r.undoneAt;
  const [, tick] = useState(0);
  // «قبل ثواني» يتحدّث كل دقيقة (مو حركة — تحديث نص)
  useEffect(() => {
    const t = window.setInterval(() => tick((x) => x + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <section className={clsx("ag-done ag-rise", undone && "undone")} aria-label={tr("اللي انسوى")}>
      <div className="flex items-center gap-3">
        <span className="ag-seal" aria-hidden>
          {undone ? <Undo2 size={18} /> : <Check size={20} strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1 leading-[1.35]">
          <b className="block text-lg text-ws-text">{undone ? tr("تراجعنا عنها") : tr("سوّيتها")}</b>
          <span className="text-xs text-ws-muted">{tr("{0} · بموافقة {1}", agoLabel(r.createdAt), r.approvedByName)}</span>
        </div>
        {canUndo(r) && (
          <button type="button" className="ag-btn glass" disabled={undoing} onClick={onUndo} title={tr("تقدرون تتراجعون خلال 24 ساعة")}>
            {undoing ? <WSpin size={15} /> : null}
            {tr("تراجع")}
            <Undo2 size={15} aria-hidden />
          </button>
        )}
      </div>
      <ul className="m-0 mt-2 list-none p-0">
        {lines.map((l, k) => (
          <li key={k} className={clsx("ag-drow ag-cas", `ag-s${k + 1}`)}>
            <span className="ag-tick" aria-hidden>
              <Check size={12} strokeWidth={3} />
            </span>
            <span className={clsx("min-w-0 flex-1 truncate text-sm font-bold text-ws-text", undone && "line-through opacity-60")} dir="auto">
              {l.label}
            </span>
            {!undone && (
              <Link to={l.to} className="ag-link">
                {l.place}
                <ChevronLeft size={14} aria-hidden />
              </Link>
            )}
          </li>
        ))}
        {failed > 0 && <li className="ag-drow text-sm text-[#5B9DFF]">{tr("{0} ما انسوت. جرّبوها مرة ثانية من الخطة.", failed)}</li>}
      </ul>
    </section>
  );
}

export function NextList({ items, onPick }: { items: string[]; onPick: (s: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="ag-rise">
      <div className="mb-2 text-xs font-extrabold text-ws-accent3">{tr("اللي بعده؟")}</div>
      <div className="flex flex-col gap-2">
        {items.map((s) => (
          <button key={s} type="button" className="ag-next" onClick={() => onPick(s)}>
            <WMark size={14} className="text-ws-accent3" aria-hidden />
            <span className="min-w-0 flex-1 text-start">{s}</span>
            <ChevronLeft size={15} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

// ───────────── نسمعك (AgentListenM) ─────────────

export function ListenView({ onClose, onSend, teamId }: { onClose: () => void; onSend: (text: string) => void; teamId: string | null }) {
  const rec = useRef<VoiceRecorder | null>(null);
  const [finalText, setFinal] = useState("");
  const [interim, setInterim] = useState("");
  const [level, setLevel] = useState(0);
  const [paused, setPaused] = useState(false);
  /** المتصفح ما يكتب (أو وقف): نسجّل عادي، ونفرّغ الصوت بالسيرفر لما ترسلون */
  const [serverOnly, setServerOnly] = useState(!canTranscribeLive());
  const [working, setWorking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const lastLv = useRef(0);
  useEffect(() => {
    const r = new VoiceRecorder({
      // مستوى الصوت ~20 مرة بالثانية (أنعم وأخف من كل فريم)
      onLevel: (l) => {
        const now = performance.now();
        if (now - lastLv.current < 50 && l > 0) return;
        lastLv.current = now;
        setLevel((p) => p * 0.55 + l * 0.45);
      },
      onText: (f, i) => {
        setFinal(f);
        setInterim(i);
      },
      onSttError: (code) => {
        if (code === "not-allowed" || code === "service-not-allowed") setErr(tr("المتصفح ما سمح بالكتابة بالصوت. اسمحوا للمايك من إعدادات الموقع وجرّبوا مرة ثانية."));
        else setServerOnly(true);
      },
    });
    rec.current = r;
    r.start().catch((e: Error) => setErr(e.message === "blocked" ? tr("المايك مقفول لهالموقع. اسمحوا له من إعدادات المتصفح وجرّبوا مرة ثانية.") : tr("ما لقينا مايك بهالجهاز.")));
    return () => r.cancel();
  }, []);

  const toggle = () => {
    if (!rec.current || err) return;
    if (paused) rec.current.resume();
    else rec.current.pause();
    setPaused((p) => !p);
  };
  const send = async () => {
    const r = rec.current;
    if (!r || working) return;
    setWorking(true);
    const out = await r.stop();
    let text = (out.text || `${finalText} ${interim}`).trim();
    // ما انكتب شي بالمتصفح: نرفع الصوت ونفرّغه بالسيرفر
    if (!text && out.blob.size && teamId) {
      const path = await uploadVoice(teamId, out.blob);
      text = (path ? await transcribeServer(path) : null)?.trim() ?? "";
    }
    setWorking(false);
    if (text) onSend(text);
    else setErr(tr("ما قدرنا نفهم الكلام هالمرة. جرّبوا مرة ثانية أو اكتبوا طلبكم."));
  };

  // الكيبورد: Enter = أرسلوا · مسافة = وقّفوا/كمّلوا · (Esc يقفل من اللوحة)
  const keys = useRef({ send, toggle });
  useEffect(() => {
    keys.current = { send, toggle };
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void keys.current.send();
      } else if (e.key === " ") {
        e.preventDefault();
        keys.current.toggle();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const words = finalText ? finalText.split(/\s+/) : [];
  const hasText = !!(finalText || interim);
  const lv = paused || err || working ? 0 : Math.min(1, level);

  return (
    <div className="ag-listen" role="region" aria-label={tr("نسمعك")}>
      <button type="button" className="ag-close-pill" onClick={onClose}>
        <X size={15} aria-hidden /> {tr("سكّروا")}
      </button>
      {/* تلال ترتفع مع صوتكم الحقيقي، وتنام لما تسكتون */}
      <svg className="ag-hills" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden>
        {[["#C9DCFB", "M0 96C120 20 280 60 400 30V260H0z", 46], ["#8FBAFF", "M0 60C110 70 250 130 400 104V260H0z", 34], ["#4C8DF6", "M0 150C90 128 210 176 400 168V260H0z", 24], ["#1F55B5", "M0 176C130 190 250 120 400 122V260H0z", 14]].map(([c, d, k]) => (
          <path key={c} fill={c as string} d={d as string} style={{ transform: `translateY(${(-lv * (k as number)).toFixed(1)}px)` }} />
        ))}
      </svg>
      <AgentOrb size={72} state={working ? "thinking" : "idle"} />
      <span className={clsx("ag-pill listen", !paused && !err && !working && "live")}>
        {!paused && !err && !working && <i aria-hidden className="ag-live-dot" />}
        {err ? tr("المايك مو شغّال") : working ? tr("نجهّز طلبكم…") : paused ? tr("وقّفنا · اضغطوا المايك وكمّلوا") : tr("نسمعك…")}
      </span>
      <p className="ag-transcript" aria-live="polite" dir="auto">
        {err ? (
          <span className="text-lg font-medium">{err}</span>
        ) : !hasText ? (
          <span>{serverOnly ? tr("تكلّموا، وإذا خلصتوا اضغطوا إرسال ونكتب كلامكم.") : tr("تكلّموا… مثل «وزّع مهام الأسبوع على الفريق»")}</span>
        ) : (
          <>
            {words.slice(-40).map((w, i) => (
              <b key={`${words.length > 40 ? words.length - 40 + i : i}-${w}`} className="ag-word">
                {w}{" "}
              </b>
            ))}
            {interim && <span className="ag-interim">{interim}</span>}
          </>
        )}
      </p>
      <span className="flex-1" />
      <div className="ag-listen-ctl">
        <button type="button" className="ag-round" onClick={toggle} disabled={!!err || working} aria-label={paused ? tr("كمّلوا") : tr("وقّفوا")}>
          {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
        </button>
        <button
          type="button"
          className="ag-mic-big"
          onClick={toggle}
          disabled={!!err || working}
          aria-label={paused ? tr("كمّلوا الكلام") : tr("وقّفوا المايك")}
          aria-pressed={!paused}
          style={{ boxShadow: `0 0 0 ${Math.round(6 + lv * 16)}px rgba(255,255,255,.28)` }}
        >
          <Mic size={26} aria-hidden />
        </button>
        <button type="button" className={clsx("ag-round", hasText && !err && "ready")} onClick={() => (err ? onClose() : void send())} disabled={working} aria-label={err ? tr("رجوع") : tr("أرسلوا (Enter)")}>
          {working ? <WSpin size={18} /> : <Send size={18} className="ltr:rotate-0 rtl:-scale-x-100" aria-hidden />}
        </button>
      </div>
      <p className="m-0 -mt-2 text-xs text-white max-md:hidden">{tr("Enter = أرسلوا · مسافة = وقّفوا")}</p>
    </div>
  );
}
