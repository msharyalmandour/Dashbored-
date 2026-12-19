import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { tr } from "../../lib/i18n";
import { renewalRequestMessage, type SupervisorLinkState } from "../../lib/supervisorLink";

/** رسالة انتهاء/إلغاء رابط المشرفة + مسار طلب التجديد من الفريق (نسخ أو واتساب) */
export default function LinkExpired({ state, teamName }: { state: Extract<SupervisorLinkState, "expired" | "revoked">; teamName: string }) {
  const [copied, setCopied] = useState(false);
  const msg = renewalRequestMessage(teamName);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* النسخ ما زبط — زر الواتساب موجود */
    }
  };
  return (
    <section
      role="alert"
      style={{ border: "1px solid rgba(128,128,128,.35)", borderRadius: 20, padding: 20, display: "grid", gap: 10, maxWidth: 560, margin: "24px auto", lineHeight: 1.6 }}
    >
      <b style={{ fontSize: 18 }}>{state === "revoked" ? tr("رابط المتابعة ملغى") : tr("انتهت صلاحية رابط المتابعة")}</b>
      <p style={{ margin: 0, fontSize: 14, opacity: 0.8 }}>
        {state === "revoked"
          ? tr("قائدة الفريق ألغت هذا الرابط، فما عاد يعرض بيانات الفريق. لو تحتاجون الوصول، اطلبوا من الفريق يفعّل الرابط أو يرسل رابطًا جديدًا.")
          : tr("هذا الرابط له صلاحية زمنية وانتهت، فما عاد يعرض بيانات الفريق. اطلبوا من قائدة الفريق تجدّده من صفحة الفريق، وبعدها يشتغل من جديد.")}
      </p>
      <p style={{ margin: 0, fontSize: 14, border: "1px dashed rgba(128,128,128,.35)", borderRadius: 12, padding: "10px 12px" }}>{msg}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={copy}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 16px", borderRadius: 12, border: "1px solid rgba(128,128,128,.35)", background: "transparent", color: "inherit", font: "inherit", fontWeight: 700, cursor: "pointer" }}
        >
          {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
          {copied ? tr("تم النسخ") : tr("انسخوا طلب التجديد")}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
          target="_blank"
          rel="noreferrer"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 16px", borderRadius: 12, border: "1px solid rgba(128,128,128,.35)", color: "inherit", fontWeight: 700, textDecoration: "none" }}
        >
          <MessageCircle size={15} aria-hidden />
          {tr("أرسلوه واتساب")}
        </a>
      </div>
    </section>
  );
}
