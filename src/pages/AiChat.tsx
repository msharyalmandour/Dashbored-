import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mic, Paperclip } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { openAgent } from "../lib/agentBus";
import { queueDrop } from "../lib/dropQueue";
import { transcribeServer, uploadVoice } from "../lib/voice";
import { tr } from "../lib/i18n";

const readable = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const audio = (f: File) => f.type.startsWith("audio/") || /\.(mp3|m4a|wav|webm|ogg)$/i.test(f.name);

const MOVES = [
  {
    label: tr("جهّز الاجتماع"),
    ask: tr("جهّز اجتماع المشرفة: الموعد، اللي خلّصناه، المتأخر، والأسئلة اللي نسألها. لا تحجز شيء إلا بعد موافقتنا."),
  },
  {
    label: tr("وش الناقص؟"),
    ask: tr("راجع المقترح ومكتبة الأدلة وقل لي وين وقفنا ووش الناقص. لا تعدّل شيء."),
  },
  {
    label: tr("اكتب مسودة"),
    ask: tr("اكتب مسودة للقسم الناقص في المقترح وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي."),
  },
];

export default function AiChat() {
  const { team } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
        text
          ? tr("هذا تفريغ اجتماع. استخرج المهام والقرارات واقترحها، ولا تنفّذ شيء إلا بعد موافقتنا.\n\n{0}", text)
          : tr("رفقنا تسجيل اجتماع وما قدرنا نفرّغه. اطلب مني أرفعه مرة ثانية."),
        { files: read.length ? read : undefined },
      );
      return;
    }
    openAgent(rest.length ? tr("رتّب الملفات اللي رميتها، ولا تنقل شيء إلا بعد موافقتنا.") : undefined, {
      files: read.length ? read : undefined,
    });
  };

  return (
    <div className="aiq">
      <img src="/lux/wesy-face.webp" alt="" />
      <h1>{tr("كيف أقدر أساعدك؟")}</h1>
      <p>{tr("أقرأ ملفكم، أسمع صوتكم، وأرتّب البحث. ما أنشر شيء إلا بعد موافقتكم.")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = q.trim();
          if (!text) return;
          openAgent(text);
          setQ("");
        }}
      >
        <button type="button" className="aiq-ico" onClick={() => fileRef.current?.click()} aria-label={tr("أرفقوا ملف")}>
          <Paperclip size={18} />
        </button>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={busy ? tr("نفرّغ التسجيل…") : tr("اكتبوا، أو تكلّموا، أو ارموا ملف")}
          aria-label={tr("رسالتك لويسي")}
          dir="auto"
          disabled={busy}
        />
        <button type="button" className="aiq-ico" onClick={() => openAgent(undefined, { voice: true })} aria-label={tr("تكلّموا")}>
          <Mic size={18} />
        </button>
        <button type="submit" disabled={busy}>{tr("أرسل")}</button>
      </form>
      <div className="aiq-moves">
        <button type="button" onClick={() => navigate("/research-search/studies")}>
          {tr("ابحث عن دراسات")}
        </button>
        <button type="button" onClick={() => navigate("/research-search/skills")}>
          {tr("ثيمات ومسودة المناقشة")}
        </button>
        {MOVES.map((m) => (
          <button key={m.label} type="button" onClick={() => openAgent(m.ask)}>
            {m.label}
          </button>
        ))}
      </div>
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
