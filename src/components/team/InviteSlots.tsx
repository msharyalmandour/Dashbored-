import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, GraduationCap, Link2, MessageCircle, Plus, Share2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { CharacterSvg } from "../ui/Avatar";
import { parseCharacter, type AvatarCharacter } from "../../lib/avatarCharacter";
import { publicBase } from "../../lib/publicUrl";
import { MAX_TEAM_MEMBERS } from "../../lib/plans";
import { track } from "../../lib/analytics";
import { supervisorInviteMessage, supervisorLink } from "../../lib/meetings";
import { publicOrigin } from "../../lib/publicUrl";
import { tr } from "../../lib/i18n";
import type { TeamMember } from "../../data/types";
import "../../styles/invite-slots.css";

/* «ادعوا فريقكم» بتركيب شاشة Feeld «Add photos» (طلب المالك 2026-12-09):
   شبكة خانات — كل عضو بشخصيته الكرتونية البسيطة (MINIMALIST CARTOON) على لونه، والخانات الفاضية «+» تفتح ورقة الدعوة.
   الخانة الأخيرة للدكتورة (مجانًا). نفس رابط الدعوة اللي بصفحة الفريق (#/login?team=). بدون وردي ولا بنفسجي. */

const TONES = ["#EFEDE6", "#6585FF", "#D4D4D8", "#6585FF", "#6585FF"];

/** شخصية العضو: اللي اختارها بنفسه، وإلا الافتراضية — والبنت بدون اختيار تطلع بحجاب */
function characterOf(m: TeamMember): AvatarCharacter {
  const c = parseCharacter(m.avatar, m.name);
  return !m.avatar && m.gender === "female" ? { ...c, piece: "hijab" } : c;
}

