import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { WxBlock, WxKV } from "../components/wx/Wx";
import { askConfirm } from "../components/modals/ConfirmHost";
import { SUPPORT_LINE, openStyleCard } from "../components/wesy/WesyKnows";
import { useAuth } from "../context/AuthContext";
import { useWesyProfile } from "../hooks/useWesyProfile";
import { useTasksData } from "../hooks/useTasksData";
import { useProposal } from "../hooks/useProposal";
import { MOODS, STRENGTHS, STRESSORS, WORK_TIME } from "../lib/wesyStyle";
import { formatDateShort } from "../lib/date";
import { tr } from "../lib/i18n";
import "../styles/wy.css";

/* «وش يعرف ويسي عني» (2026-12-09): كل اللي يعرفه ويسي عنك بمكان واحد — بطاقتك، اللي لاحظه من شغلك، وأسابيعك.
   تقدر توقف الملاحظة أو تمسح كل شي. خاص فيك بس. */

const BUCKETS: { from: number; to: number; label: string }[] = [
  { from: 5, to: 12, label: tr("الصبح") },
  { from: 12, to: 17, label: tr("العصر") },
  { from: 17, to: 21, label: tr("المغرب") },
  { from: 21, to: 29, label: tr("بالليل") },
];
const bucketOf = (h: number) => BUCKETS.find((b) => (h >= b.from && h < b.to) || (h + 24 >= b.from && h + 24 < b.to)) ?? BUCKETS[3];

