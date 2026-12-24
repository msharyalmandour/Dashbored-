import { useState } from "react";
import PopCard from "./ui/PopCard";
import { WSpin } from "./brand/WLogo";
import { useLocation } from "react-router-dom";
import { Lightbulb, Send, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";

/** «اقترح ميزة» — يوصل لصاحب النظام فقط (جدول feature_ideas). نستخدمه نعرف وش أهم شي يحتاجه الطلاب فعلًا. */
export default function IdeaButton({ className }: { className?: string } = {}) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  if (!isSupabaseConfigured || !currentUser) return null;

  const send = async () => {
    const idea = text.trim();
    if (idea.length < 3 || sending) return;
    setSending(true);
    const { error } = await supabase!.from("feature_ideas").insert({ user_id: currentUser.id, idea: idea.slice(0, 600), page: location.pathname });
    setSending(false);
    if (error) {
      showToast({ title: tr("ما وصل اقتراحك"), desc: tr("حاولي مرة ثانية"), icon: X, tone: "rose" });
      return;
    }
    showToast({ title: tr("وصلنا اقتراحك، شكرًا 💛"), icon: Lightbulb, tone: "brand" });
    setText("");
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? "mt-2 flex w-full items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold"}>
        <i aria-hidden><Lightbulb size={22} /></i><span>{tr("اقترحوا ميزة")}</span>
      </button>
      {open && (
        <PopCard
          onClose={() => setOpen(false)}
          photo="/pic/t3.webp"
          focus="50% 40%"
          act="think"
          title={tr("وش أصعب شي ببحثكم؟")}
          text={tr("اكتبوا أي شي يعطّلكم أو ميزة تتمنونها. نقرأ كل اقتراح.")}
          actions={
            <button type="button" className="pc-go" onClick={send} disabled={text.trim().length < 3 || sending}>
              {sending ? <WSpin size={18} /> : <Send size={20} aria-hidden />}{tr("أرسلوا")}
            </button>
          }
        >
          <textarea data-first className="pc-t" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={600} aria-label={tr("اكتبوا اقتراحكم")} />
        </PopCard>
      )}
    </>
  );
}
