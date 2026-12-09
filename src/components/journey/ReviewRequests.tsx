import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useReviewRequests } from "../../hooks/useReviewRequests";
import { formatDateLong, toISODate } from "../../lib/date";
import { REVIEW_SECTIONS, followUpDraft, waitingLabel } from "../../lib/journey";
import { tr } from "../../lib/i18n";
import "../../styles/journey.css";

/** طلب مراجعة بتاريخ، وعدّاد انتظار محايد، ومسودة متابعة يرسلها الفريق بنفسه. */
export default function ReviewRequests({ projectId, supervisorName }: { projectId: string | null; supervisorName: string }) {
  const { currentUser, canWrite } = useAuth();
  const { items, add, patch } = useReviewRequests(projectId);
  const today = toISODate(new Date());
  const [section, setSection] = useState(REVIEW_SECTIONS[0] ?? "");
  const [sentOn, setSentOn] = useState(today);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const waiting = items.filter((i) => i.status === "waiting");

  const submit = async () => {
    if (!canWrite || !currentUser) return;
    setErr(null);
    const res = await add({ sectionLabel: section, sentOn, note }, currentUser.id);
    if (res.error) setErr(res.error);
    else setNote("");
  };

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section className="lx-card jr-card p-5">
      <h2 className="lx-h2">{tr("طلب مراجعة من المشرفة")}</h2>
      <p className="m-0 mt-1 text-sm leading-7 text-ws-muted">
        {tr("سجّلوا إنكم أرسلتوا قسمًا، وفي أي يوم. العدّاد يذكّركم بالسياق بهدوء، وما يلوم أحد. أنتم ترسلون المتابعة بأنفسكم.")}
      </p>

      {canWrite && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <label className="block text-sm">
            <span className="mb-1 block font-bold text-ws-muted">{tr("وش أرسلتوا؟")}</span>
            <select value={section} onChange={(e) => setSection(e.target.value)} className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm [color-scheme:dark]">
              {REVIEW_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-bold text-ws-muted">{tr("تاريخ الإرسال")}</span>
            <input type="date" value={sentOn} onChange={(e) => setSentOn(e.target.value)} className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm [color-scheme:dark]" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-bold text-ws-muted">{tr("ملاحظة قصيرة (اختياري)")}</span>
            <input
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tr("مثلاً: أرسلنا فصل المنهجية على الإيميل")}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm"
            />
          </label>
        </div>
      )}
      {canWrite && (
        <button type="button" className="lx-go jr-go mt-3 !h-11 !px-4 !text-sm" onClick={submit}>
          {tr("سجّلنا إننا أرسلناها")}
        </button>
      )}
      {err && <p className="jr-late m-0 mt-2 text-sm">{err}</p>}

      {waiting.length > 0 && (
        <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
          {waiting.map((item) => {
            const draft = followUpDraft({ supervisor: supervisorName, section: item.sectionLabel, sentOn: formatDateLong(item.sentOn) });
            return (
              <li key={item.id} className="rounded-[20px] bg-white/[0.04] p-3">
                <p className="m-0 text-sm font-extrabold">{item.sectionLabel}</p>
                <p className="m-0 mt-1 text-sm leading-7 text-ws-muted">{waitingLabel(item.sentOn, today)}</p>
                {item.note && <p className="m-0 mt-1 text-sm leading-7">{item.note}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {canWrite && (
                    <>
                      <button type="button" className="lx-ghost !min-h-10 !px-3 !text-sm" onClick={() => patch(item.id, "replied")}>
                        {tr("وصل الرد")}
                      </button>
                      <button type="button" className="lx-ghost !min-h-10 !px-3 !text-sm" onClick={() => patch(item.id, "closed")}>
                        {tr("أقفلناها")}
                      </button>
                    </>
                  )}
                  <button type="button" className="lx-ghost !min-h-10 !px-3 !text-sm" onClick={() => copy(item.id, draft)}>
                    {copied === item.id ? <Check size={14} /> : <Copy size={14} />}
                    {copied === item.id ? tr("تم نسخ المسودة") : tr("انسخ مسودة متابعة")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
