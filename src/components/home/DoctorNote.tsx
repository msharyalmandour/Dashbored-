import { tr } from "../../lib/i18n";
import "../../styles/home-v2.css";

/** ملاحظة الدكتورة أول بطاقة، باسمها الحقيقي، وتختفي لو ما فيه نص */
export default function DoctorNote({ note, name }: { note?: string | null; name?: string | null }) {
  const text = note?.trim();
  if (!text) return null;
  const who = name?.trim() || tr("الدكتورة");
  return (
    <article className="hm-note" data-testid="doctor-note">
      <h2 title={who}>{tr("ملاحظة من {0}", who)}</h2>
      <p dir="auto" title={text}>{text}</p>
    </article>
  );
}
