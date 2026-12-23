import { useState, type ReactNode } from "react";
import { BookOpen, CheckCircle2, FileText, Lock, Upload } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isEn, tr } from "../lib/i18n";
import LangToggle from "../components/ui/LangToggle";
import { setUiV2, useUiV2 } from "../lib/uiFlag";
import WLogo from "../components/brand/WLogo";
import BrandLoader from "../components/brand/BrandLoader";
import {
  AvatarStack,
  Badge,
  Button,
  Card,
  Checklist,
  EmptyState,
  NextStepCard,
  RequirementCard,
  Sheet,
  Skeleton,
  StageHeader,
  Tabs,
  Toast,
  WesyPanel,
  type ChecklistItem,
} from "../components/ds";

/* صفحة المراجعة الحية لنظام التصميم (المرحلة ٥): كل المكوّنات بحالاتها، مع تبديل اتجاه (RTL/LTR) واللغة.
   للمشرف العام بس. البيانات هنا أمثلة للعرض، مو بيانات فريق. */

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="dsg-sec">
      <h2 className="dsg-sec__title">{title}</h2>
      {note && <p className="dsg-sec__note">{note}</p>}
      <div className="dsg-sec__body">{children}</div>
    </section>
  );
}

const SWATCHES: [string, string, string][] = [
  ["--wx-black", "#050608", "الأسود"],
  ["--wx-blue", "#2F6BFF", "أزرق ويسنك"],
  ["--wx-blue-text", "#5B9DFF", "أزرق النص على الأسود"],
  ["--wx-cream", "#EFEDE6", "الكريمي"],
  ["--wx-white", "#FFFFFF", "الأبيض"],
  ["--ds-surface", "#141416", "سطح"],
  ["--ds-surface-2", "#1C1C1F", "سطح ثاني"],
  ["--wx-grey-400", "#A1A1AA", "نص ثانوي"],
];

