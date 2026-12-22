import { Art } from "../components/kit/Kit";
import { HNum, HeroData } from "../components/hero/HeroData";
import { useMemo, useState, type CSSProperties } from "react";
import { BookA, Search } from "lucide-react";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import { glossary, type GlossaryEntry } from "../data/glossary";
import { tr } from "../lib/i18n";

const groups: GlossaryEntry["group"][] = ["الإحصاء", "التصميم والعينة", "الأدوات والقياس", "الأدبيات", "الأخلاقيات"];

const GROUP_ART: Record<GlossaryEntry["group"], string> = { "الإحصاء": "bars", "التصميم والعينة": "jar", "الأدوات والقياس": "ruler", "الأدبيات": "book", "الأخلاقيات": "stamp" };

export default function Glossary() {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<GlossaryEntry["group"] | "all">("all");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return glossary.filter(
      (g) => (group === "all" || g.group === group) && (!t || `${g.ar} ${g.term} ${g.def}`.toLowerCase().includes(t)),
    );
  }, [q, group]);

  return (
    <div className="gl">
      <HeroData>
        <HNum n={glossary.length} label={tr("مصطلح")} />
        <HNum n={groups.length} label={tr("أقسام")} />
      </HeroData>
      <label className="gl-q">
        <Search size={22} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr("ابحثوا بالقاموس")} placeholder={tr("p-value، الثبات، العينة…")} />
      </label>
      <div className="gl-g" role="group" aria-label={tr("الأقسام")}>
        {(["all", ...groups] as const).map((gr) => (
          <button key={gr} type="button" aria-pressed={group === gr} onClick={() => setGroup(gr)}>{gr === "all" ? tr("الكل") : tr(gr)}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <Card>
          <EmptyState icon={BookA} title={tr("ما لقينا المصطلح")} desc={tr("جرّبوا كلمة ثانية.")} />
        </Card>
      ) : (
        <div className="gl-l">
          {shown.map((g, i) => (
            <details key={g.id} style={{ "--i": Math.min(i, 10) } as CSSProperties} open={shown.length < 4 || undefined}>
              <summary><Art name={GROUP_ART[g.group]} /><span><b>{g.ar}</b><small dir="ltr">{g.term}</small></span></summary>
              <p>{g.def}</p>
              {g.example && <p className="gl-ex">{g.example}</p>}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