export default function InviteSlots({ projectTitle = "", source = "team" }: { projectTitle?: string; source?: string }) {
  const { team, currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const [sheet, setSheet] = useState<null | "team" | "supervisor">(null);
  const [copied, setCopied] = useState(false);
  const link = team ? `${publicBase()}#/login?team=${team.id}` : "";
  const supLink = team?.shareToken ? supervisorLink(publicOrigin(), team.shareToken) : "";
  const supMsg = supLink ? supervisorInviteMessage(supLink, projectTitle || undefined) : "";
  const msg = projectTitle
    ? tr("انضم لفريق بحثنا «{0}» على Wesync — كل شغل البحث بمكان واحد:\n{1}", projectTitle, link)
    : tr("انضم لفريق بحثنا على Wesync — كل شغل البحث بمكان واحد:\n{0}", link);

  const members = [...roster].sort((a, b) => Number(b.id === currentUser?.id) - Number(a.id === currentUser?.id)).slice(0, MAX_TEAM_MEMBERS);
  const empty = Math.max(0, MAX_TEAM_MEMBERS - members.length);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const isSup = sheet === "supervisor";
  const activeLink = isSup ? supLink : link;
  const activeMsg = isSup ? supMsg : msg;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(activeLink);
      setCopied(true);
      track("invite_slot", { via: "copy", source, kind: sheet ?? "team" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // المتصفح منع النسخ
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "Wesync", text: activeMsg });
      track("invite_slot", { via: "share", source, kind: sheet ?? "team" });
    } catch {
      // سكّروا المشاركة
    }
  };

  return (
    <div className="is">
      <div className="is-grid" role="list" aria-label={tr("خانات الفريق")}>
        {members.map((m, i) => (
          <figure key={m.id} role="listitem" className="is-cell">
            <div className="is-slot filled" style={{ ["--c" as string]: TONES[i % TONES.length], animationDelay: `${i * 0.06}s` }}>
              <span className="art" aria-hidden>
                <CharacterSvg character={characterOf(m)} size="100%" bare />
              </span>
              {m.role === "leader" && <span className="lead">{tr("القائد")}</span>}
            </div>
            <figcaption title={m.name}>{m.id === currentUser?.id ? tr("أنت") : m.name.split(" ")[0]}</figcaption>
          </figure>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <figure key={`e${i}`} role="listitem" className="is-cell">
          <button
            type="button"
            className={`is-slot empty${i === 0 ? " next" : ""}`}
            onClick={() => {
              setSheet("team");
              track("invite_slot", { via: "open", source });
            }}
            aria-label={tr("ادعوا عضو")}
            disabled={!link}
          >
            <Plus size={i === 0 ? 26 : 22} aria-hidden />
          </button>
            <figcaption className="dim">{i === 0 ? tr("ادعوا") : "\u00a0"}</figcaption>
          </figure>
        ))}
        <figure role="listitem" className="is-cell">
          <button
            type="button"
            className="is-slot sup"
            aria-label={tr("رابط المشرفة — مجانًا وبدون حساب")}
            onClick={() => {
              setSheet("supervisor");
              track("invite_slot", { via: "open_supervisor", source });
            }}
          >
            <GraduationCap size={28} aria-hidden />
            <span className="lead">{tr("مجانًا")}</span>
          </button>
          <figcaption>{tr("المشرفة")}</figcaption>
        </figure>
      </div>

      <p className="is-tip">
        {tr("اضغطوا خانة فاضية لدعوة زميل (حتى {0} أعضاء)، وخانة المشرفة لرابطها الخاص — مجانًا وبدون حساب وما تنحسب بالسعر.", String(MAX_TEAM_MEMBERS))}
      </p>

      {sheet && (
        <div className="is-sheet" role="dialog" aria-modal="true" aria-labelledby="is-h">
          <button type="button" className="is-shade" aria-label={tr("سكّروا")} onClick={() => setSheet(null)} />
          <div className="is-panel">
            <span className="is-grab" aria-hidden />
            {/* مين بالفريق + الخانة الجاية (مثل «Invite friends» بسبوتيفاي) */}
            <div className="is-stack" aria-hidden>
              {members.slice(0, 3).map((m, i) => (
                <span key={m.id} className="av" style={{ ["--c" as string]: TONES[i % TONES.length] }}>
                  <CharacterSvg character={characterOf(m)} size="100%" bare />
                </span>
              ))}
              <span className="av plus">
                <Plus size={26} />
              </span>
            </div>
            <h3 id="is-h">{isSup ? tr("رابط المشرفة") : tr("ادعوا زميلكم")}</h3>
            <p>
              {isSup
                ? tr("رابط خاص بالمشرفة بس: تشوف تقدّمكم وتعتمد المحاضر وتجاوب على أسئلتكم — بدون حساب وبدون ما تنحسب من الفريق. لا ترسلونه لأحد غيرها.")
                : team?.name
                  ? tr("يدخل من الرابط ويسجّل، وينضم لفريق «{0}» على طول.", team.name)
                  : tr("يدخل من الرابط ويسجّل، وينضم لفريقكم على طول.")}
            </p>

            {isSup && !supLink ? (
              <p>
                {tr("رابط المشرفة ما جهز بعد بحسابكم.")} <Link to="/team">{tr("افتحوا صفحة الفريق")}</Link>
              </p>
            ) : (
            <div className="is-opts">
              <a className="is-opt main" href={`https://wa.me/?text=${encodeURIComponent(activeMsg)}`} target="_blank" rel="noreferrer" onClick={() => track("invite_slot", { via: "whatsapp", source, kind: sheet })}>
                <i aria-hidden>
                  <MessageCircle size={20} />
                </i>
                <span>
                  <b>{tr("واتساب")}</b>
                  <small>{isSup ? tr("رسالة مهذبة جاهزة تشرح لها الرابط") : tr("رسالة جاهزة فيها الرابط")}</small>
                </span>
                <ChevronLeft size={18} className="go" aria-hidden />
              </a>
              <button type="button" className={`is-opt${copied ? " done" : ""}`} onClick={copy}>
                <i aria-hidden>{copied ? <Check size={20} /> : <Link2 size={20} />}</i>
                <span>
                  <b>{copied ? tr("تم النسخ") : tr("انسخوا الرابط")}</b>
                  <small dir="ltr">{activeLink.replace(/^https?:\/\//, "")}</small>
                </span>
              </button>
              {canShare && (
                <button type="button" className="is-opt" onClick={share}>
                  <i aria-hidden>
                    <Share2 size={20} />
                  </i>
                  <span>
                    <b>{tr("مشاركة…")}</b>
                    <small>{tr("تيليقرام، رسائل، إيميل")}</small>
                  </span>
                  <ChevronLeft size={18} className="go" aria-hidden />
                </button>
              )}
            </div>
            )}
            <button type="button" className="is-done" onClick={() => setSheet(null)}>
              {tr("تم")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
