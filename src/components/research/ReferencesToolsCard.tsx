import { useRef, useState } from "react";
import { AlertTriangle, Check, Download, FileUp, ListChecks } from "lucide-react";
import SuggestCard from "../agent/SuggestCard";
import { useAuth } from "../../context/AuthContext";
import { useProposal } from "../../hooks/useProposal";
import type { EvidencePaper } from "../../data/types";
import { checkCitations, parseReferences, sameStudy, toBibtex, toRis, type CitationCheck, type RefEntry } from "../../lib/referenceIO";
import { tr } from "../../lib/i18n";

type Add = (p: {
  title: string;
  authors: string;
  year: number;
  theme: EvidencePaper["theme"];
  studyDesign: string;
  keyFinding: string;
  relevance: string;
  section: EvidencePaper["section"];
  addedById: string;
  link?: string;
  doi?: string;
  pmid?: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
}) => Promise<{ error?: string }>;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** أدوات المراجع: استيراد من Zotero/Mendeley/EndNote (BibTeX أو RIS)، تصدير لنفس الصيغ، وفحص تطابق الاستشهادات بنص المقترح مع المكتبة.
    للمصمم: التنسيق هنا فقط؛ المنطق بـ lib/referenceIO.ts. */
export default function ReferencesToolsCard({ papers, addPaper }: { papers: EvidencePaper[]; addPaper: Add }) {
  const { currentUser, canWrite } = useAuth();
  const { sections } = useProposal();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState("");
  const [found, setFound] = useState<(RefEntry & { on: boolean; dup: boolean })[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [check, setCheck] = useState<CitationCheck | null>(null);

  const parse = (text: string) => {
    setMsg(null);
    const list = parseReferences(text);
    if (list.length === 0) return setMsg(tr("ما لقينا مراجع بالنص. صدّروا من Zotero أو Mendeley بصيغة BibTeX أو RIS وارفعوا الملف."));
    setFound(list.slice(0, 200).map((e) => {
      const dup = papers.some((p) => sameStudy(e, p));
      return { ...e, dup, on: !dup };
    }));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    parse(await f.text());
    if (fileRef.current) fileRef.current.value = "";
  };

  const addSelected = async () => {
    if (!currentUser) return;
    let n = 0;
    for (const e of found.filter((x) => x.on)) {
      const { error } = await addPaper({
        title: e.title,
        authors: e.authors,
        year: e.year ?? new Date().getFullYear(),
        theme: tr("عام") as never,
        studyDesign: "",
        keyFinding: "",
        relevance: "",
        section: "literature-review",
        addedById: currentUser.id,
        link: e.doi ? `https://doi.org/${e.doi}` : e.url || undefined,
        doi: e.doi || undefined,
        pmid: e.pmid || undefined,
        journal: e.journal || undefined,
        volume: e.volume || undefined,
        issue: e.issue || undefined,
        pages: e.pages || undefined,
      });
      if (!error) n++;
    }
    setFound([]);
    setPasted("");
    setMsg(tr("انضافت {0} دراسة للمكتبة.", n));
  };

  const runCheck = () => setCheck(checkCitations(sections.map((s) => s.content ?? ""), papers));
  const btn = "ws-btn-secondary";

  return (
    <SuggestCard
      data-agent="references-tools"
      icon={ListChecks}
      review={false}
      title={tr("المراجع: استيراد وتصدير وفحص")}
      body={tr("تستخدمون Zotero أو Mendeley؟ استوردوا مراجعكم بملف BibTeX/RIS بدل الكتابة من جديد، وصدّروا مكتبتكم لهم، وافحصوا إن كل استشهاد بنصكم له مرجع.")}
    >

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!canWrite} onClick={() => fileRef.current?.click()} className={btn}>
          <FileUp size={13} /> {tr("استيراد ملف (BibTeX / RIS)")}
        </button>
        <input ref={fileRef} type="file" accept=".bib,.ris,.txt,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button type="button" disabled={papers.length === 0} onClick={() => download("wesync-references.bib", toBibtex(papers))} className={btn}>
          <Download size={13} /> BibTeX
        </button>
        <button type="button" disabled={papers.length === 0} onClick={() => download("wesync-references.ris", toRis(papers))} className={btn}>
          <Download size={13} /> RIS
        </button>
        <button type="button" onClick={runCheck} className={btn}>
          <ListChecks size={13} /> {tr("افحصوا الاستشهادات بالمقترح")}
        </button>
      </div>

      <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} onBlur={() => pasted.trim().length > 20 && parse(pasted)} rows={2} dir="ltr" placeholder={tr("أو الصقوا محتوى BibTeX/RIS هنا")} className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-ws-text outline-none placeholder:text-ws-muted/60 focus:border-ws-accent2/60" />

      {msg && <p className="text-xs text-ws-text">{msg}</p>}

      {found.length > 0 && (
        <div className="space-y-2">
          <ul className="max-h-64 space-y-1.5 overflow-y-auto">
            {found.map((e, i) => (
              <li key={`${e.title}-${i}`} className="flex items-start gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-xs">
                <input type="checkbox" checked={e.on} onChange={() => setFound((f) => f.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} className="mt-0.5" />
                <span dir="ltr" className="text-start text-ws-text">
                  <b>{e.title}</b>
                  <span className="block text-ws-muted">
                    {e.authors} ({e.year ?? "—"}) {e.journal && `· ${e.journal}`}
                  </span>
                  {e.dup && <span className="text-ws-accent3">{tr("موجودة بالمكتبة")}</span>}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={addSelected} disabled={!canWrite || !found.some((x) => x.on)} className="rounded-full bg-gradient-to-l from-ws-accent3 to-ws-accent px-4 py-1.5 text-xs font-extrabold text-[#0A0A0A] disabled:opacity-50">
            {tr("أضيفوا المحدد ({0})", found.filter((x) => x.on).length)}
          </button>
        </div>
      )}

      {check && (
        <div className="space-y-2 rounded-2xl border border-white/10 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-bold text-ws-text">
            {check.missing.length === 0 ? <Check size={14} className="text-ws-accent3" /> : <AlertTriangle size={14} className="text-ws-accent3" />}
            {tr("{0} استشهاد مطابق لمكتبتكم", check.matched)}
          </p>
          {check.missing.length > 0 && (
            <div>
              <p className="font-semibold text-ws-accent3">{tr("مذكورة بالنص وما لها مرجع بالمكتبة:")}</p>
              <p dir="ltr" className="text-start text-ws-text">{check.missing.map((c) => c.raw).join(" · ")}</p>
            </div>
          )}
          {check.uncited.length > 0 && (
            <div>
              <p className="font-semibold text-ws-muted">{tr("بالمكتبة وما انذكرت بالنص:")}</p>
              <p dir="ltr" className="text-start text-ws-text">{check.uncited.map((p) => `${p.authors.split(",")[0]} (${p.year})`).join(" · ")}</p>
            </div>
          )}
          <p className="text-xs text-ws-muted/80">{tr("الفحص يقرأ صيغة APA بالنص (Devon, 2010) و(Devon et al., 2010) ويطابق أول مؤلف والسنة. مراجعتكم النهائية تبقى مع المشرف/ة.")}</p>
        </div>
      )}
    </SuggestCard>
  );
}
