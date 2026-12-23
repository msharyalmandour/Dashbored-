import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, X } from "lucide-react";
import clsx from "clsx";
import { GmailLogo, GoogleDriveLogo } from "../ui/BrandLogos";
import { useAuth } from "../../context/AuthContext";
import { useSupervisorMessages } from "../../hooks/useSupervisorMessages";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useEmailReminders } from "../../hooks/useEmailReminders";
import { driveErrorMessage, getDriveStatus, peekDriveStatus, startDriveConnect, type DriveStatus } from "../../lib/driveTeam";
import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { num } from "../v3/WriteHeader";
import { tr } from "../../lib/i18n";

/* إشعارات الرئيسية: تنزل وحدة ورا الثانية بوسط الشاشة، كل وحدة 5 ثواني (رسالة الدكتورة 11).
   1) رسالة المشرفة الجديدة  2) ربط Google Drive (لو مو مربوط)  3) تذكيرات الإيميل (لو مطفية)
   - مرة وحدة بكل جلسة. اللي يقفله المستخدم ما يرجع إلا بتحديث جديد (رسالة جديدة).
   - الماوس فوق الإشعار يوقف العدّاد، والضغط عليه يثبّته لين يقفله.
   - إشعار التفعيل يختفي نهائيًا بعد ما يتفعّل (لأن شرطه ما يعود يتحقق). */

const LIFE_MS = 5000;
/** رسالة الدكتورة كلام ينقرأ، فتبقى أطول */
const READ_MS = 11_000;
const lifeOf = (k?: Kind) => (k === "supervisor" ? READ_MS : LIFE_MS);
const SESSION_KEY = "wesync.homeToasts.shown";
const dismissedKey = (uid: string) => `wesync.homeToasts.dismissed.${uid}`;

type Kind = "supervisor" | "drive" | "email";
interface ToastItem {
  key: string;
  kind: Kind;
}

function readDismissed(uid: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(dismissedKey(uid)) ?? "[]");
  } catch {
    return [];
  }
}
function addDismissed(uid: string, key: string) {
  try {
    const list = readDismissed(uid);
    if (!list.includes(key)) localStorage.setItem(dismissedKey(uid), JSON.stringify([...list, key].slice(-40)));
  } catch {
    // بدون تخزين: يرجع بالجلسة الجاية
  }
}

/** أول حرف من الاسم بدون «د.» */
const initial = (name: string) => name.replace(/^\s*(د\.|Dr\.?)\s*/i, "").trim().replace(/^ال(?=\S{2})/, "").charAt(0) || "؟";

const Dots = () => (
  <span className="v3-typing" aria-hidden>
    <i />
    <i />
    <i />
  </span>
);

