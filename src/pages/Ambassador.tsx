import { useEffect, useState } from "react";
import { Copy, Share2, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { publicOrigin } from "../lib/publicUrl";
import { AMB_LEVELS, ambassadorLevel } from "../lib/ambassadorLevel";
import { LuxHead } from "../components/lux/Lux";
import GuestPass, { CodeTiles } from "../components/opal/GuestPass";
import Stone from "../components/opal/Stone";
import { tr } from "../lib/i18n";

/* صفحة السفير (B08AmbassadorM): كود خاص مثل MSHARY-KAU، «شاركوا الكود»، كم فريق جبتوا وكم شهر مجاني ربحتوا،
   وترتيب الكليات هالشهر. المكافأة: الفريق الجديد لازم يفتح أول باب (مو بس يسجّل) — عشان ما فيه غش. */

const LEVEL = [tr("سفير"), tr("ذهبي"), tr("ألماسي")];

interface Stats {
  teams: number;
  activated: number;
  colleges: { college: string; teams: number }[];
}

export default function Ambassador() {
  const { mode } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "soon">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV && window.location.hash.includes("demo=")) {
      setCode("DEMO-KSU");
      setStats({ teams: 4, activated: 1, colleges: [] });
      return setState("ok");
    }
    if (mode !== "supabase" || !supabase) return setState("soon");
    void (async () => {
      const c = await supabase!.rpc("my_ambassador_code");
      if (c.error || typeof c.data !== "string") return setState("soon");
      setCode(c.data);
      const s = await supabase!.rpc("my_ambassador_stats");
      if (!s.error && s.data) setStats(s.data as Stats);
      setState("ok");
    })();
  }, [mode]);

  const lv = ambassadorLevel(stats?.activated ?? 0);
  const link = code ? `${publicOrigin()}/?ref=${code}` : "";
  const msg = tr("أبحث تخرجي على Wesync — كل الفريق والمشرفة بمكان واحد، وويسي يرتب الخطوات. سجّلوا بكودي {0} وناخذ شهر مجاني أنا وأنتم لما تبدأون: {1}", code ?? "", link);
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ text: msg });
    } catch {
      /* ألغوا */
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="v3 relative">
      <LuxHead kicker={tr("سفراء Wesync")} title={tr("كودكم")} sub={tr("كل فريق يبدأ فعليًا من كودكم = شهر مجاني لكم وله")} />
      {state === "soon" && <p className="lx-card !p-6 text-base text-ws-muted">{tr("برنامج السفراء ينفتح قريب.")}</p>}
      {state === "ok" && code && (
        <div className="amb">
          <section className="amb-pass" aria-labelledby="am-h">
            <GuestPass line={tr("شهر مجاني لكم وله")} />
            <h2 id="am-h">{tr("كود السفير")}</h2>
            <CodeTiles code={code} onCopy={() => navigator.clipboard.writeText(code)} />
            <button type="button" className="amb-go" onClick={share}><Share2 size={20} aria-hidden />{tr("شاركوا الدعوة")}</button>
            <button type="button" className="amb-go line" onClick={copyLink}><Copy size={18} aria-hidden />{copied ? tr("تم النسخ") : tr("انسخوا الرابط")}</button>
          </section>
          <div className="amb-side">
            <section className="amb-got" aria-label={tr("نتيجة كودكم")}>
              <p><b>{stats?.teams ?? 0}</b>{tr("فرق سجّلت من كودكم")}</p>
              <p><b>{stats?.activated ?? 0}</b>{tr("أشهر مجانية ربحتوها")}</p>
              <small>{tr("الشهر ينحسب لما الفريق الجديد يفتح أول باب، مو بس يسجّل.")}</small>
            </section>
            <ol className="amb-lad" aria-label={tr("مستويات السفير")}>
              {AMB_LEVELS.map((l, i) => {
                const have = Math.min(stats?.activated ?? 0, l.need);
                return (
                  <li key={l.id} className={i <= lv.at ? "got" : i === lv.at + 1 ? "next" : undefined}>
                    <Stone i={[4, 2, 0][i]} pct={(have / l.need) * 100} size={76} />
                    <div>
                      <small>{i <= lv.at ? tr("وصلتوه") : i === lv.at + 1 ? tr("الجاي") : tr("بعده")}</small>
                      <b>{LEVEL[i]}</b>
                      <i role="progressbar" aria-valuemin={0} aria-valuemax={l.need} aria-valuenow={have} aria-label={LEVEL[i]}><u style={{ width: `${(have / l.need) * 100}%` }} /></i>
                    </div>
                    <span dir="ltr">{have}/{l.need}</span>
                  </li>
                );
              })}
            </ol>
            <section className="lx-card lx-in" aria-labelledby="am-col-h">
              <div className="flex items-center gap-2">
                <Trophy size={17} className="text-ws-accent3" aria-hidden />
                <b id="am-col-h" className="text-lg">
                  {tr("ترتيب الكليات هالشهر")}
                </b>
              </div>
              {(stats?.colleges ?? []).length === 0 && <p className="m-0 mt-2 text-sm text-ws-muted">{tr("أول فريق يسجّل يحط كليته فوق.")}</p>}
              <ol className="m-0 mt-2 list-none p-0">
                {(stats?.colleges ?? []).map((c, i) => (
                  <li key={c.college} className="flex min-h-[44px] items-center gap-3 border-t border-white/10 first:border-0">
                    <span className="w-6 text-sm font-extrabold text-ws-accent3" dir="ltr">
                      {i + 1}
                    </span>
                    <span className="flex-1 text-sm font-bold" dir="auto">
                      {c.college}
                    </span>
                    <span className="text-sm text-ws-muted">{tr("{0} فرق", c.teams)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
