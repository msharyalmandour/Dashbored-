import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GmailLogo, GoogleDriveLogo } from "../ui/BrandLogos";
import { useAuth } from "../../context/AuthContext";
import { useSupervisorMessages } from "../../hooks/useSupervisorMessages";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useEmailReminders } from "../../hooks/useEmailReminders";
import { driveErrorMessage, getDriveStatus, peekDriveStatus, startDriveConnect, type DriveStatus } from "../../lib/driveTeam";
import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { popsShown, usePopTurn } from "../../hooks/usePopTurn";
import PopCard from "../ui/PopCard";
import { tr } from "../../lib/i18n";

/* تنبيهات الرئيسية بشكل الكرت المنبثق، واحد بس بكل فتحة للموقع والباقي بالفتحة الجاية:
   1) رسالة الدكتورة الجديدة  2) ربط Google Drive (لو مو مربوط)  3) تذكيرات الإيميل (لو مطفية)
   - × يقفله وما يرجع إلا بشي جديد. «ذكّروني بعدين» يرجع بعد ٣ أيام.
   - يمشي بالدور مع باقي الكروت (usePopTurn)، ولو طلع قبله كرت ثاني، الدرايف والإيميل ينتظرون الفتحة الجاية. */

const SESSION_KEY = "wesync.homeToasts.shown";
const dismissedKey = (uid: string) => `wesync.homeToasts.dismissed.${uid}`;

