import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeDoc, ensureSampleRubric, latestAnalyses, listDocs, MAX_DOCS_PER_BATCH, precheck, processDoc, updateDoc, uploadDoc, type DocAnalysis, type DocType, type ReqDoc } from "../../lib/reqDocs";
import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { tr } from "../../lib/i18n";

/** ملف قاعد ينرفع (قبل ما يصير له صف بالقاعدة) */
export interface Pending {
  key: string;
  name: string;
  pct: number;
  error?: string;
  /** لو هو استبدال لملف موجود */
  replacesId?: string;
}

interface Ctx {
  teamId?: string | null;
  projectId?: string | null;
  uid?: string | null;
}

/** قائمة ملفات المتطلبات + الرفع والمعالجة التلقائية والاستبدال والحذف الناعم مع التراجع */
export function useReqDocs({ teamId, projectId, uid }: Ctx) {
  const [docs, setDocs] = useState<ReqDoc[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, DocAnalysis>>({});
  const [pending, setPending] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(Boolean(projectId));
  const [notice, setNotice] = useState<string | null>(null);
  const [lastRemoved, setLastRemoved] = useState<ReqDoc | null>(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!projectId) return;
    const [rows, an] = await Promise.all([listDocs(projectId), latestAnalyses(projectId)]);
    if (alive.current) {
      setDocs(rows);
      setAnalyses(an);
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    alive.current = true;
    void Promise.resolve().then(reload);
    return () => {
      alive.current = false;
    };
  }, [reload]);

  // لو فيه ملف قاعد ينقرأ (مثلاً فتحنا الصفحة من جهاز ثاني) نحدّث كل ٣ ثواني لين يخلص
  const reading = docs.some((d) => d.status === "processing");
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [reading, reload]);

  /** التحليل لحاله (يقدر الطالب يعيده من زر «حلّل») */
  const analyze = useCallback(
    async (doc: Pick<ReqDoc, "id">) => {
      setDocs((all) => all.map((d) => (d.id === doc.id ? { ...d, status: "processing", error_code: null, page_count: d.page_count ?? 0 } : d)));
      const r = await analyzeDoc(doc.id);
      if (r.error_code === "ai_limit") setNotice(tr("خلصت تحليلات هالشهر. تتجدد أول الشهر الجاي."));
      await reload();
      return r;
    },
    [reload],
  );

  /** القراءة ثم التحليل مباشرة (A: «Start the AI analysis automatically after upload») */
  const run = useCallback(
    async (doc: ReqDoc) => {
      setDocs((all) => all.map((d) => (d.id === doc.id ? { ...d, status: "processing", error_code: null } : d)));
      const read = await processDoc(doc.id);
      await reload();
      if (read.status === "read") await analyze(doc);
    },
    [reload, analyze],
  );

  const upload = useCallback(
    async (file: File, opts: { type?: DocType; replaces?: ReqDoc } = {}) => {
      const key = `${file.name}-${Math.random().toString(36).slice(2)}`;
      const bad = precheck(file);
      if (bad) {
        setPending((p) => [...p, { key, name: file.name, pct: 0, error: bad, replacesId: opts.replaces?.id }]);
        return;
      }
      if (!teamId || !projectId || !uid) {
        setNotice(tr("كمّل الإعداد أول عشان يصير لكم مشروع بحث."));
        return;
      }
      setPending((p) => [...p, { key, name: file.name, pct: 0, replacesId: opts.replaces?.id }]);
      const r = await uploadDoc(file, {
        teamId,
        projectId,
        uid,
        docType: opts.type,
        replaces: opts.replaces,
        onProgress: (pct) => setPending((p) => p.map((x) => (x.key === key ? { ...x, pct } : x))),
      });
      if (r.error || !r.doc) {
        setPending((p) => p.map((x) => (x.key === key ? { ...x, error: r.error ?? tr("انقطع الرفع. جرّب مرة ثانية.") } : x)));
        return;
      }
      const doc = r.doc;
      setPending((p) => p.filter((x) => x.key !== key));
      setDocs((all) => [doc, ...all.filter((d) => d.id !== opts.replaces?.id)]);
      await run(doc);
    },
    [teamId, projectId, uid, run],
  );

  const addFiles = useCallback(
    (files: File[], type?: DocType) => {
      if (files.length > MAX_DOCS_PER_BATCH) setNotice(tr("رفعنا أول {0} ملفات. ارفع الباقي بعدها.", MAX_DOCS_PER_BATCH));
      // بالتوازي: كل ملف يبدأ يقرأ أول ما يخلص رفعه
      files.slice(0, MAX_DOCS_PER_BATCH).forEach((f) => void upload(f, { type }));
    },
    [upload],
  );

  const replace = useCallback((doc: ReqDoc, file: File) => upload(file, { replaces: doc }), [upload]);

  const setType = useCallback(async (doc: ReqDoc, type: DocType) => {
    setDocs((all) => all.map((d) => (d.id === doc.id ? { ...d, doc_type: type } : d)));
    if (!(await updateDoc(doc.id, { doc_type: type }))) setNotice(tr("ما انحفظ النوع. جرّب مرة ثانية."));
  }, []);

  const remove = useCallback(async (doc: ReqDoc) => {
    setDocs((all) => all.filter((d) => d.id !== doc.id));
    setLastRemoved(doc);
    if (!(await updateDoc(doc.id, { status: "removed" }))) {
      setDocs((all) => [doc, ...all]);
      setLastRemoved(null);
      setNotice(tr("ما قدرنا نشيل الملف. جرّب مرة ثانية."));
    }
  }, []);

  const undoRemove = useCallback(async () => {
    const doc = lastRemoved;
    if (!doc) return;
    setLastRemoved(null);
    const back = doc.status === "removed" ? "uploaded" : doc.status;
    if (await updateDoc(doc.id, { status: back })) setDocs((all) => [{ ...doc, status: back }, ...all]);
  }, [lastRemoved]);

  // التراجع يختفي بعد ٦ ثواني
  useEffect(() => {
    if (!lastRemoved) return;
    const t = setTimeout(() => setLastRemoved(null), 6000);
    return () => clearTimeout(t);
  }, [lastRemoved]);

  // الرسالة تختفي بعد ٥ ثواني
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const dismissPending = useCallback((key: string) => setPending((p) => p.filter((x) => x.key !== key)), []);

  const trySample = useCallback(async () => {
    if (isSupabaseConfigured || !projectId) return;
    const doc = ensureSampleRubric(projectId, uid ?? "demo");
    setDocs((all) => (all.some((d) => d.id === doc.id) ? all : [doc, ...all]));
    setNotice(tr("حطينا روبرك تجريبي عشان تشوفون التحليل. بالحساب الحقيقي نقرأ ملفكم."));
    await run(doc);
  }, [projectId, uid, run]);

  return { docs, analyses, analyze, pending, loading, notice, setNotice, lastRemoved, addFiles, replace, setType, remove, undoRemove, retry: run, dismissPending, reload, trySample, demo: !isSupabaseConfigured };
}
