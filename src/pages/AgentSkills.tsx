import WMark from "../components/brand/WMark";
import { useState } from "react";
import { Copy, Download, Layers, PenLine } from "lucide-react";
import { WSpin } from "../components/brand/WLogo";
import { useToast } from "../context/ToastContext";
import { buildThemes, draftDiscussion, type DiscussionDraft, type ThemesResult } from "../hooks/useProjectAgent";
import { tr } from "../lib/i18n";
import "../styles/skills.css";

/* مهارات ويسي (2026-12-08): شغل أكبر من سؤال وجواب.
   - ثيمات الدراسات: يرتّب مكتبة الأدلة ثيمات لمراجعة الأدبيات (اتفاق، تعارض، فجوة) — من دراساتكم بس
   - مسودة المناقشة: من نتائجكم ومكتبتكم، والاستشهادات من المكتبة بس — مسودة تعيدون صياغتها بأسلوبكم
   السيرفر: project-agent (themes / discussion) — الحدود الشهرية والقفل هناك. */

type Tool = "themes" | "discussion";

function themesText(t: ThemesResult): string {
  const lines: string[] = [];
  t.list.forEach((x, i) => {
    lines.push(`${i + 1}. ${x.name}`, x.summary, `${tr("اتفاق:")} ${x.agree}`, `${tr("تعارض:")} ${x.disagree}`, `${tr("فجوة:")} ${x.gap}`);
    x.studies.forEach((s) => lines.push(`   - ${s.title} ${s.cite}`));
    lines.push("");
  });
  if (t.overallGap) lines.push(tr("الفجوة البحثية:"), t.overallGap);
  return lines.join("\n");
}

function discussionText(d: DiscussionDraft): string {
  const out: string[] = ["Discussion", ""];
  d.sections.forEach((s) => out.push(s.heading, ...s.paragraphs, ""));
  if (d.limitations.length) out.push("Limitations", ...d.limitations.map((x) => `- ${x}`), "");
  if (d.implications.length) out.push("Implications", ...d.implications.map((x) => `- ${x}`), "");
  if (d.conclusion) out.push("Conclusion", d.conclusion, "");
  if (d.references.length) out.push("References", ...d.references, "");
  return out.join("\n");
}

