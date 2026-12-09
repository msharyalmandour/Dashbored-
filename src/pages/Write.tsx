import WMark from "../components/brand/WMark";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Maximize2, Minimize2 } from "lucide-react";
import { PageHeader, Panel, Segmented, StatusChip, ghostBtn, primaryBtn } from "../components/ui/page";

/* مساحة الكتابة — القسم الأفخم في ويسينك 2026.
   محرّر هادئ على خلفية معدنية، يكتب فيه الفريق نصّ البحث قسمًا قسمًا.
   كل قسم يُحفظ محليًا فورًا، فما يضيع شي لو انقفلت الصفحة. */

type SectionId =
  | "background"
  | "problem"
  | "gap"
  | "aim"
  | "questions"
  | "method"
  | "significance";

const sections: { id: SectionId; label: string; en: string; hint: string; target: number }[] = [
  {
    id: "background",
    label: "خلفية البحث",
    en: "Background",
    hint: "ابدأوا من الصورة الكبيرة: ليش هالموضوع مهم في التمريض، وش المعروف عنه، ووين يقف القارئ قبل ما يدخل بحثكم.",
    target: 400,
  },
  {
    id: "problem",
    label: "مشكلة البحث",
    en: "Statement of Problem",
    hint: "جملة أو جملتين واضحات: وش الخلل اللي تعالجونه، وعلى مين يأثر، وبأي حجم.",
    target: 200,
  },
  {
    id: "gap",
    label: "الفجوة المعرفية",
    en: "Gap of Knowledge",
    hint: "وش اللي ما أجابت عنه الدراسات السابقة — وبحثكم بيسدّه كيف.",
    target: 180,
  },
  {
    id: "aim",
    label: "هدف الدراسة",
    en: "Purpose / Aim",
    hint: "هدف واحد مركّز، يبدأ بفعل: «تهدف الدراسة إلى تقييم…».",
    target: 120,
  },
  {
    id: "questions",
    label: "أسئلة البحث",
    en: "Research Questions",
    hint: "كل سؤال مرتبط مباشرة بالهدف، وقابل للقياس بالأداة اللي اخترتوها.",
    target: 150,
  },
  {
    id: "method",
    label: "المنهجية",
    en: "Methodology",
    hint: "التصميم، المجتمع والعيّنة، الأداة وثباتها، وطريقة التحليل.",
    target: 450,
  },
  {
    id: "significance",
    label: "أهمية الدراسة",
    en: "Significance",
    hint: "مين يستفيد من نتائجكم عمليًا: الممارسة، التعليم، السياسات، البحث القادم.",
    target: 200,
  },
];

const STORAGE_KEY = "wesync.write.draft";

function loadDrafts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function countWords(t: string) {
  const trimmed = t.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default function Write() {
  const [active, setActive] = useState<SectionId>("background");
  const [drafts, setDrafts] = useState<Record<string, string>>(() => loadDrafts());
  const [saved, setSaved] = useState(false);
  const [focus, setFocus] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const section = sections.find((s) => s.id === active)!;
  const text = drafts[active] ?? "";
  const words = countWords(text);
  const pct = Math.min(100, Math.round((words / section.target) * 100));

  const totalWords = useMemo(
    () => sections.reduce((n, s) => n + countWords(drafts[s.id] ?? ""), 0),
    [drafts],
  );
  const doneCount = useMemo(
    () => sections.filter((s) => countWords(drafts[s.id] ?? "") >= s.target * 0.6).length,
    [drafts],
  );

  useEffect(() => {
    const id = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
      setSaved(true);
      const hide = setTimeout(() => setSaved(false), 1600);
      return () => clearTimeout(hide);
    }, 600);
    return () => clearTimeout(id);
  }, [drafts]);

  const setText = (v: string) => setDrafts((d) => ({ ...d, [active]: v }));

  return (
    <div className="space-y-7">
      {!focus && (
        <PageHeader
          kicker="أكتب"
          title="مساحة الكتابة"
          subtitle="محرّر هادئ لنصّ بحثكم — قسمًا قسمًا، ويُحفظ معكم لحظة بلحظة."
          action={
            <>
              <Link to="/proposal" className={ghostBtn}>
                <ArrowLeft size={15} />
                المقترح الكامل
              </Link>
              <button onClick={() => setFocus(true)} className={primaryBtn}>
                <Maximize2 size={15} />
                وضع التركيز
              </button>
            </>
          }
        />
      )}

      {!focus && (
        <div className="grid gap-6 border-y border-brand-950/10 py-7 sm:grid-cols-3">
          <div>
            <div className="ws-stat__n font-display">{totalWords}</div>
            <p className="ws-micro mt-2.5">كلمة مكتوبة</p>
          </div>
          <div>
            <div className="ws-stat__n font-display">
              {doneCount}
              <span className="text-brand-950/35"> / {sections.length}</span>
            </div>
            <p className="ws-micro mt-2.5">أقسام شبه مكتملة</p>
          </div>
          <div>
            <div className="ws-stat__n font-display">{pct}%</div>
            <p className="ws-micro mt-2.5">من هدف القسم الحالي</p>
          </div>
        </div>
      )}

      <Segmented
        items={sections.map((s) => ({ id: s.id, label: s.label }))}
        value={active}
        onChange={(id) => {
          setActive(id);
          setTimeout(() => areaRef.current?.focus(), 60);
        }}
        className="w-full"
      />

      <div
        className="relative overflow-hidden rounded-2xl border border-brand-950/12"
        style={{ minHeight: focus ? "78vh" : "auto" }}
      >
        <img
          src="/img/metal.jpg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.62]"
          style={{ filter: "saturate(.6) contrast(1.1)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(0,0,0,.34), rgba(0,0,0,.72) 48%, rgba(0,0,0,.9))",
          }}
        />
        <div className="relative p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="ws-micro">{section.en}</p>
              <h2 className="font-display mt-2 text-2xl font-light tracking-[-0.02em] text-brand-950 sm:text-3xl">
                {section.label}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {saved && (
                <span className="flex items-center gap-1.5 text-[11px] text-brand-950/45">
                  <Check size={12} /> محفوظ
                </span>
              )}
              <StatusChip tone={pct >= 60 ? "done" : words > 0 ? "active" : "todo"}>
                {words} / {section.target} كلمة
              </StatusChip>
              <button
                onClick={() => setFocus((f) => !f)}
                className="rounded-full border border-brand-950/20 p-2 text-brand-950/60 transition hover:text-brand-950"
                title={focus ? "خروج من التركيز" : "وضع التركيز"}
              >
                {focus ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>

          <div aria-hidden className="gold-groove-soft my-6" />

          <textarea
            ref={areaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={section.hint}
            spellCheck={false}
            className="w-full resize-none border-0 bg-transparent p-0 text-[17px] leading-[2.1] text-brand-950 outline-none placeholder:text-brand-950/30"
            style={{ minHeight: focus ? "60vh" : "340px" }}
          />

          <div className="mt-6 h-px w-full bg-brand-950/10">
            <div
              className="h-px bg-brand-800 transition-[width] duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {!focus && (
        <Panel title="ويسي يقترح" hint="إرشاد كتابة لهذا القسم">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand-800/40 text-brand-800">
              <WMark size={13} />
            </span>
            <p className="text-[15px] leading-[1.9] text-brand-950/70">{section.hint}</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/research-search" className={ghostBtn}>
              دوّر لي مراجع لهذا القسم
            </Link>
            <Link to="/evidence" className={ghostBtn}>
              افتح مكتبة الأدلة
            </Link>
          </div>
        </Panel>
      )}
    </div>
  );
}
