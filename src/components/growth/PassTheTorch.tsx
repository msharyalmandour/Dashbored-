import { useEffect, useState } from "react";
import PixelWesy from "../brand/PixelWesy";
import { track } from "../../lib/analytics";
import { whatsappUrl } from "../../lib/meetings";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { publicOrigin } from "../../lib/publicUrl";
import { tr } from "../../lib/i18n";
import "../../styles/win.css";

/** «سلّموا الشعلة»: بعد المناقشة، الفريق المتخرج يرسل رابطه للدفعة الجاية — كل دفعة تجيب اللي بعدها.
    نفس كود السفير (my_ambassador_code): الفريق الجديد اللي يبدأ من الرابط ياخذ شهر مجاني، وأنتم كمان. */
export default function PassTheTorch() {
  const { mode } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (mode !== "supabase" || !supabase) return;
    void supabase.rpc("my_ambassador_code").then(({ data }) => setCode(typeof data === "string" ? data : null));
  }, [mode]);
  const link = code ? `${publicOrigin()}/?ref=${code}` : publicOrigin();
  const msg = tr(
    "خلصنا بحث التخرج على Wesync 🎓 كل الفريق والدكتورة بمكان واحد، وويسي رتّب لنا الشغل. إذا بتبدأون بحثكم، ابدأوا من رابطنا وتاخذون شهر مجاني: {0}",
    link,
  );
  return (
    <section className="torch">
      <PixelWesy act="run" size={96} />
      <h2>{tr("سلّموا الشعلة للدفعة الجاية")}</h2>
      <p>{tr("أرسلوا رابطكم لطلاب السنة الثالثة. الفريق اللي يبدأ منه ياخذ شهر مجاني، ومشروعكم يبقى محفوظ عندكم للأبد.")}</p>
      <a href={whatsappUrl(msg)} target="_blank" rel="noopener noreferrer" className="pc-go" onClick={() => track("win_share", { via: "torch", kind: "research" })}>
        {tr("أرسلوها بالواتساب")}
      </a>
    </section>
  );
}