export default function AgentSkills() {
  const { showToast } = useToast();
  const [tool, setTool] = useState<Tool>("themes");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [themes, setThemes] = useState<ThemesResult | null>(null);
  const [results, setResults] = useState("");
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [draft, setDraft] = useState<DiscussionDraft | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ title: tr("انسخ ✓"), icon: Copy, tone: "brand" });
    } catch {
      setErr(tr("ما قدرنا ننسخ — ظلّلوا النص وانسخوه."));
    }
  };
  const download = (name: string, text: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runThemes = async () => {
    setBusy(true);
    setErr(null);
    const r = await buildThemes();
    setBusy(false);
    if (r.message) return setErr(r.message);
    if (r.data) setThemes(r.data);
  };
  const runDiscussion = async () => {
    setBusy(true);
    setErr(null);
    const r = await draftDiscussion(results, lang);
    setBusy(false);
    if (r.message) return setErr(r.message);
    if (r.data) setDraft(r.data);
  };

  return (
    <div className="skl">
      <div className="skl-head">
        <span className="skl-kick">{tr("ويسي")}</span>
        <h1>{tr("مهارات ويسي")}</h1>
        <p>{tr("شغل كبير يختصر عليكم أيام: يرتّب دراساتكم ثيمات، ويجهّز لكم مسودة المناقشة من نتائجكم. كل استشهاد من مكتبتكم، وما يخترع أرقام.")}</p>
      </div>

      <div className="skl-tools" role="tablist" aria-label={tr("المهارات")}>
        <button type="button" role="tab" aria-selected={tool === "themes"} className="skl-tool" onClick={() => setTool("themes")}>
          <Layers size={22} />
          <b>{tr("ثيمات الدراسات")}</b>
          <span>{tr("يقسم مكتبة الأدلة لثيمات: وين تتفق الدراسات، وين تختلف، ووش الفجوة. جاهزة تبنون عليها مراجعة الأدبيات.")}</span>
        </button>
        <button type="button" role="tab" aria-selected={tool === "discussion"} className="skl-tool" onClick={() => setTool("discussion")}>
          <PenLine size={22} />
          <b>{tr("مسودة المناقشة")}</b>
          <span>{tr("تكتبون نتائجكم، وويسي يقارنها بدراسات مكتبتكم ويطلع مسودة Discussion مرتبة مع المراجع.")}</span>
        </button>
      </div>

      {tool === "themes" ? (
        <section className="skl-panel">
          <div className="skl-note">
            <WMark size={18} style={{ flex: "none", marginTop: 4 }} />
            <span>{tr("ويسي يقرأ الدراسات اللي في مكتبة الأدلة (العنوان والنتيجة والتصميم). كل ما زادت دراساتكم، صارت الثيمات أدق. يحتاج ٣ دراسات على الأقل.")}</span>
          </div>
          <div className="skl-row">
            <button type="button" className="skl-btn white" disabled={busy} onClick={() => void runThemes()}>
              {busy ? <WSpin size={16} /> : <Layers size={17} />}
              {busy ? tr("ويسي يرتّب…") : themes ? tr("رتّبوها من جديد") : tr("رتّبوا دراساتنا ثيمات")}
            </button>
            {themes && (
              <>
                <button type="button" className="skl-btn" onClick={() => void copy(themesText(themes))}>
                  <Copy size={16} />
                  {tr("انسخوا")}
                </button>
                <button type="button" className="skl-btn" onClick={() => download("wesync-themes.txt", themesText(themes))}>
                  <Download size={16} />
                  {tr("نزّلوها")}
                </button>
              </>
            )}
          </div>
          {err && <p className="skl-err" role="status">{err}</p>}
          {themes && (
            <>
              <div className="skl-themes">
                {themes.list.map((t, i) => (
                  <article key={t.name + i} className="skl-theme">
                    <h3>
                      {i + 1}. {t.name}
                    </h3>
                    <p>{t.summary}</p>
                    <div className="skl-tri">
                      <div>
                        <b>{tr("تتفق")}</b>
                        {t.agree}
                      </div>
                      <div>
                        <b>{tr("تختلف")}</b>
                        {t.disagree}
                      </div>
                      <div>
                        <b>{tr("الفجوة")}</b>
                        {t.gap}
                      </div>
                    </div>
                    <ul className="skl-studies">
                      {t.studies.map((s) => (
                        <li key={s.id}>
                          {s.title} {s.cite}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              {themes.overallGap && (
                <div className="skl-gap">
                  <b style={{ fontWeight: 500 }}>{tr("الفجوة البحثية: ")}</b>
                  {themes.overallGap}
                  {themes.missing && <div style={{ marginTop: 6, opacity: 0.85 }}>{themes.missing}</div>}
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <section className="skl-panel">
          <div className="skl-note">
            <PenLine size={18} style={{ flex: "none", marginTop: 4 }} />
            <span>{tr("هذي مسودة تساعدكم تبدأون، مو نص تسلّمونه كذا. راجعوا كل استشهاد، وأعيدوا الصياغة بأسلوبكم، واعرضوها على الدكتورة.")}</span>
          </div>
          <textarea
            className="skl-ta"
            value={results}
            onChange={(e) => setResults(e.target.value)}
            placeholder={tr("اكتبوا أهم نتائجكم لكل سؤال بحث: الأرقام والنسب والاختبارات. مثال: 62٪ من الممرضات مستوى معرفتهن متوسط، وفيه فرق دال حسب سنوات الخبرة (p = 0.03).")}
            dir="auto"
            maxLength={6000}
          />
          <div className="skl-row">
            <div className="skl-seg" role="group" aria-label={tr("لغة المسودة")}>
              <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
                English
              </button>
              <button type="button" aria-pressed={lang === "ar"} onClick={() => setLang("ar")}>
                {tr("عربي")}
              </button>
            </div>
            <button type="button" className="skl-btn white" disabled={busy || results.trim().length < 40} onClick={() => void runDiscussion()}>
              {busy ? <WSpin size={16} /> : <PenLine size={17} />}
              {busy ? tr("ويسي يكتب… (دقيقة تقريبًا)") : draft ? tr("اكتبوها من جديد") : tr("اكتبوا مسودة المناقشة")}
            </button>
            {draft && (
              <>
                <button type="button" className="skl-btn" onClick={() => void copy(discussionText(draft))}>
                  <Copy size={16} />
                  {tr("انسخوا")}
                </button>
                <button type="button" className="skl-btn" onClick={() => download("wesync-discussion-draft.txt", discussionText(draft))}>
                  <Download size={16} />
                  {tr("نزّلوها")}
                </button>
              </>
            )}
          </div>
          {err && <p className="skl-err" role="status">{err}</p>}
          {draft && (
            <>
              {draft.check.length > 0 && (
                <div className="skl-check">
                  <b style={{ fontWeight: 500 }}>{tr("قبل ما تعتمدونها:")}</b>
                  <ul>
                    {draft.check.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="skl-doc" dir={lang === "ar" ? "rtl" : "ltr"}>
                <h2>{lang === "ar" ? "المناقشة (مسودة)" : "Discussion (draft)"}</h2>
                {draft.sections.map((s) => (
                  <div key={s.heading}>
                    <h3>{s.heading}</h3>
                    {s.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                ))}
                {draft.limitations.length > 0 && (
                  <>
                    <h3>{lang === "ar" ? "حدود الدراسة" : "Limitations"}</h3>
                    <ul>
                      {draft.limitations.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </>
                )}
                {draft.implications.length > 0 && (
                  <>
                    <h3>{lang === "ar" ? "التطبيقات" : "Implications"}</h3>
                    <ul>
                      {draft.implications.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </>
                )}
                {draft.conclusion && (
                  <>
                    <h3>{lang === "ar" ? "الخلاصة" : "Conclusion"}</h3>
                    <p>{draft.conclusion}</p>
                  </>
                )}
                {draft.references.length > 0 && (
                  <>
                    <h3>{lang === "ar" ? "المراجع" : "References"}</h3>
                    <ul className="refs">
                      {draft.references.map((r) => (
                        <li key={r} dir="ltr">
                          {r}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
