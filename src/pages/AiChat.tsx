import PixelWesy from "../components/brand/PixelWesy";
import { useFitScreen } from "../hooks/useFitScreen";
import WMark from "../components/brand/WMark";
import { WAVE } from "../components/brand/WLogo";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUp, BookOpen, Layers, MessageSquare, Mic, Paperclip, Plus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTasksData } from "../hooks/useTasksData";
import { openAgent } from "../lib/agentBus";
import { queueDrop } from "../lib/dropQueue";
import { transcribeServer, uploadVoice } from "../lib/voice";
import { tr } from "../lib/i18n";
import "../styles/wq.css";

/* ويسي — الصفحة الرئيسية للقسم (2026-12-09، طلب المالك: بمراجع Sora وClay وLovable وما ننزل عنها):
   · Sora: كرت ترحيب (بموجة Wesync بدل النجوم) وويسي بالنص وزر أبيض كبير (أول زيارة بس)، والملاحظة الصغيرة تحت.
   · Lovable: خانة كتابة كبيرة فيها «+ ملف» و«الوضع» والمايك وزر إرسال دائري، على توهّج أزرق.
   · Clay: «وش أقدر أسأل ويسي؟» + «أمثلة أكثر» + صفوف اقتراحات، وعلى الجنب «آخر أسئلتك» و«محادثة جديدة +».
   نفس الوظايف القديمة كلها: الكتابة، الصوت، رمي الملفات (التسجيل يتفرّغ)، الدراسات، المهارات، والأوامر الجاهزة. */

const readable = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const audio = (f: File) => f.type.startsWith("audio/") || /\.(mp3|m4a|wav|webm|ogg)$/i.test(f.name);

type Mode = "chat" | "studies" | "skills";
const MODES: { id: Mode; label: string; icon: typeof MessageSquare; hint: string }[] = [
  { id: "chat", label: tr("محادثة"), icon: MessageSquare, hint: tr("اسألوا ويسي أي شي عن بحثكم…") },
  { id: "studies", label: tr("دراسات"), icon: BookOpen, hint: tr("وش تبون ويسي يدور عنه؟ (PubMed وغيره)") },
  { id: "skills", label: tr("ثيمات ومناقشة"), icon: Layers, hint: tr("رتّبوا دراساتكم ثيمات، أو مسودة المناقشة") },
];

const BASE_ASKS = [
  tr("وش الناقص في مقترحنا؟ لا تعدّل شي."),
  tr("جهّز اجتماعنا مع الدكتورة: اللي خلّصناه، المتأخر، والأسئلة."),
  tr("اكتب مسودة للقسم الناقص وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي."),
  tr("رتّب دراساتنا ثيمات للمراجعة الأدبية."),
];
const MORE_ASKS = [
  tr("اشرح لي الفرق بين الدراسة النوعية والكمية بمثال من بحثنا."),
  tr("راجع أسئلة بحثنا: واضحة؟ وتطلع من الهدف؟"),
  tr("أي اختبار إحصائي يناسب بياناتنا، وليش؟"),
  tr("اكتب لي رسالة مهذبة للدكتورة نطلب فيها موعد."),
];

const RECENT = (uid: string) => `wesy.recent.${uid}`;
const WELCOMED = (uid: string) => `wesy.welcomed.${uid}`;
const readList = (k: string): { q: string; at: number }[] => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "[]");
  } catch {
    return [];
  }
};

/** موجة Wesync الكبيرة خلف الترحيب (بدل النجوم — طلب المالك: «براندنا الخاص») */
function Waves() {
  return (
    <svg className="wq-waves" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <path d={WAVE} transform="translate(-40 20) scale(1.4)" />
      <path d={WAVE} transform="translate(-10 50) scale(1.1)" />
    </svg>
  );
}

