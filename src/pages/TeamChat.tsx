import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Send, Video } from "lucide-react";
import clsx from "clsx";
import { PageHeader, Panel, ghostBtn, primaryBtn } from "../components/ui/page";

/* دردشة الفريق — كانت ناقصة: الموقع فيه تعليقات على المهام ومحادثة
   مع وكيل المشروع، لكن ما فيه مجرى محادثة للفريق نفسه. */

interface Msg {
  id: number;
  who: string;
  initial: string;
  at: string;
  body: string;
  agent?: boolean;
  mine?: boolean;
}

const threads = [
  { id: "team", name: "فريق البحث", last: "فهد: جهّزت ملف SPSS مبدئيًا" },
  { id: "sup", name: "د. منى الغامدي", last: "تمام، أنتظر الفصل الثالث" },
  { id: "field", name: "جمع البيانات", last: "عبدالله: باقي ٢٢ استجابة" },
  { id: "wesy", name: "ويسي", last: "لقيت لك أربع دراسات جديدة" },
];

const seed: Msg[] = [
  { id: 1, who: "طلال", initial: "ط", at: "أمس ٨:٤٠ م", body: "خلصت مراجعة المحور الثاني. فيه ثلاث مراجع قديمة لازم نستبدلها قبل ما نرسل للدكتورة." },
  { id: 2, who: "عبدالله", initial: "ع", at: "أمس ٩:١٢ م", body: "وصلنا ١٢٨ استجابة. باقي ٢٢ وأغلبهم من قسم الطوارئ." },
  { id: 3, who: "فهد", initial: "ف", at: "١:٠٥ م", body: "جهّزت ملف SPSS مبدئيًا. أول ما يكتمل الجمع أشغّل التحليل في نفس اليوم." },
  { id: 4, who: "ويسي", initial: "و", at: "١:٠٧ م", agent: true, body: "لقيت أربع دراسات من ٢٠٢٥ و٢٠٢٦ تناسب المحور الثاني، واثنتان على عيّنات سعودية. أحفظها في المكتبة؟" },
  { id: 5, who: "مشاري", initial: "م", at: "١:٢٠ م", mine: true, body: "احفظها. وطلال، ابدأ بالاستبدال اليوم عشان نرسل الفصل قبل الأربعاء." },
];

export default function TeamChat() {
  const [active, setActive] = useState("team");
  const [msgs, setMsgs] = useState(seed);
  const [draft, setDraft] = useState("");

  const send = () => {
    const t = draft.trim();
    if (!t) return;
    setMsgs((all) => [...all, { id: Date.now(), who: "مشاري", initial: "م", at: "الآن", body: t, mine: true }]);
    setDraft("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="الدردشة"
        title="دردشة الفريق"
        subtitle="مكان واحد للنقاش بدل ما ينضيع الكلام بين واتساب والتعليقات — وويسي معكم في نفس المجرى."
        action={
          <Link to="/meeting-room" className={ghostBtn}>
            <Video size={15} />
            ابدأ اجتماعًا
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[250px_1fr]">
        {/* المحادثات */}
        <aside className="space-y-1.5">
          {threads.map((t) => (
            <button
              key={t.id}
              onClick={() => setActive(t.id)}
              className={clsx(
                "w-full rounded-xl border px-4 py-3 text-start transition-colors",
                active === t.id ? "border-brand-950/22 bg-brand-950/[0.05]" : "border-brand-950/10 hover:border-brand-950/20",
              )}
            >
              <b className="block text-[13.5px] font-normal text-brand-950">{t.name}</b>
              <small className="mt-1 block truncate text-[11.5px] text-brand-950/40">{t.last}</small>
            </button>
          ))}
        </aside>

        {/* المجرى */}
        <Panel className="flex min-h-[520px] flex-col">
          <div className="flex-1 space-y-6">
            {msgs.map((m) => (
              <div key={m.id} className="grid grid-cols-[34px_1fr] gap-3">
                <span
                  className={clsx(
                    "grid h-[34px] w-[34px] place-items-center rounded-full border text-[13px]",
                    m.agent ? "border-brand-800/40 text-brand-800" : "border-brand-950/12 text-brand-950/55",
                  )}
                >
                  {m.initial}
                </span>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2.5">
                    <b className="text-[13.5px] font-normal text-brand-950">{m.who}</b>
                    <span className="text-[9.5px] uppercase tracking-[0.15em] text-brand-950/35">{m.at}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-[1.85] text-brand-950/80">{m.body}</p>
                  {m.agent && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to="/evidence" className={primaryBtn}>
                        احفظها
                      </Link>
                      <Link to="/research-search" className={ghostBtn}>
                        اعرضها
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* الكتابة */}
          <div className="mt-6 flex items-center gap-3 border-t border-brand-950/12 pt-4">
            <button aria-label="مرفق" className="grid h-9 w-9 flex-none place-items-center rounded-full border border-brand-950/22 text-brand-950/60 transition hover:text-brand-950">
              <Plus size={15} />
            </button>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="اكتبوا رسالة…"
              aria-label="رسالة"
              className="min-w-0 flex-1 border-0 bg-transparent py-1 text-sm text-brand-950 outline-none placeholder:text-brand-950/35"
            />
            <button onClick={send} className={primaryBtn} style={{ padding: "0 18px", height: 36 }}>
              <Send size={14} />
              أرسل
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
