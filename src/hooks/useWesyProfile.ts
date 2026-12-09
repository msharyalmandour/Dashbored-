import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { buildHint, setStyleHint, weekStartOf, type Strength, type WesyProfile } from "../lib/wesyStyle";

/* «ويسي يفهمك»: بطاقة الأسلوب + «كيف حالك» الأسبوعي.
   القاعدة (wesy_profile / wesy_mood — PENDING_2026-12-09_wesy_knows_you.sql) لو موجودة، وإلا بجهاز الشخص.
   خاص بالشخص بس (RLS). نقاط القوة بس تطلع للفريق من team_strengths(). */

export interface MoodRow {
  weekStart: string;
  mood: 1 | 2 | 3;
  note: string;
}

const LP = (uid: string) => `wesy.profile.${uid}`;
const LM = (uid: string) => `wesy.moods.${uid}`;
const EVT = "wesy:profile-changed";

const readJson = <T>(k: string, fb: T): T => {
  try {
    const r = localStorage.getItem(k);
    return r ? (JSON.parse(r) as T) : fb;
  } catch {
    return fb;
  }
};
const writeJson = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // بدون تخزين
  }
};

interface ProfileDb {
  work_time: WesyProfile["workTime"];
  reminder_style: WesyProfile["reminderStyle"];
  stressors: string[];
  strengths: string[];
  remind_hour: number | null;
  observe: boolean;
}

export function useWesyProfile() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id ?? "";
  const [profile, setProfile] = useState<WesyProfile | null>(null);
  const [moods, setMoods] = useState<MoodRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** القاعدة جاهزة؟ (false = الملف ما تشغّل بعد → نحفظ بالجهاز) */
  const [db, setDb] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void (async () => {
      if (isSupabaseConfigured) {
        const [p, m] = await Promise.all([
          supabase!.from("wesy_profile").select("work_time, reminder_style, stressors, strengths, remind_hour, observe").eq("profile_id", uid).maybeSingle(),
          supabase!.from("wesy_mood").select("week_start, mood, note").eq("profile_id", uid).order("week_start", { ascending: false }).limit(12),
        ]);
        if (!alive) return;
        if (!p.error && !m.error) {
          setDb(true);
          const r = p.data as ProfileDb | null;
          setProfile(
            r
              ? { workTime: r.work_time, reminderStyle: r.reminder_style, stressors: r.stressors as WesyProfile["stressors"], strengths: r.strengths as WesyProfile["strengths"], remindHour: r.remind_hour, observe: r.observe }
              : readJson<WesyProfile | null>(LP(uid), null),
          );
          setMoods(((m.data ?? []) as { week_start: string; mood: 1 | 2 | 3; note: string }[]).map((x) => ({ weekStart: x.week_start, mood: x.mood, note: x.note })));
          setLoaded(true);
          return;
        }
      }
      if (!alive) return;
      setDb(false);
      setProfile(readJson<WesyProfile | null>(LP(uid), null));
      setMoods(readJson<MoodRow[]>(LM(uid), []));
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [uid, tick]);

  const thisWeek = weekStartOf();
  const moodNow = moods.find((m) => m.weekStart === thisWeek) ?? null;

  // سطر السياق اللي يروح مع أسئلة ويسي
  useEffect(() => {
    setStyleHint(profile && profile.observe !== false ? buildHint(profile, moodNow?.mood ?? null) : "");
  }, [profile, moodNow?.mood]);

  const saveProfile = useCallback(
    async (p: WesyProfile) => {
      if (!uid) return { error: "no user" };
      setProfile(p);
      writeJson(LP(uid), p);
      if (db) {
        const { error } = await supabase!.from("wesy_profile").upsert({
          profile_id: uid,
          work_time: p.workTime,
          reminder_style: p.reminderStyle,
          stressors: p.stressors,
          strengths: p.strengths,
          remind_hour: p.remindHour,
          observe: p.observe,
          updated_at: new Date().toISOString(),
        });
        if (error) return { error: error.message };
      }
      window.dispatchEvent(new Event(EVT));
      return { error: null };
    },
    [uid, db],
  );

  const setMood = useCallback(
    async (mood: 1 | 2 | 3, note = "") => {
      if (!uid) return;
      const row: MoodRow = { weekStart: thisWeek, mood, note: note.slice(0, 500) };
      const next = [row, ...moods.filter((m) => m.weekStart !== thisWeek)].slice(0, 12);
      setMoods(next);
      writeJson(LM(uid), next);
      if (db) await supabase!.from("wesy_mood").upsert({ profile_id: uid, week_start: thisWeek, mood, note: row.note });
      window.dispatchEvent(new Event(EVT));
    },
    [uid, db, moods, thisWeek],
  );

  /** «امسحوا كل شي»: البطاقة والمزاج — من القاعدة ومن الجهاز */
  const forgetAll = useCallback(async () => {
    if (!uid) return;
    try {
      localStorage.removeItem(LP(uid));
      localStorage.removeItem(LM(uid));
    } catch {
      // بدون تخزين
    }
    if (db) await Promise.all([supabase!.from("wesy_profile").delete().eq("profile_id", uid), supabase!.from("wesy_mood").delete().eq("profile_id", uid)]);
    setProfile(null);
    setMoods([]);
    window.dispatchEvent(new Event(EVT));
  }, [uid, db]);

  /** آخر أسبوعين «😩» ورا بعض؟ */
  const stressedTwice = moods.length >= 2 && moods[0].mood === 1 && moods[1].mood === 1;

  return { uid, profile, moods, moodNow, loaded, db, saveProfile, setMood, forgetAll, stressedTwice };
}

/** نقاط قوة أعضاء الفريق (للتوزيع) — من team_strengths() لو موجودة */
export function useTeamStrengths() {
  const { team } = useAuth();
  const [map, setMap] = useState<Record<string, Strength[]>>({});
  useEffect(() => {
    if (!isSupabaseConfigured || !team?.id) return;
    void supabase!.rpc("team_strengths").then(({ data, error }) => {
      if (error || !Array.isArray(data)) return;
      setMap(Object.fromEntries((data as { profile_id: string; strengths: Strength[] }[]).map((r) => [r.profile_id, r.strengths])));
    });
  }, [team?.id]);
  return map;
}
