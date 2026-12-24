import PopCard from "../ui/PopCard";
import { tr } from "../../lib/i18n";

/** خلّصوا آخر مهمة عليهم */
export default function AllDone({ onClose }: { onClose: () => void }) {
  return (
    <PopCard
      onClose={onClose}
      title={tr("خلّصتوا كل مهامكم")}
      text={tr("ما باقي عليكم شي الحين.")}
      photo="/pic/t2.webp"
      focus="50% 15%"
      act="cheer"
      actions={<button type="button" className="pc-go" onClick={onClose}>{tr("تمام")}</button>}
    />
  );
}
