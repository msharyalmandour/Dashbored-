import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import WLogo, { WSpin } from "../components/brand/WLogo";
import PixelWesy from "../components/brand/PixelWesy";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import "../styles/kit.css";
import "../styles/visit.css";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";

const majors = [tr("تمريض"), tr("طب"), tr("صيدلة"), tr("علوم صحية / مختبرات"), tr("هندسة"), tr("حاسب وتقنية"), tr("إدارة أعمال"), tr("تربية وعلم نفس"), tr("علوم"), tr("آداب وعلوم إنسانية"), tr("قانون"), tr("تخصص آخر")];
const stages = [tr("بكالوريوس"), tr("ماجستير"), tr("دكتوراه"), tr("غير ذلك")];
const experience = [tr("أعمل على بحث الآن"), tr("سبق وعملت على بحث"), tr("لم أعمل على بحث بعد")];
const teamSize = [tr("لحالي"), tr("2–3"), tr("4–5"), tr("أكثر من 5")];
const coordination = [tr("مجموعة واتساب"), tr("قوقل درايف / وورد مشترك"), tr("إيميل"), tr("ورقيًا / اجتماعات فقط"), tr("تطبيق مهام (Trello / Notion...)"), tr("ما فيه ترتيب واضح")];
const pains = [
  tr("توزيع المهام ومتابعة مين خلّص"),
  tr("ضياع الملفات وتعدد النسخ"),
  tr("متابعة ملاحظات المشرف وتنفيذها"),
  tr("التواصل مع المشرف"),
  tr("الالتزام بالمواعيد"),
  tr("إيجاد دراسات سابقة مناسبة"),
  tr("الصياغة الأكاديمية والكتابة"),
  tr("اختيار التحليل الإحصائي وتفسيره"),
  tr("الموافقات وأدوات القياس وجمع البيانات"),
  tr("التجهيز للمناقشة"),
];
const hours = [tr("أقل من ساعة"), tr("1–2 ساعة"), tr("3–5 ساعات"), tr("أكثر من 5 ساعات")];
const features = [
  tr("لوحة موحّدة للمهام والتقدم"),
  tr("رابط ومحادثة للمشرف بدون حساب"),
  tr("مساعد ذكي يقترح الأولويات"),
  tr("بحث عن دراسات سابقة"),
  tr("مساعدة في الإحصاء وتفسير النتائج"),
  tr("تنبيهات ومواعيد على الجوال"),
  tr("قوالب الموافقات وقوائم التحقق"),
  tr("التدريب على أسئلة المناقشة"),
];
const prices = [tr("ما أدفع"), tr("أقل من 10 ريال"), tr("10–20 ريال"), tr("20–40 ريال"), tr("أكثر من 40 ريال")];

type Answers = {
  major: string;
  stage: string;
  experience: string;
  teamSize: string;
  coordination: string[];
  pains: string[];
  hours: string;
  features: string[];
  price: string;
  notes: string;
};

const empty: Answers = { major: "", stage: "", experience: "", teamSize: "", coordination: [], pains: [], hours: "", features: [], price: "", notes: "" };

type Multi = "coordination" | "pains" | "features";
type Single = "major" | "stage" | "experience" | "teamSize" | "hours" | "price";
type Step =
  | { k: Single; q: string; img: string; options: string[] }
  | { k: Multi; q: string; img: string; options: string[]; max?: number }
  | { k: "notes"; q: string; img: string };

/** سؤال واحد بكل شاشة، وصورته معه */
const STEPS: Step[] = [
  { k: "major", q: tr("تخصصكم؟"), img: "/pic/s1.webp", options: majors },
  { k: "stage", q: tr("مرحلتكم الدراسية؟"), img: "/auth/walk.webp", options: stages },
  { k: "experience", q: tr("هل عملتم على بحث تخرج أو رسالة؟"), img: "/pic/w1.webp", options: experience },
  { k: "teamSize", q: tr("كم عدد فريقكم؟"), img: "/pic/t1.webp", options: teamSize },
  { k: "coordination", q: tr("كيف تنسّقون شغل البحث؟"), img: "/pic/m3.webp", options: coordination },
  { k: "pains", q: tr("أكثر شي يتعبكم؟"), img: "/pic/w4.webp", options: pains, max: 3 },
  { k: "hours", q: tr("كم ساعة بالأسبوع تروح على التنسيق؟"), img: "/pic/o3.webp", options: hours },
  { k: "features", q: tr("وش أهم شي تبونه بالمنصة؟"), img: "/pic/t3.webp", options: features, max: 3 },
  { k: "price", q: tr("كم ممكن تدفعون شهريًا للفرد؟"), img: "/pic/m4.webp", options: prices },
  { k: "notes", q: tr("تبون تقولون لنا شي ثاني؟"), img: "/pic/c1.webp" },
];

