import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, CalendarDays, Check, ClipboardList, Compass, Copy, FolderOpen, MessageCircle, MessagesSquare, Share, Smartphone, UserPlus, Users, Video, X } from "lucide-react";
import WLogo, { WSpin } from "../brand/WLogo";
import { AppleLogo, GoogleCalendarLogo } from "../ui/BrandLogos";
import { useAuth } from "../../context/AuthContext";
import { useTour } from "../../context/TourContext";
import { openAgent } from "../../lib/agentBus";
import { startDriveConnect } from "../../lib/driveTeam";
import { publicBase } from "../../lib/publicUrl";
import { tr } from "../../lib/i18n";
import { OPEN_SETUP, markSetupSeen, setupSeen, useSetup, type SetupId, type SetupStep } from "./useSetup";
import "../../styles/setup-guide.css";

/* «خلّوا ويسينك جاهز» — نافذة تجهيز بأسلوب Setup guide (مرجع Mobbin: Front / Navan):
   يمين قائمة الخطوات وشريط التقدّم، يسار الخطوة المفتوحة بصورة ويسي وشرح وزر واحد.
   تنفتح أول دخول مرة وحدة، وبعدها من زر «جاهزيتكم %» بالشريط العلوي. */

interface Meta {
  title: string;
  sub: string;
  body: string;
  icon: ReactNode;
  art: string;
}

const META: Record<SetupId, Meta> = {
  cal: { title: tr("مواعيدكم بجوالكم"), sub: tr("قوقل أو آبل"), body: tr("كل موعد ومهمة وتسليم يطلع بتقويم جوالكم لحاله، ويتحدّث لحاله. ما تحتاجون تفتحون الموقع عشان تعرفون وش عليكم بكرة."), icon: <CalendarDays size={30} />, art: "/lux/wz-gantt.webp" },
  push: { title: tr("التنبيهات"), sub: tr("ولا تعليق يفوتكم"), body: tr("يوصلكم إشعار لما الدكتورة تعلّق، أو أحد يسند لكم مهمة، أو يقرب موعد تسليم."), icon: <Bell size={30} />, art: "/lux/wz-point.webp" },
  app: { title: tr("ويسينك على شاشتكم"), sub: tr("مثل أي تطبيق"), body: tr("يفتح بملء الشاشة من أيقونة بين تطبيقاتكم، بدون ما تنزّلون شي من المتجر."), icon: <Smartphone size={30} />, art: "/lux/wz-wave.webp" },
  team: { title: tr("ادعوا فريقكم"), sub: tr("رابط واحد"), body: tr("ترسلون الرابط بقروب الواتساب، وكل من يفتحه يدخل فريقكم على طول."), icon: <UserPlus size={30} />, art: "/lux/wz-coffee.webp" },
  sup: { title: tr("ادعوا الدكتورة"), sub: tr("بدون حساب"), body: tr("تدخل من رابط بدون حساب: تشوف تقدّمكم، تعتمد المحاضر، وتحجز معكم مواعيد. ما تقدر تعدّل على شغلكم."), icon: <Users size={30} />, art: "/lux/wz-clip.webp" },
  drive: { title: tr("اربطوا الدرايف"), sub: tr("مجلد واحد للكل"), body: tr("مجلد Wesync واحد بدرايف الفريق، ينشارك مع الأعضاء والدكتورة، والمحاضر والملفات تنحفظ فيه لحالها."), icon: <FolderOpen size={30} />, art: "/lux/wz-point.webp" },
  wesy: { title: tr("اسألوا ويسي"), sub: tr("بكل صفحة"), body: tr("زر ويسي موجود بكل صفحة: اسألوه عن بحثكم، يلخّص دراسة، يرتّب دراساتكم ثيمات، أو يعطيكم مسودة تراجعونها."), icon: <MessagesSquare size={30} />, art: "/lux/wz-wave.webp" },
  requests: { title: tr("طلبات الدكتورة"), sub: tr("ولا طلب يضيع"), body: tr("أي طلب منها له مكان وموعد ومكان تسليم. الصقوا رسالتها من الواتساب، وويسي يطلّع الطلبات بمواعيدها."), icon: <ClipboardList size={30} />, art: "/lux/wz-clip.webp" },
  meetings: { title: tr("الاجتماعات"), sub: tr("الغرفة والمحضر"), body: tr("غرفة الفيديو، والمحضر اللي تصير بنوده مهام، والحجز مع الدكتورة — كلها بمكان واحد."), icon: <Video size={30} />, art: "/lux/wz-point.webp" },
  tour: { title: tr("جولة بدقيقة"), sub: tr("وين كل شي"), body: tr("ويسي يمشي معكم على الموقع ويوريكم وين كل شي، بدقيقة وحدة."), icon: <Compass size={30} />, art: "/lux/wz-wave.webp" },
};

