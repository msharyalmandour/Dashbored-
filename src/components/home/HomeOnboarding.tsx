import PixelWesy from "../brand/PixelWesy";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { supervisorLink } from "../../lib/meetings";
import { publicOrigin } from "../../lib/publicUrl";
import { useTour } from "../../context/TourContext";
import { useAcademy } from "../../hooks/useAcademy";
import { useStartLesson } from "../AcademyCoach";
import { explainSeen } from "../../pages/Explain";
import { wesyNeeds } from "../../data/wesyNeeds";
import { getDriveStatus, peekDriveStatus, startDriveConnect } from "../../lib/driveTeam";
import { isSupabaseConfigured, supabase } from "../../lib/supabaseClient";
import { openAgent } from "../../lib/agentBus";
import { AppleLogo, GoogleCalendarLogo } from "../ui/BrandLogos";
import { tr } from "../../lib/i18n";
import ReadyShow from "./ReadyShow";
import WelcomeShow, { welcomeSeen } from "./WelcomeShow";

const DONE = (uid: string) => `wesync.onboard.v2.${uid}`;
const IMP = (uid: string, id: string) => `wesync.imp.${uid}.${id}`;

function introDoneFor(uid: string): boolean {
  try {
    return !uid || localStorage.getItem(DONE(uid)) === "1";
  } catch {
    return true;
  }
}
/** لسه بيشوفون شاشة الترحيب؟ (الرئيسية تنتظرها قبل ما تنقلهم لصفحة البداية) */
export const welcomePending = (uid: string) => !introDoneFor(uid) && !welcomeSeen(uid);

type Step = {
  id: string;
  title: string;
  body: string;
  go: string;
  run: () => void | Promise<void>;
};