/** استبيان عام قصير (بدون تسجيل دخول) — يفهمنا وش يعاني منه الطلبة ببحوثهم بكل التخصصات. */
export default function Survey() {
  const [a, setA] = useState<Answers>(empty);
  const [at, setAt] = useState(-1);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));
  const toggle = (k: "coordination" | "pains" | "features", v: string, max = 99) =>
    setA((p) => {
      const cur = p[k];
      if (cur.includes(v)) return { ...p, [k]: cur.filter((x) => x !== v) };
      if (cur.length >= max) return p;
      return { ...p, [k]: [...cur, v] };
    });

  const ready = a.major && a.stage && a.pains.length > 0;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    if (isSupabaseConfigured) {
      const { error: e } = await supabase!.rpc("submit_survey", {
        p_survey: "pain-points-v1",
        p_answers: a,
        p_email: email.trim() || null,
      });
      if (e) {
        setBusy(false);
        setError(e.message.includes("invalid email") ? tr("صيغة البريد غير صحيحة.") : tr("ما وصلت إجابتكم — حاولوا مرة ثانية بعد شوي."));
        return;
      }
    }
    setBusy(false);
    setDone(true);
  };

  const step = at >= 0 ? STEPS[at] : null;
  const multi = step && (step.k === "coordination" || step.k === "pains" || step.k === "features") ? step : null;
  const need = step && ((step.k === "major" && !a.major) || (step.k === "stage" && !a.stage) || (step.k === "pains" && !a.pains.length));
  const go = (n: number) => setAt(Math.max(-1, Math.min(STEPS.length - 1, n)));
  // اختيار واحد: نعطي لمعة الاختيار لحظة، ثم ننتقل لحالنا
  const pick = (v: string) => {
    if (!step || step.k === "notes") return;
    if (multi) return toggle(multi.k, v, multi.max);
    set(step.k as Single, v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => go(at + 1), 420);
  };
  const chosen = (v: string) => !!step && step.k !== "notes" && (multi ? a[multi.k].includes(v) : a[step.k as Single] === v);
  const full = !!multi?.max && a[multi.k].length >= multi.max;

  const frame = (img: string, key: string, body: ReactNode) => (
    <main className="vs">
      <div className="vs-pic" key={img} aria-hidden><img src={img} alt="" /></div>
      <div className="vs-top">
        <Link to="/" aria-label="Wesync"><WLogo size={30} /></Link>
        {step && <span className="num" dir="ltr">{at + 1}/{STEPS.length}</span>}
      </div>
      <section className="vs-card" key={key}>{body}</section>
    </main>
  );

  if (done)
    return frame("/pic/t2.webp", "done", (
      <div className="vs-end">
        <PixelWesy act="cheer" size={150} />
        <h1>{tr("شكرًا لكم")}</h1>
        <p>{tr("إجاباتكم توصل لنا مباشرة، وتساعدنا نبني الشي اللي تحتاجونه.")}</p>
        <Link to="/" className="nx vs-a">{tr("تعرّفوا على Wesync")}</Link>
      </div>
    ));

  if (!step)
    return frame("/pic/t3.webp", "start", (
      <div className="vs-end">
        <PixelWesy act="wave" size={120} />
        <h1>{tr("وش يتعبكم ببحث التخرج؟")}</h1>
        <p>{tr("عشر أسئلة، دقيقتين تقريبًا. ما نطلب اسمكم.")}</p>
        <button type="button" className="nx" onClick={() => go(0)}>{tr("نبدأ")}</button>
      </div>
    ));

  return frame(step.img, step.k, (
    <>
      <div className="vs-bar" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={at + 1} aria-label={tr("تقدّمكم")}>
        {STEPS.map((x, i) => <i key={x.k} className={i <= at ? "on" : undefined} />)}
      </div>
      <h1 id="vs-q">{step.q}</h1>
      {multi && <p className="vs-hint">{multi.max ? tr("اختاروا لين {0}", multi.max) : tr("تقدرون تختارون أكثر من خيار")}</p>}
      {step.k === "notes" ? (
        <div className="vs-notes">
          <textarea value={a.notes} onChange={(e) => set("notes", e.target.value.slice(0, 800))} rows={4} placeholder={tr("اكتبوا بحريّة…")} aria-labelledby="vs-q" />
          <label>
            {tr("نخبركم لما نجهز؟ اتركوا بريدكم")}
            <input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          {error && <p className="vs-err" role="alert">{error}</p>}
        </div>
      ) : (
        <div className={`vs-o${step.options.length > 6 ? " many" : ""}`} role={multi ? "group" : "radiogroup"} aria-labelledby="vs-q">
          {step.options.map((o, i) => {
            const on = chosen(o);
            return (
              <button key={o} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} disabled={full && !on} style={{ "--i": i } as CSSProperties} onClick={() => pick(o)}>
                <span>{o}</span>
                <i aria-hidden>{on && <Check size={17} strokeWidth={3.2} />}</i>
              </button>
            );
          })}
        </div>
      )}
      <footer className="vs-f">
        <button type="button" className="vs-b" aria-label={tr("السابق")} onClick={() => go(at - 1)}><ArrowRight size={24} className="ltr:rotate-180" aria-hidden /></button>
        {step.k === "notes" ? (
          <button type="button" className="nx" onClick={submit} disabled={!ready || busy}>{busy ? <WSpin size={22} /> : tr("إرسال الإجابات")}</button>
        ) : (
          <button type="button" className="nx" disabled={!!need} onClick={() => go(at + 1)}>{tr("التالي")}</button>
        )}
      </footer>
    </>
  ));
}
