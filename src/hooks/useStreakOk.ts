import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

/** خصم الاستمرار (لو الدالة لسا ما انضافت بالقاعدة، ببساطة ما يطلع) */
export function useStreakOk(): boolean {
  const { team } = useAuth();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!supabase || !team) return;
    void supabase.rpc("my_streak_ok").then(({ data, error }) => setOk(!error && data === true));
  }, [team]);
  return ok;
}
