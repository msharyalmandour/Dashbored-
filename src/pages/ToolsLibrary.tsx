import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { HNum, HeroActs, HeroData } from "../components/hero/HeroData";
import { Art } from "../components/kit/Kit";
import { Segmented } from "../components/ui/page";
import { WSpin } from "../components/brand/WLogo";
import { useValidatedTools } from "../hooks/useValidatedTools";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";

/** مكتبة أدوات القياس المشتركة — تتراكم من عمليات «أدوات القياس» بويسي للبحث لما أي فريق يحفظ أداة.
    كل أداة مربوطة بدراستها الأصلية؛ تحقّقوا دايمًا من الدراسة والإذن قبل الاستخدام. */
export default function ToolsLibrary() {
  const { tools, loading } = useValidatedTools();
  const [q, setQ] = useState("");
  const [arabicOnly, setArabicOnly] = useState(false);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return tools.filter(
      (x) =>
        (!arabicOnly || x.isArabic) &&
        (!t || [x.toolName, x.measures, x.population, x.languages].some((f) => f.toLowerCase().includes(t))),
    );
  }, [tools, q, arabicOnly]);

  const empty = (art: string, title: string, desc: string, go?: boolean) => (
    <div className="tl-e">
      <Art name={art} />
      <h2>{title}</h2>
      <p>{desc}</p>
      {go && <Link to="/research-search?tab=studies" className="hbtn">{tr("دوّروا أداة جديدة")}</Link>}
    </div>
  );

  return (
    <div className="sk">
      <HeroData>
        <HNum n={tools.length} label={tr("أداة بالمكتبة")} />
        <HNum n={tools.filter((t) => t.isArabic).length} label={tr("فيها نسخة عربية")} />
      </HeroData>
      <HeroActs><Link to="/research-search?tab=studies" className="hbtn">{tr("دوّروا أداة جديدة")}</Link></HeroActs>

      <label className="tl-s">
        <Search size={22} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا: الاحتراق، الرضا، الألم...")} aria-label={tr("ابحثوا في الأدوات")} />
      </label>
      <Segmented items={[{ id: "all", label: tr("كل الأدوات") }, { id: "ar", label: tr("فيها نسخة عربية") }]} value={arabicOnly ? "ar" : "all"} onChange={(v) => setArabicOnly(v === "ar")} className="justify-self-start" />

      {loading ? (
        <div className="tl-e"><WSpin size={40} /></div>
      ) : !isSupabaseConfigured ? (
        empty("ruler", tr("متاحة بالوضع الحقيقي فقط"), tr("المكتبة مشتركة بين الفرق وتتطلب حساب فريق."))
      ) : shown.length === 0 ? (
        tools.length === 0 ? empty("ruler", tr("المكتبة فاضية لسا"), tr("كونوا أول من يضيف: دوّروا أداة بويسي للبحث واضغطوا «احفظوها بالمكتبة»."), true) : empty("lens", tr("ما فيه نتائج"), tr("جرّبوا كلمة ثانية أو ألغوا فلتر العربي."))
      ) : (
        <div className="tl-g sk">
          {shown.map((t) => (
            <article key={t.id} className="tl-c">
              <h3 dir="auto">{t.toolName}</h3>
              {t.measures && <p dir="auto">{t.measures}</p>}
              <div className="tl-k">
                {[
                  [tr("الفقرات"), t.items],
                  [tr("الثبات"), t.reliability],
                  [tr("اللغات"), t.languages],
                  [tr("الفئة"), t.population],
                ].map(([label, value]) => (
                  <div key={label}><small>{label}</small><b dir="auto">{value || tr("غير مذكور")}</b></div>
                ))}
              </div>
              {t.sourceUrl && <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="hbtn soft"><ExternalLink size={17} aria-hidden />{tr("الدراسة الأصلية")}{t.year ? ` · ${t.year}` : ""}</a>}
            </article>
          ))}
        </div>
      )}
      <p className="fine">{tr("المعلومات مستخرجة آليًا من ملخصات الدراسات وقد تحتوي أخطاء — تحقّقوا من الدراسة الأصلية وخذوا إذن صاحب الأداة قبل استخدامها.")}</p>
    </div>
  );
}
