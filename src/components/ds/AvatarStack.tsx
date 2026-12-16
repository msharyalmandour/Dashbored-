import { tr } from "../../lib/i18n";
import { initialsOf } from "./format";

/* صور الأعضاء فوق بعض (مين على هالمرحلة). بالكثير max يطلع، والباقي «+٣». الأحرف الأولى بدل الصورة لو ما فيه. */

export interface StackPerson {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export default function AvatarStack({ people, max = 4, size = 32 }: { people: StackPerson[]; max?: number; size?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="ds-stack" role="group" aria-label={people.map((p) => p.name).join("، ")} style={{ ["--ds-av" as string]: `${size}px` }}>
      {shown.map((p) =>
        p.avatarUrl ? (
          <img key={p.id} className="ds-stack__av" src={p.avatarUrl} alt="" />
        ) : (
          <span key={p.id} className="ds-stack__av" aria-hidden="true">
            {initialsOf(p.name)}
          </span>
        ),
      )}
      {rest > 0 && (
        <span className="ds-stack__av ds-stack__more" aria-label={tr("و{0} غيرهم", rest)}>
          +{rest}
        </span>
      )}
    </div>
  );
}
