import { useEffect, useState } from "react";
import { tr, trx } from "../../lib/i18n";

/* بريد كل مزوّد معروف — نفتحه لهم بضغطة. غيره (بريد الجامعة) ما نخمّن رابطه */
const INBOX: Record<string, string> = {
  "gmail.com": "https://mail.google.com/mail/u/0/#inbox",
  "outlook.com": "https://outlook.live.com/mail/0/",
  "hotmail.com": "https://outlook.live.com/mail/0/",
  "live.com": "https://outlook.live.com/mail/0/",
  "yahoo.com": "https://mail.yahoo.com/",
  "icloud.com": "https://www.icloud.com/mail",
};
const WAIT = 60;

/** «شيّكوا بريدكم» — بعد إنشاء الحساب أو طلب كلمة مرور جديدة */
export default function CheckMail({ email, kind, onResend, onBack }: { email: string; kind: "signup" | "reset"; onResend: () => Promise<{ error?: string }>; onBack: () => void }) {
  const [left, setLeft] = useState(WAIT);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const inbox = INBOX[email.split("@")[1]?.toLowerCase() ?? ""];

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const resend = async () => {
    setBusy(true);
    const { error } = await onResend();
    setBusy(false);
    setNote(error ? { ok: false, text: tr("ما انرسل. جرّبوا بعد دقيقة.") } : { ok: true, text: tr("أرسلناه مرة ثانية.") });
    setLeft(WAIT);
  };

  return (
    <div className="cm">
      <h1>{tr("شيّكوا بريدكم")}</h1>
      <p>
        {kind === "signup"
          ? trx("أرسلنا رابط تأكيد الحساب إلى {0}. افتحوه وبعدها سجّلوا دخولكم.", <b dir="ltr">{email}</b>)
          : trx("أرسلنا رابط كلمة المرور الجديدة إلى {0}.", <b dir="ltr">{email}</b>)}
      </p>
      <p>{tr("ما وصل خلال دقايق؟ شوفوا البريد غير المرغوب.")}</p>
      <div className="cm-acts">
        {inbox && (
          <a href={inbox} target="_blank" rel="noreferrer" className="cm-go">
            {tr("افتحوا البريد")}
          </a>
        )}
        <button type="button" className="cm-line" disabled={busy || left > 0} onClick={() => void resend()}>
          {left > 0 ? tr("إعادة الإرسال بعد {0} ثانية", left) : tr("أرسلوه مرة ثانية")}
        </button>
        <p role="status" className={note && !note.ok ? "bad" : undefined}>{note?.text}</p>
        <button type="button" className="cm-back" onClick={onBack}>
          {tr("الرجوع لتسجيل الدخول")}
        </button>
      </div>
    </div>
  );
}

const TONES = ["#0B1120", "#101A30", "#162543", "#1E3258", "#294472", "#38598F", "#4E74AF", "#6D93CC", "#97B5E2", "#C6D8F2", "#EEF3FB"];

/** طبقات ضوء تنفتح من الطرف وحدة ورا وحدة، وتوقف */
export function LightFan() {
  return (
    <svg className="cm-fan" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden>
      {TONES.map((c, i) => {
        const x = -420 + i * 96;
        return <path key={c} d={`M600 0 Q${x} ${330 + i * 7} 600 800 Z`} fill={c} style={{ animationDelay: `${0.08 + i * 0.06}s` }} />;
      })}
    </svg>
  );
}
