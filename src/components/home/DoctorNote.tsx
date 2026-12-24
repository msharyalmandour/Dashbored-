import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PixelPhoto from "../brand/PixelPhoto";
import { formatDateShort } from "../../lib/date";
import { tr } from "../../lib/i18n";
import "../../styles/work27.css";

/** ملاحظة الدكتورة: رسالة على ورقة بيضا، باسمها الحقيقي وكلامها كبير. تختفي لو ما فيه نص */
export default function DoctorNote({ note, name, at }: { note?: string | null; name?: string | null; at?: string | null }) {
  const text = note?.trim();
  if (!text) return null;
  const who = name?.trim() || tr("الدكتورة");
  return (
    <article className="ltr27" data-testid="doctor-note">
      <div className="ltr27-p"><PixelPhoto src="/pic/m3.webp" focus="50% 30%" /></div>
      <div className="ltr27-c">
        <h2 title={who}>{tr("ملاحظة من {0}", who)}{at && <time dateTime={at}>{formatDateShort(at.slice(0, 10))}</time>}</h2>
        <blockquote dir="auto">{text}</blockquote>
        <Link to="/feedback">{tr("افتحوا الملاحظات")}<ArrowLeft size={18} className="ltr:rotate-180" aria-hidden /></Link>
      </div>
    </article>
  );
}