export default function HomeOnboarding({ firstName, onWelcomed }: { firstName: string; onWelcomed?: () => void }) {
  const { currentUser, team } = useAuth();
  const uid = currentUser?.id ?? "";
  const supervisorUrl = team?.shareToken ? supervisorLink(publicOrigin(), team.shareToken) : null;
  const { finished, activeIndex, startTour } = useTour();
  const { loaded, refresh, next } = useAcademy();
  const startLesson = useStartLesson();
  const [i, setI] = useState(0);
  const [closed, setClosed] = useState(false);
  const [greeted, setGreeted] = useState(() => welcomeSeen(uid));
  const greet = !introDoneFor(uid) && !greeted;
  const [driveOn, setDriveOn] = useState(() => peekDriveStatus(uid)?.connected === true);
  const [cal, setCal] = useState<{ google: string; apple: string } | null>(null);

  useEffect(() => {
    if (!loaded) refresh();
  }, [loaded, refresh]);

  useEffect(() => {
    if (!isSupabaseConfigured || !uid) return;
    getDriveStatus().then((s) => {
      if (!s.unreachable) setDriveOn(s.connected);
    });
    supabase!.rpc("get_or_create_calendar_token").then(({ data }) => {
      const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      if (!data || !base) return;
      const https = `${base}/functions/v1/calendar-feed?t=${data}&scope=team`;
      const webcal = https.replace(/^https:/, "webcal:");
      setCal({ apple: webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` });
    });
  }, [uid]);

  const tourSeen = (() => {
    try {
      return localStorage.getItem(`wesync.tourOffer.${uid}`) === "1" || explainSeen(uid);
    } catch {
      return true;
    }
  })();

  const introDone = introDoneFor(uid);
  const impDone = (id: string) => {
    try {
      return localStorage.getItem(IMP(uid, id)) === "1";
    } catch {
      return false;
    }
  };
  const markImp = (id: string) => {
    try {
      localStorage.setItem(IMP(uid, id), "1");
    } catch {
      /* */
    }
  };

  const steps = useMemo(() => {
    const name = firstName.trim();
    const hey = (t: string) => (name ? `${name}، ${t}` : t);
    const list: Step[] = [];
    if (supervisorUrl && !impDone("sup")) {
      list.push({
        id: "sup",
        title: hey(tr("رابط المشرفة")),
        body: tr("ترسلونه لها. تدخل بدون حساب، وتشوف الموعد والمحضر."),
        go: tr("انسخوا الرابط"),
        run: async () => {
          try {
            await navigator.clipboard.writeText(supervisorUrl);
          } catch {
            /* */
          }
          markImp("sup");
        },
      });
    }
    if (!introDone && !tourSeen && !finished && activeIndex === null) {
      list.push({
        id: "tour",
        title: name ? tr("هلا {0}، أنا ويسي", name) : tr("هلا، أنا ويسي"),
        body: tr("أوريكم المكان بدقيقة."),
        go: tr("ورّوني"),
        run: () => {
          try { localStorage.setItem(`wesync.tourOffer.${uid}`, "1"); } catch { /* */ }
          startTour();
        },
      });
    }
    if (next && !introDone) {
      list.push({
        id: "need",
        title: hey(tr("ويسي يحتاجكم")),
        body: wesyNeeds[next.id]?.ask || tr("خطوة وحدة، ويخلّص طلبه."),
        go: tr("ساعدوه"),
        run: () => startLesson(next.id),
      });
    }
    if (isSupabaseConfigured && !driveOn && !impDone("drive")) {
      list.push({
        id: "drive",
        title: hey(tr("اربطوا درايف الفريق")),
        body: tr("مجلد واحد، وينشارك مع المشرف/ة."),
        go: tr("اربطوا درايف"),
        run: async () => {
          markImp("drive");
          const r = await startDriveConnect();
          if (r.data?.url) window.location.href = r.data.url;
        },
      });
    }
    if (cal && !impDone("cal")) {
      list.push({
        id: "cal",
        title: hey(tr("ضيفوا المواعيد")),
        body: tr("قوقل أو آبل."),
        go: tr("تم"),
        run: () => markImp("cal"),
      });
    }
    if (!introDone) {
      list.push({
        id: "help",
        title: hey(tr("ويسي يساعدكم")),
        body: tr("اسألوه أي شي عن بحثكم."),
        go: tr("اسألوا ويسي"),
        run: () => openAgent(),
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourSeen, finished, activeIndex, firstName, next, driveOn, cal, uid, introDone, supervisorUrl]);

  const close = () => {
    try { localStorage.setItem(DONE(uid), "1"); } catch { /* */ }
    setClosed(true);
  };

  useEffect(() => {
    if (closed || greet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [closed, greet, uid]);

  if (greet && !closed) {
    const welcomed = () => {
      setGreeted(true);
      onWelcomed?.();
    };
    return <WelcomeShow uid={uid} onStart={welcomed} onSkip={() => (close(), welcomed())} />;
  }
  if (closed || steps.length === 0) return null;
  const step = steps[Math.min(i, steps.length - 1)];

  // آخر خطوة: شاشة «هلا! كل شي جاهز» بدل كرت عادي
  if (step.id === "help") return <ReadyShow name={firstName.trim()} onDone={close} onAsk={() => (close(), openAgent())} />;

  const advance = async () => {
    await step.run();
    if (i >= steps.length - 1) close();
    else setI((n) => n + 1);
  };

  return createPortal(
    <div className="ob" role="dialog" aria-modal="true" aria-label={step.title}>
      <div className="ob-card">
        <div className="ob-copy" key={step.id}>
          <h2>{step.title}</h2>
          <p>{step.body}</p>
          {step.id === "sup" && supervisorUrl && <p className="ob-link" dir="ltr">{supervisorUrl}</p>}
          {step.id === "cal" && cal && (
            <div className="ob-cals">
              <a href={cal.google} target="_blank" rel="noreferrer">
                <GoogleCalendarLogo size={20} />
                {tr("قوقل")}
              </a>
              <a href={cal.apple}>
                <AppleLogo size={20} />
                {tr("آبل")}
              </a>
            </div>
          )}
          <button type="button" className="ob-next" onClick={advance}>
            {step.go}
          </button>
          <button type="button" className="ob-skip" onClick={close}>
            {tr("تخطّوا")}
          </button>
        </div>
        <div className="ob-visual" aria-hidden>
          <span className="ob-heat" />
          <PixelWesy act="wave" rounds={3} />
        </div>
        <i className="ob-line" style={{ width: `${((Math.min(i, steps.length - 1) + 1) / steps.length) * 100}%` }} />
      </div>
    </div>,
    document.body,
  );
}
