import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";
import { useRef, useState } from "react";
import { ArrowLeft, BarChart3, BookOpen, ChevronLeft, ChevronRight, FileText, MessageCircle, Mic, PenLine } from "lucide-react";
import { GoogleCalendarLogo, GoogleDriveLogo } from "../ui/BrandLogos";
import { isEn, tr } from "../../lib/i18n";

const ROLES: { act: Act; name: string; text: string; tags: string[]; ask: string }[] = [
  { act: "search", name: tr("باحث"), text: tr("يدوّر لكم دراسات حقيقية عن موضوعكم، ومعها مصادرها."), tags: ["PubMed", "Google Scholar"], ask: tr("ابحث لي عن دراسات عن موضوعنا") },
  { act: "write", name: tr("محرر"), text: tr("تكتبون الفكرة بكلامكم، ويرتبها بلغة أكاديمية."), tags: [tr("المقترح"), tr("الصياغة")], ask: tr("صغ لي فقرة بلغة أكاديمية من كلامي") },
  { act: "think", name: tr("محلل بيانات"), text: tr("ياخذ ردود استبيانكم ويشرح لكم النتيجة بالعربي."), tags: [tr("الاستبيان"), tr("الإحصاء")], ask: tr("اشرح لي نتيجة الإحصاء بالعربي") },
  { act: "wave", name: tr("منسّق الفريق"), text: tr("يجهّز أجندة الاجتماع ويكتب رسالة الدعوة عنكم."), tags: [tr("الاجتماعات"), tr("الرسائل")], ask: tr("جهّز أجندة اجتماعنا الجاي") },
  { act: "coffee", name: tr("مدرّب مناقشة"), text: tr("يسألكم أسئلة اللجنة قبل يوم المناقشة."), tags: [tr("أسئلة اللجنة"), tr("التدريب")], ask: tr("درّبني على المناقشة: اسألني سؤال واحد من أسئلة اللجنة عن بحثنا") },
];
const N = ROLES.length;
const FLOATS = [<BookOpen key="b" />, <GoogleDriveLogo key="d" size={24} />, <PenLine key="p" />, <BarChart3 key="c" />, <GoogleCalendarLogo key="g" size={22} />, <Mic key="m" />, <FileText key="f" />, <MessageCircle key="t" />];

/** «ويسي يصير لكم…» — أدواره بطاقات تتقلّب، وكل بطاقة تفتح ويسي والطلب جاهز */
export default function WesyRoles({ onAsk }: { onAsk: (q: string) => void }) {
  const [on, setOn] = useState(0);
  const x0 = useRef<number | null>(null);
  const swiped = useRef(false);
  const dir = isEn ? 1 : -1; // جهة «التالي» على الشاشة
  const go = (d: number) => setOn((n) => (n + d + N) % N);

  return (
    <section className="wr" aria-labelledby="wr-t">
      <div className="wr-sky" aria-hidden />
      <div className="wr-floats" aria-hidden>
        {FLOATS.map((f, i) => <span key={i}>{f}</span>)}
      </div>
      <h2 id="wr-t">{tr("ويسي يصير لكم")}</h2>
      <div
        className="wr-deck"
        onPointerDown={(e) => { x0.current = e.clientX; swiped.current = false; }}
        onPointerUp={(e) => {
          const dx = x0.current === null ? 0 : e.clientX - x0.current;
          x0.current = null;
          if (Math.abs(dx) < 40) return;
          swiped.current = true;
          go(dx * dir < 0 ? 1 : -1);
        }}
        onPointerCancel={() => { x0.current = null; }}
      >
        {ROLES.map((r, i) => {
          let o = (i - on + N) % N;
          if (o > N / 2) o -= N;
          return (
            <button
              key={r.act}
              type="button"
              className={o === 0 ? "on" : undefined}
              aria-label={o === 0 ? `${r.name}: ${r.ask}` : r.name}
              style={{ "--o": o * dir, "--a": Math.abs(o), zIndex: 5 - Math.abs(o) } as React.CSSProperties}
              onClick={() => {
                if (swiped.current) return void (swiped.current = false);
                if (o === 0) onAsk(r.ask);
                else setOn(i);
              }}
            >
              <span className="wr-pic"><PixelWesy key={o === 0 ? "on" : "off"} act={r.act} rounds={o === 0 ? 3 : 0} /></span>
              <b>{r.name}</b>
              <span className="wr-more">
                <span>{r.text}</span>
                <span className="wr-tags">{r.tags.map((t) => <i key={t}>{t}</i>)}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="wr-nav">
        <button type="button" aria-label={tr("السابق")} onClick={() => go(-1)}>{isEn ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button>
        <span aria-hidden>{ROLES.map((r, i) => <i key={r.act} className={i === on ? "on" : undefined} />)}</span>
        <button type="button" aria-label={tr("التالي")} onClick={() => go(1)}>{isEn ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}</button>
      </div>
      <button type="button" className="wr-go" onClick={() => onAsk(ROLES[on].ask)}>
        {tr("خلّوه يبدأ")}
        <ArrowLeft size={18} aria-hidden />
      </button>
      <p className="sr-only" aria-live="polite">{`${ROLES[on].name}. ${ROLES[on].text}`}</p>
    </section>
  );
}
