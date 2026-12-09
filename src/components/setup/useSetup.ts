import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { usePush } from "../../hooks/usePush";
import { useInstallApp } from "../../hooks/useInstallApp";
import { getDriveStatus, peekDriveStatus } from "../../lib/driveTeam";
import { getMyEmailStatus } from "../../lib/supervisorEmail";
import { isSupabaseConfigured, supabase } from "../../lib/supabaseClient";

/* «خلّوا ويسينك جاهز» (2026-12-09، قرار المالك: العشرة كلها إلا واتساب ويسي).
   كل خطوة تنحسب من البيانات الحقيقية لو نقدر (الفريق، الدرايف، التنبيهات، التطبيق)، وإلا من ضغطة الشخص (محفوظة بجهازه). */

export type SetupId = "cal" | "push" | "app" | "team" | "sup" | "drive" | "wesy" | "requests" | "meetings" | "tour";
export type SetupGroup = "ready" | "know";

const FLAG = (uid: string, id: string) => `wesync.setup.${uid}.${id}`;
const SEEN = (uid: string) => `wesync.setup.seen.${uid}`;
const EVT = "wesync:setup-changed";
export const OPEN_SETUP = "wesync:open-setup";

const read = (k: string) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
const write = (k: string) => {
  try {
    localStorage.setItem(k, "1");
  } catch {
    // بدون تخزين: تبقى للجلسة بس
  }
};

export const setupSeen = (uid: string) => !uid || read(SEEN(uid));
export const markSetupSeen = (uid: string) => uid && write(SEEN(uid));

export interface SetupStep {
  id: SetupId;
  group: SetupGroup;
  done: boolean;
}

export function useSetup() {
  const { currentUser, team, isLeader } = useAuth();
  const uid = currentUser?.id ?? "";
  const { roster } = useTeamRoster();
  const push = usePush(uid || undefined);
  const app = useInstallApp();
  const [tick, setTick] = useState(0);
  const [driveOn, setDriveOn] = useState<boolean | null>(() => (uid ? (peekDriveStatus(uid)?.connected ?? null) : null));
  const [driveAvailable, setDriveAvailable] = useState(isSupabaseConfigured);
  const [supInvited, setSupInvited] = useState(false);
  const [cal, setCal] = useState<{ google: string; apple: string } | null>(null);

  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(EVT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVT, on);
      window.removeEventListener("storage", on);
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !uid) return;
    let alive = true;
    void getDriveStatus().then((s) => {
      if (!alive || s.unreachable) return;
      setDriveOn(s.connected);
      setDriveAvailable(s.configured || s.connected);
    });
    void getMyEmailStatus().then((s) => alive && setSupInvited(!!s && (s.state === "active" || s.state === "pending") && !s.isTeamMember));
    void supabase!.rpc("get_or_create_calendar_token").then(({ data }) => {
      const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      if (!alive || !data || !base) return;
      const webcal = `${base}/functions/v1/calendar-feed?t=${data}&scope=team`.replace(/^https:/, "webcal:");
      setCal({ apple: webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` });
    });
    return () => {
      alive = false;
    };
  }, [uid]);

  const mark = useCallback(
    (id: SetupId) => {
      if (!uid) return;
      write(FLAG(uid, id));
      window.dispatchEvent(new Event(EVT));
    },
    [uid],
  );

  const steps = useMemo<SetupStep[]>(() => {
    const f = (id: SetupId) => !!uid && read(FLAG(uid, id));
    const list: SetupStep[] = [
      { id: "cal", group: "ready", done: f("cal") },
      { id: "push", group: "ready", done: push.state === "on" || f("push") },
      { id: "app", group: "ready", done: app.mode === "installed" || f("app") },
    ];
    if (isLeader) {
      list.push({ id: "team", group: "ready", done: roster.length > 1 || f("team") });
      if (team?.shareToken) list.push({ id: "sup", group: "ready", done: supInvited || f("sup") });
      if (driveAvailable) list.push({ id: "drive", group: "ready", done: driveOn === true });
    }
    list.push(
      { id: "wesy", group: "know", done: f("wesy") },
      { id: "requests", group: "know", done: f("requests") },
      { id: "meetings", group: "know", done: f("meetings") },
      { id: "tour", group: "know", done: f("tour") },
    );
    return list;
    // tick: يعيد الحساب لما تتغيّر العلامات
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, isLeader, roster.length, team?.shareToken, supInvited, driveAvailable, driveOn, push.state, app.mode, tick]);

  // القياس: كل خطوة خلصت تنسجل بقاعدة البيانات مرة وحدة (setup_events). لو الدالة مو موجودة بعد، نجرب الزيارة الجاية.
  const doneKey = steps
    .filter((s) => s.done)
    .map((s) => s.id)
    .join(",");
  useEffect(() => {
    if (!isSupabaseConfigured || !uid || !doneKey) return;
    for (const id of doneKey.split(",") as SetupId[]) {
      const k = `wesync.setup.logged.${uid}.${id}`;
      if (read(k)) continue;
      void supabase!.rpc("mark_setup_step", { p_step: id }).then(({ error }) => {
        if (!error) write(k);
      });
    }
  }, [uid, doneKey]);

  const doneCount = steps.filter((s) => s.done).length;
  const pct = steps.length ? Math.round((doneCount / steps.length) * 100) : 100;
  return { uid, steps, doneCount, pct, mark, push, app, cal, isLeader };
}