export default function DesignSystem() {
  const { isSuperAdmin, loading } = useAuth();
  const [dir, setDir] = useState<"rtl" | "ltr">(isEn ? "ltr" : "rtl");
  const [tab, setTab] = useState("req");
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wesyOpen, setWesyOpen] = useState(true);
  const uiV2 = useUiV2();
  const [items, setItems] = useState<ChecklistItem[]>([
    { id: "a", label: tr("صياغة مشكلة البحث"), done: true, owner: "سارة" },
    { id: "b", label: tr("أهداف البحث وأسئلته"), done: false, owner: "فهد", hint: tr("المصدر: الروبرك، صفحة ٤") },
    { id: "c", label: tr("مراجعة المشرفة"), done: false },
  ]);

  if (loading) return <BrandLoader status={tr("لحظات ونكون جاهزين")} fixed={false} />;
  if (!isSuperAdmin)
    return (
      <div className="dsg" dir={dir}>
        <EmptyState icon={Lock} title={tr("هالصفحة للمشرف العام بس")} why={tr("صفحة مراجعة نظام التصميم، يشوفها مالك المنصة.")} />
      </div>
    );

  const people = [
    { id: "1", name: "سارة العلي" },
    { id: "2", name: "فهد الحربي" },
    { id: "3", name: "نورة سعد" },
    { id: "4", name: "عبدالله" },
    { id: "5", name: "ريم" },
    { id: "6", name: "خالد" },
  ];

  return (
    <div className="dsg" dir={dir}>
      <header className="dsg-top">
        <WLogo tone="bare" size={40} label="Wesync" />
        <div className="dsg-top__text">
          <h1 className="ds-display">{tr("نظام التصميم")}</h1>
          <p className="dsg-sec__note">{tr("كل مكوّن بحالاته. أي شاشة جديدة تنبني من هنا بس.")}</p>
        </div>
        <div className="dsg-top__tools">
          <Tabs
            label={tr("اتجاه الصفحة")}
            tabs={[
              { id: "rtl", label: "RTL" },
              { id: "ltr", label: "LTR" },
            ]}
            value={dir}
            onChange={(v) => setDir(v as "rtl" | "ltr")}
          />
          <LangToggle />
        </div>
      </header>

      <Section title={tr("الواجهة الجديدة (ui_v2)")} note={tr("الأماكن الأربعة وزر WE ولوحة ويسي. تشتغل على هالجهاز بس، والموقع للطلاب يظل نفسه لين تشغّلونها للكل.")}>
        <div className="dsg-row">
          <Button variant={uiV2 ? "secondary" : "primary"} onClick={() => setUiV2(!uiV2)}>
            {uiV2 ? tr("رجّع الواجهة الحالية") : tr("جرّب الواجهة الجديدة")}
          </Button>
          <Badge solid={uiV2}>{uiV2 ? tr("الجديدة شغّالة") : tr("الحالية")}</Badge>
        </div>
      </Section>

      <Section title={tr("الألوان")} note={tr("المسموح: أسود على التدرّج، أسود على الأزرق، أزرق على الأسود، أسود على الكريمي، أبيض على الأسود. ممنوع أزرق على كريمي.")}>
        <div className="dsg-swatches">
          <div className="dsg-swatch dsg-swatch--grad">
            <b>{tr("تدرّج ويسنك")}</b>
            <code>--wx-grad</code>
          </div>
          {SWATCHES.map(([v, hex, name]) => (
            <div key={v} className="dsg-swatch" style={{ background: `var(${v})` }}>
              <b>{tr(name)}</b>
              <code>
                {v} · {hex}
              </code>
            </div>
          ))}
        </div>
      </Section>

      <Section title={tr("الخط")} note="Alyamama · IBM Plex Sans Arabic · Instrument Sans">
        <p className="ds-display">{dir === "rtl" ? "صرتوا على نفس الإيقاع" : "Research, in sync"}</p>
        <p className="dsg-type-l">{tr("عنوان صغير ٢٠")}</p>
        <p className="dsg-type-m">{tr("نص أساسي ١٦: ارفعوا الروبرك، وويسي يطلع لكم الخطة.")}</p>
        <p className="dsg-type-s">{tr("نص ثانوي ١٤ وتسمية ١٢")}</p>
      </Section>

      <Section title={tr("الأزرار")} note={tr("زر أساسي واحد بكل شاشة. الباقي ثانوي أو هادي.")}>
        <div className="dsg-row">
          <Button>{tr("ابدأ")}</Button>
          <Button variant="secondary">{tr("ثانوي")}</Button>
          <Button variant="quiet">{tr("هادي")}</Button>
          <Button loading={busy} onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1600); }}>
            {tr("جرّب التحميل")}
          </Button>
          <Button disabled>{tr("معطّل")}</Button>
          <Button size="s" variant="secondary" icon={<Upload size={16} />}>
            {tr("ارفع ملف")}
          </Button>
        </div>
        <div className="dsg-grad">
          <Button onGradient>{tr("أساسي على التدرّج")}</Button>
        </div>
      </Section>

      <Section title={tr("صفحة المرحلة")} note={tr("رأس المرحلة، الخطوة الجاية، والقائمة (A5).")}>
        <StageHeader
          step={tr("المرحلة ٢ من ٩")}
          name={tr("الفكرة والمشكلة والأهداف")}
          why={tr("هنا تحددون وش بتبحثون وليش. كل الفصول الجاية تبني عليه.")}
          due={{ date: "٢٠ يناير", kind: "suggested" }}
          readiness={40}
        />
        <NextStepCard
          title={tr("اكتبوا مشكلة البحث بثلاث جمل")}
          sentence={tr("ويسي جهّز لكم بداية من الروبرك. عدّلوها وخلّصوها.")}
          action={tr("ابدأ")}
          meta={tr("١٥ دقيقة · سارة")}
          onAction={() => setSheet(true)}
        />
        <Checklist
          label={tr("متطلبات المرحلة")}
          items={items}
          onToggle={(id, done) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, done } : x)))}
        />
        <div className="dsg-row">
          <StageHeader name={tr("جمع البيانات")} why={tr("بدون موافقة أخلاقية ما نبدأ.")} due={{ date: "٣ مارس", kind: "official" }} readiness={null} />
        </div>
      </Section>

      <Section title={tr("كروت المتطلبات")} note={tr("الوزن يطلع بس إذا مذكور بالمصدر. اضغط الكرت يفتح الورقة.")}>
        <Tabs
          label={tr("عرض المتطلبات")}
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "req", label: tr("المتطلبات") },
            { id: "mine", label: tr("حقي") },
            { id: "review", label: tr("للمراجعة") },
            { id: "done", label: tr("خلصت") },
          ]}
        />
        <div className="dsg-cards">
          <RequirementCard
            onOpen={() => setSheet(true)}
            req={{ title: tr("صياغة مشكلة البحث"), chapter: tr("الفصل الأول"), status: "in_progress", due: { date: "١٢ يناير", kind: "official" }, priority: "high", weight: { value: 10, type: "percentage" }, completion: 60, assignee: "سارة" }}
          />
          <RequirementCard
            onOpen={() => setSheet(true)}
            req={{ title: tr("الإطار النظري"), chapter: tr("الفصل الثاني"), status: "not_started", due: { date: "٢ فبراير", kind: "suggested" }, priority: "medium", weight: null, completion: 0 }}
          />
          <RequirementCard
            req={{ title: tr("نموذج الموافقة"), chapter: tr("الأخلاقيات"), status: "approved_by_reviewer", weight: { value: 5, type: "marks" }, completion: 100, assignee: "فهد" }}
          />
        </div>
      </Section>

      <Section title={tr("الحالات")} note={tr("ما فيه طريق مسدود: الحالة الفاضية تقول وش المكان وتعطي خطوة وحدة.")}>
        <div className="dsg-cards">
          <Card>
            <EmptyState icon={BookOpen} title={tr("ما فيه دراسات للحين")} why={tr("المكتبة تجمع الدراسات اللي يلقاها الفريق.")} action={tr("ابحث عن دراسة")} onAction={() => undefined} />
          </Card>
          <Card>
            <Skeleton block lines={3} />
          </Card>
          <Card>
            <div className="dsg-col">
              <Toast icon={CheckCircle2} title={tr("انحفظ")} desc={tr("المسودة محفوظة تلقائيًا")} />
              <Toast icon={FileText} title={tr("انحذف الملف")} undo={() => undefined} />
              <div className="dsg-row">
                <Badge>{tr("جديد")}</Badge>
                <Badge>{tr("قريباً")}</Badge>
                <Badge solid>{tr("قيد الإعداد")}</Badge>
              </div>
            </div>
          </Card>
        </div>
      </Section>

      <Section title={tr("الفريق والشعار والتحميل")}>
        <div className="dsg-row">
          <AvatarStack people={people} />
          <WLogo size={48} />
          <WLogo tone="bare" size={60} />
          <WLogo tone="bare" size={20} />
          <WLogo tone="bare" size={60} state="loading" />
        </div>
        <div className="dsg-loader">
          <BrandLoader status={tr("ويسي يقرأ الروبرك…")} fixed={false} />
        </div>
      </Section>

      <Section title={tr("لوحة ويسي")} note={tr("على الكمبيوتر لوحة جانبية تنطوي. المرحلة ٦ تركّبها بكل صفحة.")}>
        <div className="dsg-wesy">
          <WesyPanel open={wesyOpen} onToggle={() => setWesyOpen((v) => !v)} onExpand={() => undefined} hint={tr("أنتم بمرحلة الفكرة. الخطوة الجاية: مشكلة البحث بثلاث جمل.")}>
            <Button variant="secondary" block>
              {tr("ساعدني أكتبها")}
            </Button>
          </WesyPanel>
        </div>
      </Section>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title={tr("صياغة مشكلة البحث")}
        footer={
          <>
            <Button variant="quiet" onClick={() => setSheet(false)}>
              {tr("بعدين")}
            </Button>
            <Button onClick={() => setSheet(false)}>{tr("خلصت")}</Button>
          </>
        }
      >
        <p>{tr("المطلوب: وصف المشكلة وسياقها بثلاث جمل واضحة.")}</p>
        <p className="dsg-sec__note">{tr("المصدر: الروبرك، صفحة ٤ · متطلب رسمي من الجامعة")}</p>
      </Sheet>
    </div>
  );
}
