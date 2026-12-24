import { useEffect, useState } from "react";
import { GraduationCap, Heart, ImageDown, MessageCircle, UserPlus } from "lucide-react";
import PopCard from "../ui/PopCard";
import { useAuth } from "../../context/AuthContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { drawAchievement, shareOrDownload } from "../../lib/achievementCard";
import { publicBase } from "../../lib/publicUrl";
import { whatsappUrl } from "../../lib/meetings";
import { track } from "../../lib/analytics";
import { WIN_NAME, useWin, winLink, winMessage, winShare, type Win, type WinTo } from "../../lib/winShare";
import { tr } from "../../lib/i18n";
import "../../styles/win.css";

export default function WinCard() {
  const win = useWin();
  return win ? <Card key={win.kind} win={win} /> : null;
}

function Card({ win }: { win: Win }) {
  const { team } = useAuth();
  const { roster, loading } = useTeamRoster();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const { kind, next } = win;
  const code = team?.referralCode ?? null;
  const what = WIN_NAME[kind]();
  const title = tr("خلّصنا {0}", what);

  // الصورة تنرسم من بدري: سفاري يرفض المشاركة لو سبقها انتظار داخل نفس الضغطة
  useEffect(() => {
    let made = "";
    let alive = true;
    void drawAchievement({ title, sub: tr("من بحث تخرجنا"), step: null, refCode: code }).then((b) => {
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    });
    track("win_share", { via: "shown", kind });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [title, code, kind]);

  const hide = () => winShare.hide();
  const link = winLink(kind, code);
  const alone = !loading && !!team && roster.length <= 1;
  const send = (to: WinTo, icon: React.ReactNode, label: string) => (
    <a href={whatsappUrl(winMessage(kind, to, link))} target="_blank" rel="noreferrer" onClick={() => track("win_share", { via: to, kind })}>{icon}{label}</a>
  );
  const story = async () => {
    if (!blob) return;
    const r = await shareOrDownload(blob, undefined, code);
    if (r !== "cancelled") track("win_share", { via: "story", kind });
    if (r === "downloaded") setNote(tr("نزلت الصورة — حطّوها بالستوري"));
  };

  return (
    <PopCard
      onClose={hide}
      title={tr("خلّصتوا {0}!", what)}
      text={tr("فرّحوا أحد معكم. الرسالة جاهزة، وما فيها عنوان بحثكم ولا أسماءكم.")}
      art={<span className="ach-art win-art">{url ? <img src={url} alt={title} /> : <span className="sup-skel" />}</span>}
      act="cheer"
      className="pc-win"
      foot={tr("صاحبكم يبدأ فعليًا من رابطكم؟ أسبوعين هدية لكم وله.")}
      actions={
        <>
          {next && <button type="button" className="pc-go" onClick={() => (hide(), next.go())}>{next.label}</button>}
          {note && <p role="status" className="pc-note">{note}</p>}
        </>
      }
    >
      {alone && (
        <a className="win-mate" href={whatsappUrl(tr("خلّصت {0} ببحثنا، تعالوا نكمله سوا على Wesync: {1}", what, `${publicBase()}#/login?team=${team.id}`))} target="_blank" rel="noreferrer" onClick={() => track("win_share", { via: "teammate", kind })}>
          <UserPlus size={22} aria-hidden /><span><b>{tr("شغّالين لحالكم؟")}</b>{tr("نادوا زميلكم يكمل معكم")}</span>
        </a>
      )}
      <div className="win-to" role="group" aria-label={tr("أرسلوها لمين؟")}>
        {send("friend", <MessageCircle size={22} aria-hidden />, tr("خويّي"))}
        {send("batch", <GraduationCap size={22} aria-hidden />, tr("قروب الدفعة"))}
        {send("family", <Heart size={22} aria-hidden />, tr("أهلي"))}
        <button type="button" disabled={!blob} onClick={() => void story()}><ImageDown size={22} aria-hidden />{tr("الستوري")}</button>
      </div>
    </PopCard>
  );
}