type Kind = "supervisor" | "drive" | "email";
interface ToastItem {
  key: string;
  kind: Kind;
}
const LATER_MS = 3 * 864e5;
const laterKey = (uid: string, key: string) => `wesync.homeToasts.later.${uid}.${key}`;
const snoozed = (uid: string, key: string) => {
  try {
    return Date.now() < Number(localStorage.getItem(laterKey(uid, key)) ?? 0);
  } catch {
    return false;
  }
};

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
  const shownHere = useRef(false);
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
    if (driveNeeded && !dismissed.includes("drive") && !snoozed(uid, "drive")) items.push({ key: "drive", kind: "drive" });
    const emailOff = demo || (!email.loading && email.value === false);
    if (emailOff && !dismissed.includes("email") && !snoozed(uid, "email")) items.push({ key: "email", kind: "email" });
    setQueue(items.slice(0, 1));
    if (items.length) {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ما يهم
      }
    }
  }, [queue, dataReady, currentUser, uid, latest, unread, demo, drive, email.loading, email.value]);

  const item = queue?.[0];
  const mine = usePopTurn(!!item, 1800);
  // كرت ثاني طلع قبلنا: ما نكوّم الكروت، والدرايف والإيميل بالفتحة الجاية
  const current = mine && (item?.kind === "supervisor" || popsShown() < 2 || shownHere.current) ? item : undefined;
  useEffect(() => {
    if (current) shownHere.current = true;
    else if (mine) setQueue([]);
  }, [current, mine]);
  const next = useCallback(() => setQueue([]), []);
  const dismiss = () => {
    if (current) addDismissed(uid, current.key);
    next();
  };
  const later = () => {
    if (!current) return;
    try {
      localStorage.setItem(laterKey(uid, current.key), String(Date.now() + LATER_MS));
    } catch {
      // بدون تخزين: يرجع بالفتحة الجاية
    }
    next();
  };

  // ── درايف: جاري الربط ← انربط ✓ ──
  const [driveState, setDriveState] = useState<"idle" | "connecting" | "done" | "error">("idle");
  const [driveMsg, setDriveMsg] = useState<string | null>(null);
  const popup = useRef<Window | null>(null);
  const connectDrive = async () => {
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
    const t = setTimeout(next, 4000);
    return () => clearTimeout(t);
  }, [driveState, next]);

  // ── الإيميل: المفتاح ينزلق ويتوهج ← شغّالة ✓ ──
  const [emailState, setEmailState] = useState<"off" | "saving" | "on" | "error">("off");
  const turnOnEmail = async () => {
    if (emailState === "saving" || emailState === "on") return;
    setEmailState("saving");
    const ok = demo ? true : await email.update(true);
    // نخلي المفتاح ينزلق أول قبل ما تطلع «شغّالة»
    setTimeout(() => setEmailState(ok ? "on" : "error"), 450);
  };
  useEffect(() => {
    if (emailState !== "on") return;
    const t = setTimeout(next, 4000);
    return () => clearTimeout(t);
  }, [emailState, next]);

  if (!current) return null;
  const supName = latest?.senderName?.trim() || project?.supervisorName?.trim() || tr("المشرف/ة");

  if (current.kind === "supervisor" && latest)
    return (
      <PopCard
        onClose={dismiss}
        title={tr("رسالة من {0}", supName)}
        photo="/pic/m1.webp"
        focus="50% 22%"
        act="write"
        actions={
          <>
            <button
              type="button"
              className="pc-go"
              onClick={() => {
                addDismissed(uid, current.key);
                navigate("/feedback");
              }}
            >
              {tr("ردّوا")}
            </button>
            <button type="button" className="pc-no" onClick={dismiss}>{tr("قرأتها")}</button>
          </>
        }
      >
        <blockquote className="pc-say" dir="auto">{latest.body}</blockquote>
      </PopCard>
    );

  if (current.kind === "drive") {
    const busy = driveState === "connecting";
    const done = driveState === "done";
    return (
      <PopCard
        onClose={dismiss}
        title={done ? tr("انربط Google Drive") : busy ? tr("نربط Google Drive") : tr("ملفاتكم بمكان واحد")}
        text={done ? tr("كل ملف جديد ينحفظ بمجلد الفريق.") : driveMsg ?? (busy ? tr("كمّلوا بنافذة قوقل، وإحنا ننتظركم هنا.") : tr("اربطوا Google Drive: مجلد واحد للفريق، وينشارك مع المشرف/ة."))}
        photo="/pic/o2.webp"
        focus="50% 40%"
        badge={<GoogleDriveLogo size={34} />}
        act={done ? "cheer" : "carry"}
        actions={
          busy ? (
            <span className="pc-seg wide" role="status" aria-label={tr("جاري الربط")}><i data-k="done" /><i data-k="on" /><i /></span>
          ) : done ? (
            <button type="button" className="pc-go" onClick={next}>{tr("تمام")}</button>
          ) : (
            <>
              <button type="button" className="pc-go" onClick={connectDrive}>{driveState === "error" ? tr("جرّبوا مرة ثانية") : tr("اربطوه")}</button>
              <button type="button" className="pc-no" onClick={later}>{tr("ذكّروني بعدين")}</button>
            </>
          )
        }
      />
    );
  }

  const on = emailState === "on";
  return (
    <PopCard
      onClose={dismiss}
      title={on ? tr("التذكيرات شغّالة") : tr("نذكّركم بالإيميل؟")}
      text={emailState === "error" ? tr("ما انحفظ. جرّبوا مرة ثانية.") : on ? tr("يوصلكم المتأخر، وتقرير الفريق كل أسبوع.") : tr("المتأخر أول بأول، وتقرير الفريق كل أسبوع.")}
      photo="/pic/w2.webp"
      focus="50% 40%"
      badge={<GmailLogo size={32} />}
      act={on ? "cheer" : "carry"}
      actions={
        on ? (
          <button type="button" className="pc-go" onClick={next}>{tr("تمام")}</button>
        ) : (
          <>
            <button type="button" className="pc-go" disabled={emailState === "saving"} onClick={turnOnEmail}>{tr("شغّلوا التذكيرات")}</button>
            <button type="button" className="pc-no" onClick={later}>{tr("ذكّروني بعدين")}</button>
          </>
        )
      }
    />
  );
}
