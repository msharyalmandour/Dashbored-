import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, GraduationCap, MessageCircle, Plus, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { publicBase } from "../../lib/publicUrl";
import { MAX_TEAM_MEMBERS } from "../../lib/plans";
import { track } from "../../lib/analytics";
import { tr } from "../../lib/i18n";
import "../../styles/invite-slots.css";

/* «ادعوا فريقكم» بتركيب شاشة Feeld «Add photos» (طلب المالك 2026-12-09):
   شبكة خانات — كل عضو بخانة بلونه، والخانات الفاضية «+» تفتح الدعوة (واتساب أو نسخ الرابط)، وتحتها كرت نصيحة.
   الخانة الأخيرة للدكتورة (مجانًا). نفس رابط الدعوة اللي بصفحة الفريق (#/login?team=). بدون وردي ولا بنفسجي. */

const TONES = ["#ff8a24", "#3ed6a0", "#ffc93c", "#8eb4ff", "#5ee0c0"];

export default function InviteSlots({ projectTitle = "", source = "team" }: { projectTitle?: string; source?: string }) {
  const { team, currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = team ? `${publicBase()}#/login?team=${team.id}` : "";
  const msg = projectTitle
    ? tr("انضم لفريق بحثنا «{0}» على Wesync — كل شغل البحث بمكان واحد:\n{1}", projectTitle, link)
    : tr("انضم لفريق بحثنا على Wesync — كل شغل البحث بمكان واحد:\n{0}", link);

  const members = [...roster].sort((a, b) => Number(b.id === currentUser?.id) - Number(a.id === currentUser?.id)).slice(0, MAX_TEAM_MEMBERS);
  const empty = Math.max(0, MAX_TEAM_MEMBERS - members.length);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      track("invite_slot", { via: "copy", source });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // المتصفح منع النسخ
    }
  };

  return (
    <div className="is">
      <div className="is-grid" role="list" aria-label={tr("خانات الفريق")}>
        {members.map((m, i) => (
          <div key={m.id} role="listitem" className="is-slot filled" style={{ ["--c" as string]: TONES[i % TONES.length] }}>
            <span className="ini" aria-hidden>
              {m.initials || m.name.charAt(0)}
            </span>
            <span className="nm">{m.id === currentUser?.id ? tr("أنت") : m.name.split(" ")[0]}</span>
            {m.role === "leader" && <span className="lead">{tr("القائد")}</span>}
          </div>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <button
            key={`e${i}`}
            type="button"
            role="listitem"
            className={`is-slot empty${i === 0 ? " next" : ""}`}
            onClick={() => {
              setSheet(true);
              track("invite_slot", { via: "open", source });
            }}
            aria-label={tr("ادعوا عضو")}
            disabled={!link}
          >
            <Plus size={i === 0 ? 26 : 22} aria-hidden />
          </button>
        ))}
        <Link to="/team" className="is-slot sup" role="listitem">
          <GraduationCap size={24} aria-hidden />
          <span className="nm">{tr("الدكتورة")}</span>
          <span className="lead">{tr("مجانًا")}</span>
        </Link>
      </div>

      <p className="is-tip">
        {tr("الفريق حتى {0} أعضاء، وكل واحد يشوف مهامه ومواعيده وخطوته الجاية. الدكتورة تتابعكم من لوحتها مجانًا وما تنحسب بالسعر.", String(MAX_TEAM_MEMBERS))}
      </p>

      {sheet && (
        <div className="is-sheet" role="dialog" aria-modal="true" aria-label={tr("ادعوا عضو")}>
          <button type="button" className="is-shade" aria-label={tr("سكّروا")} onClick={() => setSheet(false)} />
          <div className="is-panel">
            <div className="is-ph">
              <b>{tr("ادعوا زميلكم")}</b>
              <button type="button" onClick={() => setSheet(false)} aria-label={tr("سكّروا")}>
                <X size={18} aria-hidden />
              </button>
            </div>
            <p>{tr("يدخل من الرابط ويسجّل، وينضم لفريقكم على طول.")}</p>
            <a className="is-wa" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" onClick={() => track("invite_slot", { via: "whatsapp", source })}>
              <MessageCircle size={20} aria-hidden />
              {tr("أرسلوه بالواتساب")}
            </a>
            <button type="button" className="is-copy" onClick={copy}>
              <span dir="ltr">{link.replace(/^https?:\/\//, "")}</span>
              <b>
                {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                {copied ? tr("تم النسخ") : tr("انسخوا")}
              </b>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
