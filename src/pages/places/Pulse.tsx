import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Check, Copy, Hourglass } from "lucide-react";
import { usePulse } from "../../hooks/usePulse";
import { tr } from "../../lib/i18n";
import type { PulseLevel, WaitFrom } from "../../lib/pulse";
import { EmptyState, Skeleton, Toast } from "../../components/ds";
import "../../styles/pulse.css";

/* نبض المشروع (U6 · L04.4، L04.5، C28، M13.1).
   الصحة بإشارات لكل وحدة دليلها، والحقائق منفصلة عن التقديرات، وبدون رقم واحد غامض.
   وغرفة الانتظار: وش ننتظر، من مين، من متى، وش نسوي وقتها، ومتى نتابع (بمسودة جاهزة لو حان وقتها). */

const LEVEL: Record<PulseLevel, string> = { ok: tr("تمام"), watch: tr("تستاهل نظرة"), act: tr("تحتاج تصرف") };
const FROM: Record<WaitFrom, string> = { supervisor: tr("المشرفة"), committee: tr("اللجنة"), teammate: tr("زميل") };

export default function Pulse() {
  const p = usePulse();
  const [toast, setToast] = useState<string | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(tr("انسخت المسودة. عدّلوها قبل ما ترسلونها."));
    } catch {
      setToast(tr("ما قدرنا ننسخ. ظللوا النص وانسخوه."));
    }
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="pl">
      <header className="pl-head">
        <p className="pl-eyebrow">
          <Activity size={16} aria-hidden="true" /> {tr("نبض المشروع")}
        </p>
        <h1 className="pl-title" data-own-color="">
          {tr("وين أنتم بالضبط")}
        </h1>
        <p className="pl-sub">{tr("كل إشارة معها دليلها. الحقائق من بياناتكم، والتقدير مكتوب كيف انحسب. ما فيه رقم واحد يختصر مشروعكم.")}</p>
        {!p.loading && (
          <p className="pl-summary" aria-live="polite">
            {p.summary.act ? <b>{tr("{0} تحتاج تصرف", p.summary.act)}</b> : null}
            {p.summary.watch ? <span>{tr("{0} تستاهل نظرة", p.summary.watch)}</span> : null}
            <span>{tr("{0} تمام", p.summary.ok)}</span>
          </p>
        )}
      </header>

      {p.loading ? (
        <Skeleton lines={6} block />
      ) : (
        <>
          <section aria-labelledby="pl-health">
            <h2 id="pl-health" className="pl-h">
              {tr("الصحة")}
            </h2>
            <ul className="pl-grid">
              {p.signals.map((s) => (
                <li key={s.id} className={`pl-sig pl-sig--${s.level}`} data-testid="pl-signal">
                  <div className="pl-sig__top">
                    <span className="pl-sig__label">{s.label}</span>
                    <span className={`pl-tag pl-tag--${s.level}`}>{LEVEL[s.level]}</span>
                  </div>
                  <b className="pl-sig__value">{s.value}</b>
                  <span className={`pl-basis pl-basis--${s.basis}`}>{s.basis === "fact" ? tr("حقيقة من بياناتكم") : tr("تقدير")}</span>
                  <ul className="pl-ev" aria-label={tr("الدليل")}>
                    {s.evidence.map((e, i) => (
                      <li key={i} dir="auto">
                        {e}
                      </li>
                    ))}
                  </ul>
                  {s.method && <p className="pl-method">{s.method}</p>}
                  {s.link && (
                    <Link className="pl-link" to={s.link}>
                      {tr("افتحوها")}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="pl-wait">
            <h2 id="pl-wait" className="pl-h">
              <Hourglass size={18} aria-hidden="true" /> {tr("غرفة الانتظار")}
            </h2>
            {p.waiting.length === 0 ? (
              <EmptyState icon={Hourglass} title={tr("ما تنتظرون أحد الحين")} why={tr("أول ما ترسلون شي للمشرفة أو اللجنة، أو مهمة تنتظر غيرها، يطلع هنا مع موعد المتابعة.")} />
            ) : (
              <ul className="pl-wait">
                {p.waiting.map((w) => (
                  <li key={w.id} className="pl-w" data-testid="pl-wait">
                    <div className="pl-w__top">
                      <b dir="auto">{w.what}</b>
                      <span className="pl-w__meta">
                        {tr("من: {0}", FROM[w.from])}
                        {w.days != null && ` · ${w.days === 0 ? tr("اليوم") : tr("من {0} يوم", w.days)}`}
                      </span>
                    </div>
                    <p className="pl-w__mean">
                      <span>{tr("وقتها:")}</span> {w.meanwhile}
                    </p>
                    {w.silence && w.silence.level !== "unknown" && <p className={`pl-w__when ${w.silence.shouldRemind ? "is-due" : ""}`}>{w.silence.reason}</p>}
                    {w.silence?.draft && (
                      <details className="pl-draft">
                        <summary>{tr("مسودة متابعة جاهزة")}</summary>
                        <p dir="auto">{w.silence.draft}</p>
                        <button type="button" className="pl-copy" onClick={() => void copy(w.silence!.draft!)}>
                          <Copy size={14} aria-hidden="true" /> {tr("انسخوها")}
                        </button>
                      </details>
                    )}
                    <Link className="pl-link" to={w.link}>
                      {tr("افتحوها")}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {toast && (
        <div className="pl-toast">
          <Toast icon={Check} title={toast} />
        </div>
      )}
    </div>
  );
}