export default function AiChat() {
  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09)
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const { team, currentUser } = useAuth();
  const { tasks } = useTasksData();
  const navigate = useNavigate();
  const uid = currentUser?.id ?? "guest";
  const first = (currentUser?.name ?? "").trim().split(/\s+/)[0] ?? "";
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("chat");
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [recent, setRecent] = useState(() => readList(RECENT(uid)));
  const [welcome, setWelcome] = useState(() => {
    try {
      return localStorage.getItem(WELCOMED(uid)) !== "1";
    } catch {
      return false;
    }
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setRecent(readList(RECENT(uid))), [uid]);

  // اقتراح شخصي: أقرب مهمة لك ما خلصت
  const mine = useMemo(
    () => tasks.filter((t) => t.assigneeId === currentUser?.id && t.status !== "done" && t.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0],
    [tasks, currentUser?.id],
  );
  const asks = useMemo(() => {
    const own = mine ? [tr("قسّم مهمتي «{0}» لخطوات صغيرة، وأعطني أول خطوة 15 دقيقة.", mine.title)] : [];
    return [...own, ...BASE_ASKS].slice(0, 4);
  }, [mine]);

  const remember = (text: string) => {
    const next = [{ q: text.slice(0, 200), at: Date.now() }, ...recent.filter((r) => r.q !== text)].slice(0, 8);
    setRecent(next);
    try {
      localStorage.setItem(RECENT(uid), JSON.stringify(next));
    } catch {
      // بدون تخزين
    }
  };

  const ask = (text: string) => {
    const t = text.trim();
    if (!t) return;
    remember(t);
    openAgent(t, { send: true });
  };

  const submit = () => {
    const t = q.trim();
    if (mode === "studies") return navigate(t ? `/research-search/studies?q=${encodeURIComponent(t)}` : "/research-search/studies");
    if (mode === "skills") return navigate("/research-search/skills");
    if (!t) return;
    ask(t);
    setQ("");
  };

  const sendFiles = async (list: File[]) => {
    if (!list.length) return;
    const talks = list.filter(audio);
    const read = list.filter(readable);
    const rest = list.filter((f) => !audio(f) && !readable(f));
    if (rest.length) queueDrop(rest, "global");
    if (talks[0] && team) {
      setBusy(true);
      const path = await uploadVoice(team.id, talks[0]);
      const text = path ? await transcribeServer(path) : null;
      setBusy(false);
      openAgent(
        text ? tr("هذا تفريغ اجتماع. استخرج المهام والقرارات واقترحها، ولا تنفّذ شيء إلا بعد موافقتنا.\n\n{0}", text) : tr("رفقنا تسجيل اجتماع وما قدرنا نفرّغه. اطلب مني أرفعه مرة ثانية."),
        { files: read.length ? read : undefined },
      );
      return;
    }
    openAgent(rest.length ? tr("رتّب الملفات اللي رميتها، ولا تنقل شيء إلا بعد موافقتنا.") : undefined, { files: read.length ? read : undefined });
  };

  const startWesy = () => {
    try {
      localStorage.setItem(WELCOMED(uid), "1");
    } catch {
      // بدون تخزين
    }
    setWelcome(false);
    setTimeout(() => boxRef.current?.focus(), 50);
  };

  const cur = MODES.find((m) => m.id === mode)!;

  return (
    <div className={fitH ? "wq fit" : "wq"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <div className="wq-main">
        <span className="wq-glow" aria-hidden />

        {welcome ? (
          /* ── Sora: كرت الترحيب (أول زيارة) ── */
          <section className="wq-welcome" aria-labelledby="wq-wt">
            <Waves />
            <PixelWesy className="wq-mascot" act="wave" size={96} />
            <h1 id="wq-wt">{tr("أهلًا بويسي الجديد")}</h1>
            <p>{tr("يقرأ بحثكم، يسمع صوتكم، ويرتّب لكم الشغل. الكلام الأخير دايم لكم.")}</p>
            <button type="button" className="wq-cta" onClick={startWesy}>
              {tr("يلا نبدأ")}
            </button>
            <small>{tr("ويسي يقرأ بيانات فريقكم بس عشان يساعدكم، وما يعدّل أو يحفظ أو يرسل شي إلا بعد موافقتكم.")}</small>
          </section>
        ) : (
          <>
            {/* ── العنوان ── */}
            <div className="wq-hero">
              <PixelWesy className="wq-mascot sm" head size={44} />
              <h1>{first ? tr("هلا {0}، وش نسوي اليوم؟", first) : tr("وش نسوي اليوم؟")}</h1>
              <p>{tr("اسألوا، ارموا ملف، أو تكلّموا. ويسي يرتّب البحث معكم.")}</p>
            </div>

            {/* ── Lovable: خانة الكتابة الكبيرة ── */}
            <form
              className="wq-box"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <textarea
                ref={boxRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder={busy ? tr("نفرّغ التسجيل…") : cur.hint}
                aria-label={tr("رسالتك لويسي")}
                dir="auto"
                rows={3}
                disabled={busy}
              />
              <div className="wq-tools">
                <button type="button" className="wq-ico" onClick={() => fileRef.current?.click()} aria-label={tr("أرفقوا ملف")} title={tr("ملف، صورة، PDF، أو تسجيل")}>
                  <Plus size={18} aria-hidden />
                </button>
                <button type="button" className="wq-chip" onClick={() => fileRef.current?.click()}>
                  <Paperclip size={15} aria-hidden />
                  {tr("ملف")}
                </button>
                <div className="wq-modes" role="radiogroup" aria-label={tr("وش تبون من ويسي")}>
                  {MODES.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className="wq-chip" onClick={() => setMode(m.id)}>
                      <m.icon size={15} aria-hidden />
                      {m.label}
                    </button>
                  ))}
                </div>
                <span className="wq-grow" />
                <button type="button" className="wq-ico" onClick={() => openAgent(undefined, { voice: true })} aria-label={tr("تكلّموا")} title={tr("تكلّموا")}>
                  <Mic size={18} aria-hidden />
                </button>
                <button type="submit" className="wq-send" disabled={busy || (mode === "chat" && !q.trim())} aria-label={tr("أرسل")}>
                  {mode === "chat" ? <ArrowUp size={19} aria-hidden /> : <ArrowLeft size={19} aria-hidden />}
                </button>
              </div>
            </form>

            {/* ── Clay: وش أقدر أسأل ويسي؟ ── */}
            <section className="wq-ideas" aria-labelledby="wq-it">
              <div className="wq-ideas-h">
                <WMark size={18} aria-hidden />
                <h2 id="wq-it">{tr("وش أقدر أسأل ويسي؟")}</h2>
                <p>{tr("أي شي فعلًا. هذي أفكار:")}</p>
                <button type="button" className="wq-more" onClick={() => setMore((v) => !v)} aria-expanded={more}>
                  {more ? tr("أمثلة أقل") : tr("أمثلة أكثر ←")}
                </button>
              </div>
              <ul>
                {[...asks, ...(more ? MORE_ASKS : [])].map((a) => (
                  <li key={a}>
                    <button type="button" className="wq-idea" onClick={() => ask(a)} dir="auto">
                      {a}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <p className="wq-fine">{tr("ويسي يقرأ بيانات فريقكم بس عشان يساعدكم، وما يعدّل أو يحفظ أو يرسل شي إلا بعد موافقتكم.")}</p>
          </>
        )}
      </div>

      {/* ── Clay: الجنب — آخر أسئلتك ── */}
      <aside className="wq-side" aria-labelledby="wq-st">
        <div className="wq-side-h">
          <MessageSquare size={15} aria-hidden />
          <h2 id="wq-st">{tr("آخر أسئلتك")}</h2>
        </div>
        <button
          type="button"
          className="wq-new"
          onClick={() => {
            setWelcome(false);
            setQ("");
            setMode("chat");
            boxRef.current?.focus();
          }}
        >
          {tr("محادثة جديدة")} <Plus size={14} aria-hidden />
        </button>
        {recent.length === 0 ? (
          <p className="wq-none">{tr("أسئلتك تطلع هنا عشان ترجع لها بضغطة.")}</p>
        ) : (
          <ul>
            {recent.map((r) => (
              <li key={r.at}>
                <button type="button" onClick={() => ask(r.q)} dir="auto">
                  {r.q}
                </button>
              </li>
            ))}
          </ul>
        )}
        {recent.length > 0 && (
          <button
            type="button"
            className="wq-clear"
            onClick={() => {
              setRecent([]);
              try {
                localStorage.removeItem(RECENT(uid));
              } catch {
                // بدون تخزين
              }
            }}
          >
            <X size={13} aria-hidden /> {tr("امسح القائمة")}
          </button>
        )}
        <div className="wq-side-links">
          <button type="button" onClick={() => navigate("/research-search/studies")}>
            <BookOpen size={15} aria-hidden /> {tr("ابحث عن دراسات")}
          </button>
          <button type="button" onClick={() => navigate("/research-search/skills")}>
            <Layers size={15} aria-hidden /> {tr("ثيمات ومسودة المناقشة")}
          </button>
          <button type="button" onClick={() => navigate("/wesy/me")}>
            <WMark size={15} aria-hidden /> {tr("وش يعرف ويسي عني")}
          </button>
        </div>
      </aside>

      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          void sendFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </div>
  );
}