export default function HomeToasts() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const uid = currentUser?.id ?? "guest";
  const demo = !isSupabaseConfigured;
  const { messages, unread } = useSupervisorMessages();
  const { project } = useResearchProject();
  const email = useEmailReminders(currentUser?.id, isSupabaseConfigured);
  const [drive, setDrive] = useState<DriveStatus | null>(() => peekDriveStatus(currentUser?.id));
  const [driveChecked, setDriveChecked] = useState(demo);

  useEffect(() => {
    if (demo) return;
    let alive = true;
    getDriveStatus().then((s) => {
      if (!alive) return;
      if (!s.unreachable) setDrive(s);
      setDriveChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [demo]);

  const latest = useMemo(() => [...messages].reverse().find((m) => m.sender === "supervisor") ?? null, [messages]);

  // ── نبني الطابور مرة وحدة بعد ما توصل البيانات (أو بعد 3 ثواني كحد أقصى) ──
  const [queue, setQueue] = useState<ToastItem[] | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 3000);
    return () => clearTimeout(t);
  }, []);
  const dataReady = ready || (driveChecked && !email.loading);

  useEffect(() => {
    if (queue !== null || !dataReady || !currentUser) return;
    let shown = false;
    try {
      shown = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      // ما يهم
    }
    if (shown) {
      setQueue([]);
      return;
    }
    const dismissed = readDismissed(uid);
    const items: ToastItem[] = [];
    if (latest && (unread > 0 || demo) && !dismissed.includes(`sup:${latest.id}`)) items.push({ key: `sup:${latest.id}`, kind: "supervisor" });
    const driveNeeded = demo || (drive?.configured && !drive.connected && !drive.unreachable && drive.isLeader);
    if (driveNeeded && !dismissed.includes("drive")) items.push({ key: "drive", kind: "drive" });
    const emailOff = demo || (!email.loading && email.value === false);
    if (emailOff && !dismissed.includes("email")) items.push({ key: "email", kind: "email" });
    setQueue(items);
    if (items.length) {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ما يهم
      }
    }
  }, [queue, dataReady, currentUser, uid, latest, unread, demo, drive, email.loading, email.value]);

  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const remaining = useRef<number | null>(null);
  const startedAt = useRef(0);

  const current = queue?.[index];
  const total = queue?.length ?? 0;

  const next = useCallback(() => {
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false);
      setPinned(false);
      setPaused(false);
      remaining.current = null;
      setIndex((i) => i + 1);
    }, 400);
  }, []);

  // عمر الإشعار: 5 ثواني، يوقف مع الماوس أو بعد الضغط
  useEffect(() => {
    if (!current || leaving || paused || pinned) return;
    startedAt.current = Date.now();
    const left = remaining.current ?? lifeOf(current.kind);
    const t = setTimeout(next, left);
    return () => {
      clearTimeout(t);
      remaining.current = Math.max(0, left - (Date.now() - startedAt.current));
    };
  }, [current, leaving, paused, pinned, next]);

  const dismiss = () => {
    if (current) addDismissed(uid, current.key);
    next();
  };

  // ── درايف: جاري الربط ← انربط ✓ ──
  const [driveState, setDriveState] = useState<"idle" | "connecting" | "done" | "error">("idle");
  const [driveMsg, setDriveMsg] = useState<string | null>(null);
  const popup = useRef<Window | null>(null);
  const connectDrive = async () => {
    setPinned(true);
    setDriveState("connecting");
    setDriveMsg(null);
    if (demo) {
      setTimeout(() => setDriveState("done"), 1800);
      return;
    }
    popup.current = window.open("", "_blank");
    const r = await startDriveConnect();
    if (r.data?.url) {
      if (popup.current && !popup.current.closed) popup.current.location.href = r.data.url;
      else window.location.href = r.data.url;
      return;
    }
    popup.current?.close();
    setDriveState("error");
    setDriveMsg(driveErrorMessage(r.error));
  };
  // نتابع حالة الربط كل 3 ثواني لين ينربط أو تنقفل نافذة قوقل
  useEffect(() => {
    if (driveState !== "connecting" || demo) return;
    const started = Date.now();
    const t = setInterval(async () => {
      const s = await getDriveStatus({ fresh: true });
      if (s.connected) {
        setDrive(s);
        setDriveState("done");
        return;
      }
      const closed = !popup.current || popup.current.closed;
      if (Date.now() - started > 5 * 60_000 || (closed && Date.now() - started > 10_000)) {
        setDriveState("error");
        setDriveMsg(tr("انقفلت نافذة قوقل قبل ما يكتمل الربط. جرّبوا مرة ثانية."));
      }
    }, 3000);
    return () => clearInterval(t);
  }, [driveState, demo]);
  useEffect(() => {
    if (driveState !== "done") return;
    const t = setTimeout(next, 2500);
    return () => clearTimeout(t);
  }, [driveState, next]);

  // ── الإيميل: المفتاح ينزلق ويتوهج ← شغّالة ✓ ──
  const [emailState, setEmailState] = useState<"off" | "saving" | "on" | "error">("off");
  const turnOnEmail = async () => {
    if (emailState === "saving" || emailState === "on") return;
    setPinned(true);
    setEmailState("saving");
    const ok = demo ? true : await email.update(true);
    // نخلي المفتاح ينزلق أول قبل ما تطلع «شغّالة»
    setTimeout(() => setEmailState(ok ? "on" : "error"), 450);
  };
  useEffect(() => {
    if (emailState !== "on") return;
    const t = setTimeout(next, 2200);
    return () => clearTimeout(t);
  }, [emailState, next]);

  if (!current) return null;

  const supFullName = latest?.senderName?.trim() || project?.supervisorName?.trim() || "";
  const supName = supFullName || tr("المشرف/ة");

  let body: ReactNode = null;
  if (current.kind === "supervisor" && latest) {
    body = (
      <>
        <span className="tst-i" aria-hidden>{supFullName ? initial(supFullName) : <GraduationCap size={24} />}</span>
        <b className="tst-t">{tr("رسالة من {0}", supName)}</b>
        <p className="tst-m" dir="auto">{latest.body}</p>
        <button
          type="button"
          className="tst-go"
          onClick={() => {
            addDismissed(uid, current.key);
            navigate("/feedback");
          }}
        >
          {tr("ردّوا")}
        </button>
      </>
    );
  } else if (current.kind === "drive") {
    body = (
      <>
        <span className="tst-i logo" aria-hidden>
          <GoogleDriveLogo size={26} />
        </span>
        <b className="tst-t">{driveState === "done" ? tr("انربط Google Drive") : tr("نربط Google Drive")}</b>
        <p className="tst-m">{driveMsg ?? tr("مجلد واحد للفريق، وينشارك مع المشرف/ة")}</p>
        <div className="tst-a" aria-live="polite">
          {driveState === "idle" || driveState === "error" ? (
            <button type="button" className="tst-go" onClick={connectDrive}>
              {driveState === "error" ? tr("جرّبوا مرة ثانية") : tr("اربطوه")}
            </button>
          ) : driveState === "connecting" ? (
            <>
              <span className="text-sm text-[var(--ws-c-warn)]">{tr("جاري الربط")}</span>
              <Dots />
              <span className="ws-spin" aria-hidden />
            </>
          ) : (
            <>
              <span className="text-sm font-bold text-[var(--ws-c-done)]">{tr("انربط")}</span>
              <span className="ws-ok" aria-hidden>
                ✓
              </span>
            </>
          )}
        </div>
      </>
    );
  } else if (current.kind === "email") {
    const on = emailState === "saving" || emailState === "on";
    body = (
      <>
        <span className="tst-i logo" aria-hidden>
          <GmailLogo size={26} />
        </span>
        <b className="tst-t">{tr("تذكيرات الإيميل")}</b>
        <p className="tst-m">
            {emailState === "error" ? tr("ما انحفظ. جرّبوا مرة ثانية.") : tr("المتأخر + تقرير الفريق كل أسبوع")}
          </p>
        <div className="tst-a" aria-live="polite">
          {emailState === "on" ? (
            <>
              <span className="text-sm font-bold text-[var(--ws-c-done)]">{tr("شغّالة")}</span>
              <span className="ws-ok" aria-hidden>
                ✓
              </span>
            </>
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={tr("شغّلوا تذكيرات الإيميل")}
              onClick={turnOnEmail}
              className="grid min-h-[44px] min-w-[56px] place-items-center"
            >
              <span className={clsx("ws-toggle", on && "on")}>
                <b />
              </span>
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="tst-w print:hidden" role="region" aria-label={tr("إشعارات")}>
      <div
        key={current.key}
        className={clsx("tst", current.kind === "supervisor" && "say", leaving && "out")}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={() => setPinned(true)}
        onFocus={() => setPaused(true)}
        role="status"
      >
        <button type="button" onClick={dismiss} aria-label={tr("إغلاق")} className="tst-x"><X size={20} /></button>
        {body}
        {total > 1 && (
          <span className="tst-n" role="img" aria-label={tr("{0} من {1}", num(index + 1), num(total))}>
            {queue!.map((q, i) => (
              <i key={q.key} className={i < index ? "done" : ""}>
                {i === index && <u style={{ animationDuration: `${lifeOf(current.kind)}ms`, animationPlayState: paused || pinned || leaving ? "paused" : "running" }} />}
              </i>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
