import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { START_KEY, isStartFinished, resumeStep, type StartStep } from "../lib/startFlow";

function readLocal(uid: string): StartStep | null {
  try {
    const v = localStorage.getItem(START_KEY(uid));
    return v ? (v as StartStep) : null;
  } catch {
    return null;
  }
}

function writeLocal(uid: string, step: StartStep) {
  try {
    localStorage.setItem(START_KEY(uid), step);
  } catch {
    // الجهاز ما حفظ: تكفي الذاكرة
  }
}

/** استقبال ويسي مرة لكل مستخدم. ينحفظ بملفه، وعلى الجهاز لو العمود لسا ما انضاف. */
export function useOnboarding(uid: string | null) {
  const [step, setStep] = useState<StartStep | "loading">("loading");

  useEffect(() => {
    if (!uid) {
      setStep("done");
      return;
    }
    const local = readLocal(uid);
    if (isStartFinished(local)) {
      setStep(local!);
      return;
    }
    if (!isSupabaseConfigured) {
      setStep(resumeStep(local));
      return;
    }
    let alive = true;
    void supabase!
      .from("profiles")
      .select("onboarding_step")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          // قبل الترقية ما نوقف التطبيق على كل المستخدمين
          if (/onboarding_step/.test(error.message)) setStep(local ? resumeStep(local) : "done");
          else setStep(resumeStep(local));
          return;
        }
        const db = (data as { onboarding_step?: StartStep | null } | null)?.onboarding_step ?? null;
        const next = resumeStep(db ?? local);
        if (db) writeLocal(uid, next);
        setStep(next);
      });
    return () => {
      alive = false;
    };
  }, [uid]);

  const save = useCallback(
    async (next: StartStep) => {
      setStep(next);
      if (!uid) return;
      writeLocal(uid, next);
      if (!isSupabaseConfigured) return;
      await supabase!.from("profiles").update({ onboarding_step: next }).eq("id", uid);
    },
    [uid],
  );

  return { step, save, finished: step !== "loading" && isStartFinished(step) };
}
