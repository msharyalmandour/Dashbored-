import { useEffect, useState } from "react";
import Card from "../ui/Card";
import { isSupabaseConfigured, supabase } from "../../lib/supabaseClient";
import { tr, trx } from "../../lib/i18n";

interface Row {
  team_id: string | null;
  team_name: string | null;
  cost_usd: number;
  requests: number;
}

/** تكلفة الذكاء هالشهر (من ai_usage) + تنبيه لو رصيد Anthropic خلص آخر 24 ساعة */
export default function AiCostCard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [recentAlert, setRecentAlert] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void (async () => {
      const [cost, alert] = await Promise.all([supabase!.rpc("admin_ai_cost_month"), supabase!.rpc("admin_ai_alert")]);
      if (!cost.error) setRows((cost.data ?? []) as Row[]);
      if (!alert.error && typeof alert.data === "string") setRecentAlert(Date.now() - Date.parse(alert.data) < 86_400_000);
    })();
  }, []);

  if (rows == null) return null;
  const total = rows.reduce((a, r) => a + Number(r.cost_usd ?? 0), 0);
  const requests = rows.reduce((a, r) => a + Number(r.requests ?? 0), 0);

  return (
    <Card tone="cream">
      <p className="text-sm font-semibold text-brand-950/60">{tr("تكلفة الذكاء هالشهر")}</p>
      <p className="mt-1 font-display text-3xl font-extrabold text-brand-950">
        ${total.toFixed(2)} <span className="text-base font-medium text-brand-950/40">{trx("{0} طلب", requests)}</span>
      </p>
      {rows[0] && <p className="mt-1 text-xs text-brand-950/55">{trx("الأعلى: {0} — ${1}", rows[0].team_name ?? "—", Number(rows[0].cost_usd).toFixed(2))}</p>}
      {recentAlert && (
        <p role="alert" className="mt-2 text-sm font-bold text-rose-600">
          {tr("رصيد Anthropic خلص — ويسي واقف للطلاب. اشحنوا من console.anthropic.com")}
        </p>
      )}
    </Card>
  );
}
