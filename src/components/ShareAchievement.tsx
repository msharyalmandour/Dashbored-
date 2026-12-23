import { useEffect, useState } from "react";
import PopCard from "./ui/PopCard";
import { drawAchievement, shareOrDownload } from "../lib/achievementCard";
import { tr } from "../lib/i18n";
import { useAuth } from "../context/AuthContext";
import { useFounderNumber } from "../hooks/useFounderNumber";

/** نافذة بطاقة الإنجاز: معاينة الصورة + «شاركوها» (قائمة المشاركة بالجوال: ستوري/واتساب) أو «حمّلوها».
    الصورة تنرسم أول ما تنفتح النافذة: سفاري يرفض المشاركة لو سبقها انتظار داخل نفس الضغطة. */
export default function ShareAchievement({ title, sub, step, onClose }: { title: string; sub: string; step: number | null; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const { team } = useAuth();
  const refCode = team?.referralCode ?? null;
  const founder = useFounderNumber();

  useEffect(() => {
    let alive = true;
    let made = "";
    void drawAchievement({ title, sub, step, refCode, founder }).then((b) => {
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [title, sub, step, refCode, founder]);

  const act = async () => {
    if (!blob) return;
    const r = await shareOrDownload(blob, undefined, refCode);
    if (r === "downloaded") setNote(tr("نزلت الصورة — حطّوها بالستوري"));
    if (r === "shared") onClose();
  };

  return (
    <PopCard
      onClose={onClose}
      title={tr("شاركوا إنجازكم")}
      text={tr("بدون عنوان بحثكم ولا أسماءكم — الإنجاز بس.")}
      art={<span className="ach-art">{url ? <img src={url} alt={tr("بطاقة الإنجاز: {0}", title)} /> : <span className="sup-skel" />}</span>}
      act="cheer"
      actions={
        <>
          <button type="button" className="pc-go" disabled={!blob} onClick={() => void act()}>{tr("شاركوها")}</button>
          <button
            type="button"
            className="pc-no"
            disabled={!blob}
            onClick={() => {
              if (!blob) return;
              const a = document.createElement("a");
              a.href = url;
              a.download = "wesync-achievement.png";
              a.click();
              setNote(tr("نزلت الصورة — حطّوها بالستوري"));
            }}
          >
            {tr("حمّلوها")}
          </button>
          {note && <p role="status" className="pc-note">{note}</p>}
        </>
      }
    />
  );
}
