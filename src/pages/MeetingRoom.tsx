import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Mic, MonitorUp, Plus, Video, X } from "lucide-react";
import clsx from "clsx";
import { PageHeader, Panel, StatusChip, ghostBtn, primaryBtn, rowSurface } from "../components/ui/page";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import { RIYADH_ZONE_LABEL } from "../lib/calendarSync";
import { tr } from "../lib/i18n";

/* غرفة الاجتماعات المباشرة — كانت ناقصة: الموقع فيه محاضر ومواعيد
   وقرارات، لكن ما فيه غرفة بث. هذي الصفحة تكمّل الناقص، ومبنية على
   نفس عناصر ui/page عشان تلبس الثيم تلقائيًا. */

const agenda = [
  { id: 1, text: "مراجعة ملاحظات الفصل الأول", done: true },
  { id: 2, text: "الاتفاق على مصادر المحور الثاني", done: true },
  { id: 3, text: "خطة جمع البيانات المتبقية", done: false },
  { id: 4, text: "موعد تسليم الفصل الثالث", done: false },
];

const minutes = [
  { at: "١١:٠٤", text: tr("اتُّفق على استبدال ثلاثة مراجع أقدم من ٢٠٢٤.") },
  { at: "١١:١٢", text: tr("أحد الأعضاء يتكفّل بإعادة صياغة فقرة الفجوة البحثية.") },
  { at: "١١:٢٠", text: tr("تسليم الفصل الثالث قبل ١٤ ديسمبر.") },
];

function elapsed(sec: number) {
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export default function MeetingRoom() {
  const { roster } = useTeamRoster();
  const { project } = useResearchProject();
  const people = roster.slice(0, 8).map((m) => ({ name: m.name.split(/\s+/)[0] || m.name, initial: (m.initials || m.name).trim().slice(0, 1) }));
  const host = project?.supervisorName?.trim() || tr("المشرفة");
  const [sec, setSec] = useState(1451);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [items, setItems] = useState(agenda);

  useEffect(() => {
    const t = setInterval(() => setSec((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={tr("غرفة الاجتماعات")}
        title={tr("مراجعة الفصل الثاني")}
        subtitle={tr("مع {0} · {1} · ويسي يكتب المحضر معكم.", host, RIYADH_ZONE_LABEL())}
        action={
          <>
            <StatusChip tone="active">{elapsed(sec)}</StatusChip>
            <Link to="/meeting-minutes" className={ghostBtn}>
              المحاضر السابقة
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        {/* المسرح */}
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-brand-950/12 bg-gradient-to-bl from-brand-300/40 via-brand-500/20 to-transparent">
            <div className="absolute inset-0 grid place-items-center">
              <span className="grid h-20 w-20 place-items-center rounded-full border border-brand-950/15 text-2xl font-light text-brand-950/70">
                د
              </span>
            </div>
            <span className="absolute bottom-3 start-3 inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white backdrop-blur-md">
              <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#EFEDE6]" />
              {host} · {tr("تتحدّث")}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {(people.length ? people : [{ name: tr("الفريق"), initial: "و" }]).map((p) => (
              <div
                key={p.name}
                className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border border-brand-950/10 bg-paper/60"
              >
                <span className="text-lg font-light text-brand-950/55">{p.initial}</span>
                <span className="absolute bottom-2 start-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white">
                  {p.name}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-2 pt-2">
            <button
              onClick={() => setMic((v) => !v)}
              aria-label="الميكروفون"
              className={clsx(
                "grid h-11 w-11 place-items-center rounded-full border transition",
                mic ? "border-brand-950/22 text-brand-950 hover:bg-brand-950/[0.07]" : "border-transparent bg-[#EFEDE6] text-white",
              )}
            >
              <Mic size={17} />
            </button>
            <button
              onClick={() => setCam((v) => !v)}
              aria-label="الكاميرا"
              className={clsx(
                "grid h-11 w-11 place-items-center rounded-full border transition",
                cam ? "border-brand-950/22 text-brand-950 hover:bg-brand-950/[0.07]" : "border-transparent bg-[#EFEDE6] text-white",
              )}
            >
              <Video size={17} />
            </button>
            <button aria-label="مشاركة الشاشة" className="grid h-11 w-11 place-items-center rounded-full border border-brand-950/22 text-brand-950 transition hover:bg-brand-950/[0.07]">
              <MonitorUp size={17} />
            </button>
            <button aria-label="إنهاء" className="grid h-11 w-11 place-items-center rounded-full bg-[#EFEDE6] text-white transition hover:opacity-90">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* الجانب */}
        <div className="space-y-5">
          <Panel title="جدول الأعمال" hint={`${items.filter((i) => i.done).length} / ${items.length}`}>
            <div className="space-y-2">
              {items.map((it) => (
                <button
                  key={it.id}
                  onClick={() => setItems((all) => all.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
                  className={clsx(rowSurface, "flex w-full items-start gap-3 text-start text-sm")}
                >
                  <span
                    className={clsx(
                      "mt-0.5 grid h-4 w-4 flex-none place-items-center rounded border text-[9px]",
                      it.done ? "border-transparent bg-brand-950/55 text-paper" : "border-brand-950/25",
                    )}
                  >
                    {it.done ? "✓" : ""}
                  </span>
                  <span className={clsx("flex-1", it.done && "text-brand-950/45 line-through")}>{it.text}</span>
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="المحضر اللحظي" hint="ويسي">
            <div className="space-y-4">
              {minutes.map((m) => (
                <p key={m.at} className="text-[13px] leading-[1.9] text-brand-950/70">
                  <span className="text-[9.5px] uppercase tracking-[0.15em] text-brand-950/40">{m.at}</span>
                  <br />
                  {m.text}
                </p>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/tasks" className={primaryBtn}>
                <Plus size={15} />
                حوّله مهامًا
              </Link>
              <Link to="/calendar" className={ghostBtn}>
                <Calendar size={15} />
                الاجتماع القادم
              </Link>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