export default function WesyMe() {
  const { currentUser } = useAuth();
  const w = useWesyProfile();
  const { tasks } = useTasksData();
  const { sections } = useProposal();
  const me = currentUser?.id ?? "";
  const observe = w.profile?.observe !== false;

  // ── ويسي يلاحظ: من شغلك نفسه ──
  const seen = useMemo(() => {
    const mine = tasks.filter((t) => t.assigneeId === me);
    const done = mine.filter((t) => t.status === "done" && t.completedAt);
    const notes: string[] = [];
    if (done.length >= 3) {
      const counts = new Map<string, number>();
      for (const t of done) {
        const b = bucketOf(new Date(t.completedAt!).getHours()).label;
        counts.set(b, (counts.get(b) ?? 0) + 1);
      }
      const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      if (n / done.length >= 0.5) notes.push(tr("أغلب مهامك تخلّصها {0} ({1} من {2}).", top, String(n), String(done.length)));
      const withDue = done.filter((t) => t.dueDate);
      const onTime = withDue.filter((t) => t.completedAt!.slice(0, 10) <= t.dueDate).length;
      const lastDay = withDue.filter((t) => t.completedAt!.slice(0, 10) === t.dueDate).length;
      if (withDue.length >= 3) notes.push(tr("خلّصت {0} من {1} بموعدها.", String(onTime), String(withDue.length)));
      if (withDue.length >= 3 && lastDay / withDue.length >= 0.5) notes.push(tr("نص مهامك أو أكثر تخلص بآخر يوم. لو تبدأ قبلها بيومين يخف الضغط."));
    }
    const late = mine.filter((t) => t.status !== "done" && t.dueDate && t.dueDate < new Date().toISOString().slice(0, 10));
    if (late.length) notes.push(tr("عندك {0} مهام عدّى موعدها — ويسي يقدر يقسمها لخطوات صغيرة.", String(late.length)));
    const idle = sections.filter((s) => s.ownerId === me && s.status === "not-started");
    if (idle.length) notes.push(tr("قسم «{0}» عندك وما بدأ.", idle[0].labelAr));
    return notes;
  }, [tasks, sections, me]);

  const p = w.profile;

  return (
    <div className="wx wy-page">
      <header style={{ padding: "6px 2px 0" }}>
        <span className="wx-kick">
          {tr("ويسي")} <i aria-hidden /> {tr("خاص فيك")}
        </span>
        <h1 style={{ marginTop: 10, fontSize: "clamp(30px,4.4vw,46px)", lineHeight: 1.2 }}>{tr("وش يعرف ويسي عني")}</h1>
        <p style={{ margin: "8px 0 0", maxWidth: "60ch", fontSize: 15, lineHeight: 1.8, color: "#aeb8c9" }}>
          {tr("كل اللي يعرفه ويسي عنك هنا. ما يشوفه القائد ولا الدكتورة — إلا نقاط قوتك، تطلع لفريقك عشان توزيع الشغل.")}
        </p>
      </header>

      <div className="wx-grid" style={{ marginTop: 30 }}>
        <div className="wx-main">
          <WxBlock
            title={tr("بطاقة أسلوبك")}
            sub={tr("اللي قلته لويسي عن نفسك")}
            meta={
              <button type="button" className="wx-link" onClick={openStyleCard}>
                <Pencil size={13} aria-hidden /> {p ? tr("عدّلها") : tr("عبّها")}
              </button>
            }
          >
            <div className="wx-card">
              {!p ? (
                <div className="wy-empty">
                  <p>{tr("ما عبّيت بطاقتك بعد. أربع أسئلة بدقيقة.")}</p>
                  <button type="button" className="wx-btn white" onClick={openStyleCard}>
                    {tr("بطاقة أسلوبك")}
                  </button>
                </div>
              ) : (
                <>
                  <WxKV k={tr("تشتغل أحسن")}>{p.workTime ? WORK_TIME[p.workTime] : "—"}</WxKV>
                  <WxKV k={tr("التذكير")}>{p.reminderStyle === "direct" ? tr("مباشر") : p.reminderStyle === "gentle" ? tr("لطيف") : "—"}</WxKV>
                  <WxKV k={tr("يضغطك")}>{p.stressors.length ? p.stressors.map((s) => STRESSORS[s]).join(tr("، ")) : "—"}</WxKV>
                  <WxKV k={tr("قوتك (يشوفها فريقك)")}>{p.strengths.length ? p.strengths.map((s) => STRENGTHS[s]).join(tr("، ")) : "—"}</WxKV>
                </>
              )}
            </div>
          </WxBlock>

          <WxBlock
            title={tr("ويسي لاحظ")}
            sub={tr("من شغلك نفسه — مواعيد مهامك ومتى تخلّصها")}
            meta={
              p ? (
                <button type="button" className="wx-link" onClick={() => void w.saveProfile({ ...p, observe: !observe })}>
                  {observe ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />} {observe ? tr("وقّف الملاحظة") : tr("شغّل الملاحظة")}
                </button>
              ) : undefined
            }
          >
            <div className="wx-card">
              {!observe ? (
                <p className="wx-muted">{tr("الملاحظة موقفة. ويسي ما يستعمل شي من شغلك ولا من بطاقتك بكلامه معك.")}</p>
              ) : seen.length === 0 ? (
                <p className="wx-muted">{tr("لسا ما فيه كفاية. بعد كم مهمة تخلّصها يبدأ ويسي يلاحظ أسلوبك.")}</p>
              ) : (
                <ul className="wy-seen">
                  {seen.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
          </WxBlock>
        </div>

        <aside className="wx-side">
          <WxBlock title={tr("أسابيعك")} sub={tr("«كيف حالك مع البحث» — آخر الأسابيع")}>
            <div className="wx-card">
              {w.moods.length === 0 ? (
                <p className="wx-muted">{tr("بتطلع هنا أول ما تجاوب بالرئيسية.")}</p>
              ) : (
                <ul className="wy-weeks">
                  {w.moods.slice(0, 8).map((m) => (
                    <li key={m.weekStart}>
                      <span aria-hidden>{MOODS.find((x) => x.v === m.mood)?.face}</span>
                      <span>
                        <b>{tr("أسبوع {0}", formatDateShort(m.weekStart))}</b>
                        {m.note && <small dir="auto">{m.note}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </WxBlock>

          <WxBlock title={tr("لو الضغط كبير")}>
            <div className="wx-card navy">
              <p className="wx-muted" style={{ color: "#fff" }}>
                {tr("ويسي يساعد بالبحث، بس مو بديل عن مختص. الإرشاد الطلابي بجامعتك موجود، وخط الاستشارات النفسية المجاني:")}{" "}
                <a href={`tel:${SUPPORT_LINE}`} dir="ltr" style={{ color: "#8eb4ff" }}>
                  {SUPPORT_LINE}
                </a>
              </p>
            </div>
          </WxBlock>

          <WxBlock title={tr("امسح كل شي")}>
            <div className="wx-card">
              <p className="wx-muted">{tr("يمسح بطاقتك وأسابيعك من ويسينك. شغلك بالبحث ما يتأثر.")}</p>
              <button
                type="button"
                className="wx-btn full"
                style={{ marginTop: 14 }}
                onClick={async () => {
                  const ok = await askConfirm({ title: tr("نمسح كل اللي يعرفه ويسي عنك؟"), sub: tr("البطاقة والأسابيع. ما ترجع."), confirmLabel: tr("امسحها"), cancelLabel: tr("لا"), danger: true });
                  if (ok) await w.forgetAll();
                }}
              >
                <Trash2 size={16} aria-hidden />
                {tr("امسح")}
              </button>
              <Link to="/" className="wx-link" style={{ display: "inline-block", marginTop: 14 }}>
                {tr("ارجع للرئيسية ←")}
              </Link>
            </div>
          </WxBlock>
        </aside>
      </div>
    </div>
  );
}
