import { useCallback, useEffect, useState } from "react";
import { Check, ListChecks, Undo2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { tr } from "../../lib/i18n";
import { PROGRESS_LABEL_AR, type ProgressStatus } from "../../data/rubric";

/* اعتماد المشرفة لمتطلبات الروبريك: نفس بنود الفريق المعتمدة وأوزانها،
   واعتمادها وحده يحط «معتمد من المراجع المخوّل» (السيرفر يرفضه من الفريق).
   لو دالة SQL ما اشتغلت بعد، القسم يختفي بهدوء بدل ما يكسر اللوحة. */

interface SvReq {
  id: string;
  title: string;
  detail: string;
  weightValue: number | null;
  weightType: string | null;
  progressStatus: ProgressStatus;
  reviewedAt: string | null;
  chapter: string | null;
  supervisorNote?: string | null;
}

export default function SvRubric({ token, name, onToast }: { token: string; name: string; onToast: (m: string) => void }) {
  const [reqs, setReqs] = useState<SvReq[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!supabase || !token) return;
    const { data, error } = await supabase.rpc("supervisor_requirements", { p_token: token });
    if (error || !Array.isArray(data)) return; // SQL بانتظار المالك — لا نعرض قسمًا مكسورًا
    setReqs(data as SvReq[]);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!reqs || reqs.length === 0) return null;

  const decide = async (r: SvReq, decision: "approve" | "needs_revision") => {
    if (!supabase) return;
    setBusy(r.id);
    const { data, error } = await supabase.rpc("supervisor_review_requirement", {
      p_token: token,
      p_requirement_id: r.id,
      p_decision: decision,
      p_name: name.trim(),
      p_note: (notes[r.id] ?? "").trim().slice(0, 1000),
    });
    setBusy(null);
    if (error || data !== true) return onToast(tr("ما انحفظ. جرّبوا مرة ثانية."));
    onToast(decision === "approve" ? tr("اعتُمد البند، ووصل الفريق.") : tr("رجع البند للفريق للتعديل."));
    await load();
  };

  const approved = reqs.filter((r) => r.progressStatus === "approved_by_reviewer").length;
  const pctTotal = Math.round(reqs.filter((r) => r.weightType === "percentage" && r.weightValue != null).reduce((n, r) => n + (r.weightValue ?? 0), 0) * 100) / 100;

  return (
    <section className="sd-glass" aria-labelledby="sv-rubric-h">
      <h2 id="sv-rubric-h" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 17 }}>
        <ListChecks size={18} aria-hidden /> {tr("بنود الروبريك واعتمادها")}
      </h2>
      <p style={{ fontSize: 13, opacity: 0.85 }}>
        {tr("{0} من {1} بند معتمد منكم. الاعتماد هنا هو الاعتماد الرسمي اللي يشوفه الفريق.", approved, reqs.length)}
        {pctTotal > 0 && tr(" مجموع أوزان البنود {0}٪{1}.", pctTotal, Math.abs(pctTotal - 100) <= 0.5 ? "" : tr(" — لازم يكون ١٠٠٪"))}
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
        {reqs.map((r) => (
          <li key={r.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <b dir="auto">{r.title}</b>
              <div style={{ fontSize: 12, opacity: 0.8 }}>
                {[r.chapter, r.weightValue != null ? (r.weightType === "percentage" ? `${r.weightValue}٪` : `${r.weightValue}`) : "", tr(PROGRESS_LABEL_AR[r.progressStatus] ?? r.progressStatus)]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              {r.detail && (
                <p dir="auto" style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.9 }}>
                  {r.detail}
                </p>
              )}
            </div>
            <div style={{ flexBasis: "100%", display: "grid", gap: 6 }}>
              {r.supervisorNote && <p dir="auto" style={{ margin: 0, fontSize: 13 }}>{tr("ملاحظتكم السابقة: {0}", r.supervisorNote)}</p>}
              <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                {tr("ملاحظة للفريق على هالبند (اختيارية، توصلهم مع قراركم)")}
                <input
                  value={notes[r.id] ?? ""}
                  maxLength={1000}
                  onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                  placeholder={tr("مثال: الأبندكس ناقصه نموذج الموافقة")}
                  style={{ minHeight: 44, borderRadius: 10, padding: "8px 12px", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.14)", color: "inherit" }}
                />
              </label>
            </div>
            {r.progressStatus !== "approved_by_reviewer" ? (
              <button type="button" className="sup-btn-cream" disabled={busy === r.id} onClick={() => void decide(r, "approve")} style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 6 }}>
                <Check size={16} aria-hidden /> {tr("اعتماد")}
              </button>
            ) : (
              <button type="button" className="sd-open" disabled={busy === r.id} onClick={() => void decide(r, "needs_revision")} style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 6 }}>
                <Undo2 size={16} aria-hidden /> {tr("إرجاع للتعديل")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