const GROUP_LABEL = { ready: tr("جهّزوا"), know: tr("اعرفوا") };
/** الصفحات اللي ما تنفتح فيها النافذة لحالها */
const QUIET = ["/meet", "/meeting-minutes/live", "/meeting-minutes/new", "/chat", "/checkout"];

export default function SetupGuide() {
  const { currentUser, team } = useAuth();
  const s = useSetup();
  const { startTour } = useTour();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<SetupId | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const uid = s.uid;

  // زر «جاهزيتكم» بالشريط العلوي
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN_SETUP, on);
    return () => window.removeEventListener(OPEN_SETUP, on);
  }, []);

  // أول دخول: تنفتح مرة وحدة (لو ما فيه نافذة ثانية مفتوحة)
  useEffect(() => {
    if (!uid || setupSeen(uid) || QUIET.some((p) => pathname.startsWith(p))) return;
    const t = setTimeout(() => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      setOpen(true);
    }, 1500);
    return () => clearTimeout(t);
  }, [uid, pathname]);

  const close = () => {
    markSetupSeen(uid);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    card.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !currentUser) return null;

  const steps = s.steps;
  const cur: SetupStep = steps.find((x) => x.id === active) ?? steps.find((x) => !x.done) ?? steps[0];
  const idx = steps.indexOf(cur);
  const groupSteps = steps.filter((x) => x.group === cur.group);
  const meta = META[cur.id];
  const first = currentUser.name.trim().split(/\s+/)[0] ?? "";
  const allDone = s.doneCount === steps.length;

  const goNext = () => {
    setNote(null);
    const after = steps.slice(idx + 1).find((x) => !x.done) ?? steps.find((x) => !x.done && x.id !== cur.id);
    if (after) setActive(after.id);
  };
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setNote(text);
    }
  };
  const leave = (id: SetupId, run: () => void) => {
    s.mark(id);
    close();
    run();
  };

  const teamLink = team ? `${publicBase()}#/login?team=${team.id}` : "";
  const supLink = team?.shareToken ? `${publicBase()}#/supervisor/${team.shareToken}` : "";
  const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

  /** محتوى كل خطوة: زر رئيسي واحد (أبيض) وأحيانًا زر ثانوي */
  const body = (): ReactNode => {
    switch (cur.id) {
      case "cal":
        return s.cal ? (
          <div className="sg-acts">
            <a className="sg-btn white" href={s.cal.google} target="_blank" rel="noreferrer" onClick={() => s.mark("cal")}>
              <GoogleCalendarLogo size={18} />
              {tr("تقويم قوقل")}
            </a>
            <a className="sg-btn" href={s.cal.apple} onClick={() => s.mark("cal")}>
              <AppleLogo size={18} />
              {tr("تقويم آبل")}
            </a>
          </div>
        ) : (
          <div className="sg-acts">
            <p className="sg-note">{tr("يشتغل مع حساب الفريق الحقيقي — نجهّز لكم الرابط لحظات.")}</p>
            <button type="button" className="sg-btn" onClick={() => s.mark("cal")}>
              {tr("تم")}
            </button>
          </div>
        );
      case "push": {
        const st = s.push.state;
        if (st === "on") return <p className="sg-ok">{tr("التنبيهات شغالة ✓")}</p>;
        if (st === "ios-install")
          return (
            <div className="sg-acts">
              <p className="sg-note">{tr("على الآيفون: ثبّتوا ويسينك على الشاشة أول، وبعدها تشتغل التنبيهات.")}</p>
              <button type="button" className="sg-btn white" onClick={() => setActive("app")}>
                {tr("ثبّتوه على الشاشة")}
              </button>
            </div>
          );
        if (st === "denied" || st === "unsupported")
          return (
            <div className="sg-acts">
              <p className="sg-note">{st === "denied" ? tr("التنبيهات مقفلة من المتصفح. افتحوها من إعدادات الموقع (القفل جنب الرابط) وارجعوا هنا.") : tr("المتصفح هذا ما يدعم التنبيهات — جرّبوا من الجوال أو كروم.")}</p>
              <button type="button" className="sg-btn" onClick={() => (s.mark("push"), goNext())}>
                {tr("تمام، الجاي")}
              </button>
            </div>
          );
        return (
          <div className="sg-acts">
            <button
              type="button"
              className="sg-btn white"
              disabled={st === "busy" || busy}
              onClick={async () => {
                setBusy(true);
                const err = await s.push.enable();
                setBusy(false);
                if (err) setNote(tr("ما اشتغلت التنبيهات — جرّبوا مرة ثانية أو من الجوال."));
              }}
            >
              {st === "busy" || busy ? <WSpin size={16} /> : <Bell size={17} aria-hidden />}
              {tr("شغّلوا التنبيهات")}
            </button>
          </div>
        );
      }
      case "app": {
        const m = s.app.mode;
        if (m === "installed") return <p className="sg-ok">{tr("ويسينك مثبّت ✓")}</p>;
        if (m === "prompt")
          return (
            <div className="sg-acts">
              <button type="button" className="sg-btn white" onClick={async () => (await s.app.install()) && s.mark("app")}>
                <Smartphone size={17} aria-hidden />
                {tr("ثبّتوه الحين")}
              </button>
            </div>
          );
        return (
          <>
            {m === "ios-other-browser" ? (
              <p className="sg-note">{tr("على الآيفون التثبيت من سفاري بس: افتحوا الرابط بسفاري، وبعدها زر المشاركة ← «إضافة إلى الشاشة الرئيسية».")}</p>
            ) : (
              <ol className="sg-how">
                {m === "ios" ? (
                  <>
                    <li>
                      <Share size={16} aria-hidden /> {tr("اضغطوا زر المشاركة تحت بسفاري")}
                    </li>
                    <li>{tr("اختاروا «إضافة إلى الشاشة الرئيسية»")}</li>
                    <li>{tr("اضغطوا «إضافة» — وتلقون أيقونة Wesync بين تطبيقاتكم")}</li>
                  </>
                ) : (
                  <>
                    <li>{tr("افتحوا قائمة المتصفح (⋮ فوق)")}</li>
                    <li>{tr("اختاروا «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»")}</li>
                  </>
                )}
              </ol>
            )}
            <div className="sg-acts">
              <button type="button" className="sg-btn white" onClick={() => (s.mark("app"), goNext())}>
                {tr("ثبّتناه ✓")}
              </button>
            </div>
          </>
        );
      }
      case "team":
        return (
          <div className="sg-acts">
            <a className="sg-btn white" href={wa(tr("انضموا لفريق بحثنا على Wesync عشان نشتغل على البحث مع بعض: {0}", teamLink))} target="_blank" rel="noreferrer" onClick={() => s.mark("team")}>
              <MessageCircle size={17} aria-hidden />
              {tr("أرسلوه بالواتساب")}
            </a>
            <button type="button" className="sg-btn" onClick={() => (s.mark("team"), void copy("team", teamLink))}>
              {copied === "team" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              {copied === "team" ? tr("انتسخ") : tr("انسخوا الرابط")}
            </button>
          </div>
        );
      case "sup":
        return (
          <div className="sg-acts">
            <a className="sg-btn white" href={wa(tr("السلام عليكم، هذا رابط متابعة بحثنا على Wesync (بدون حساب): {0}", supLink))} target="_blank" rel="noreferrer" onClick={() => s.mark("sup")}>
              <MessageCircle size={17} aria-hidden />
              {tr("أرسلوه للدكتورة")}
            </a>
            <button type="button" className="sg-btn" onClick={() => (s.mark("sup"), void copy("sup", supLink))}>
              {copied === "sup" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              {copied === "sup" ? tr("انتسخ") : tr("انسخوا الرابط")}
            </button>
          </div>
        );
      case "drive":
        return cur.done ? (
          <p className="sg-ok">{tr("الدرايف مربوط ✓")}</p>
        ) : (
          <div className="sg-acts">
            <button
              type="button"
              className="sg-btn white"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const r = await startDriveConnect();
                setBusy(false);
                if (r.data?.url) window.location.href = r.data.url;
                else setNote(tr("ما قدرنا نفتح ربط الدرايف الحين — جرّبوا من صفحة الدرايف."));
              }}
            >
              {busy ? <WSpin size={16} /> : <FolderOpen size={17} aria-hidden />}
              {tr("اربطوا درايف قوقل")}
            </button>
          </div>
        );
      case "wesy":
        return (
          <div className="sg-acts">
            <button type="button" className="sg-btn white" onClick={() => leave("wesy", () => openAgent())}>
              <MessagesSquare size={17} aria-hidden />
              {tr("جرّبوا ويسي")}
            </button>
          </div>
        );
      case "requests":
        return (
          <div className="sg-acts">
            <button type="button" className="sg-btn white" onClick={() => leave("requests", () => nav("/requests"))}>
              {tr("افتحوا الطلبات")}
            </button>
          </div>
        );
      case "meetings":
        return (
          <div className="sg-acts">
            <button type="button" className="sg-btn white" onClick={() => leave("meetings", () => nav("/meeting-minutes"))}>
              {tr("افتحوا الاجتماعات")}
            </button>
          </div>
        );
      case "tour":
        return (
          <div className="sg-acts">
            <button type="button" className="sg-btn white" onClick={() => leave("tour", () => startTour())}>
              <Compass size={17} aria-hidden />
              {tr("ابدأوا الجولة")}
            </button>
          </div>
        );
    }
  };

  let lastGroup = "";
  return createPortal(
    <div className="sg" role="dialog" aria-modal="true" aria-labelledby="sg-title" onClick={close}>
      <div className="sg-card" ref={card} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="sg-x" aria-label={tr("إغلاق")} onClick={close}>
          <X size={18} aria-hidden />
        </button>

        <aside className="sg-side">
          <div className="sg-brand">
            <WLogo size={30} />
            <span>Wesync</span>
          </div>
          <h2 id="sg-title">{first ? tr("هلا {0}، خلّوا ويسينك جاهز", first) : tr("خلّوا ويسينك جاهز")}</h2>
          <div className="sg-prog">
            <span>
              {tr("{0} من {1} جاهزة", String(s.doneCount), String(steps.length))}
            </span>
            <b>{s.pct}%</b>
          </div>
          <div className="sg-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.pct} aria-label={tr("جاهزيتكم")}>
            <i style={{ width: `${s.pct}%` }} />
          </div>
          <ol className="sg-list">
            {steps.map((x) => {
              const head = x.group !== lastGroup ? GROUP_LABEL[x.group] : null;
              lastGroup = x.group;
              return (
                <li key={x.id}>
                  {head && <div className="sg-grp">{head}</div>}
                  <button type="button" className={`sg-li${x.done ? " done" : ""}`} aria-current={x.id === cur.id ? "step" : undefined} onClick={() => (setNote(null), setActive(x.id))}>
                    <span className="sg-dot">{x.done ? <Check size={13} aria-hidden /> : null}</span>
                    <span className="t">
                      <b>{META[x.id].title}</b>
                      <small>{META[x.id].sub}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <section className="sg-main" key={cur.id}>
          <div className="sg-art" aria-hidden>
            <span className="sg-ic">{meta.icon}</span>
            <img src={meta.art} alt="" />
          </div>
          <span className="sg-kick">
            {GROUP_LABEL[cur.group]} · {tr("{0} من {1}", String(groupSteps.indexOf(cur) + 1), String(groupSteps.length))}
          </span>
          <h3>{meta.title}</h3>
          <p className="sg-body">{meta.body}</p>
          {body()}
          {note && (
            <p className="sg-note" dir="auto">
              {note}
            </p>
          )}
          <div className="sg-foot">
            {allDone ? (
              <button type="button" className="sg-btn white" onClick={close}>
                {tr("جاهزين، يلا نبدأ")}
              </button>
            ) : (
              <>
                <button type="button" className="sg-link" onClick={close}>
                  {tr("أكمّل بعدين")}
                </button>
                <button type="button" className="sg-link" onClick={goNext}>
                  {tr("الخطوة الجاية ←")}
                </button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}

/** زر «جاهزيتكم %» بالشريط العلوي — يختفي لما يكتمل */
export function SetupChip() {
  const s = useSetup();
  if (!s.uid || s.pct >= 100) return null;
  const r = 13;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" className="sg-chip" onClick={() => window.dispatchEvent(new Event(OPEN_SETUP))} aria-label={tr("جاهزيتكم {0}%", String(s.pct))} title={tr("خلّوا ويسينك جاهز")}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="3" />
        <circle cx="16" cy="16" r={r} fill="none" stroke="#6585FF" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(s.pct / 100) * c} ${c}`} transform="rotate(-90 16 16)" />
      </svg>
      <span>{tr("جاهزيتكم {0}%", String(s.pct))}</span>
    </button>
  );
}
