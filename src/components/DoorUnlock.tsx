import { useEffect } from "react";
import { syncChime } from "../lib/sound";
import { Link } from "react-router-dom";
import { DOOR_UNLOCKED, type DoorId } from "../lib/doors";
import { tr } from "../lib/i18n";
import { usePopTurn } from "../hooks/usePopTurn";
import { heroFor } from "../data/heroes";
import PopCard from "./ui/PopCard";

/** باب جديد انفتح: كرت من ويسي بعد لحظة انفتاح الباب بالقائمة، «افتحوه» أو «شاركوها» */
const SHOW_AT = 1200;

export default function DoorUnlock({ door, onDone, onGo, onShare }: { door: DoorId; onDone: () => void; onGo?: () => void; onShare?: () => void }) {
  const d = DOOR_UNLOCKED[door];
  const name = d.title.split(/[:：]\s*/).pop() ?? d.title;
  const shown = usePopTurn(true, SHOW_AT);
  useEffect(() => {
    // نبضة اهتزاز وحدة مع نبضة الباب بالقائمة (1100ms)، بس لو المستخدم تفاعل مع الصفحة
    const v = window.setTimeout(() => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(12), 1100);
    return () => window.clearTimeout(v);
  }, [door]);
  useEffect(() => {
    if (shown) syncChime();
  }, [shown]);

  if (!shown) return null;
  return (
    <PopCard
      onClose={onDone}
      kicker={tr("ويسي فتح لكم")}
      title={name}
      text={d.sub}
      photo={heroFor(d.to)?.img}
      focus={heroFor(d.to)?.at}
      act="cheer"
      actions={
        <>
          <Link to={d.to} className="pc-go" onClick={() => (onDone(), onGo?.())}>{tr("افتحوه")}</Link>
          {onShare ? <button type="button" className="pc-no" onClick={() => (onShare(), onDone())}>{tr("شاركوها")}</button> : <button type="button" className="pc-no" onClick={onDone}>{tr("بعدين")}</button>}
        </>
      }
    />
  );
}
