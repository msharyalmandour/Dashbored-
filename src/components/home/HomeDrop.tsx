import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import PopCard from "../ui/PopCard";
import WishScene from "./WishScene";
import WishOrb from "../sky/WishOrb";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { supabase } from "../../lib/supabaseClient";
import { ACCEPT } from "../../lib/drops";
import { queueDrop } from "../../lib/dropQueue";
import { FILED_EVENT, type FiledInfo } from "../../lib/landed";
import { analyzeDoc, errorText, processDoc, uploadDoc, type DocType } from "../../lib/reqDocs";
import { DROP_CLOSED, isSmall, putDone, putLater, setHomeTaker, splitFiles } from "../../lib/homeDrop";
import { throwMoment } from "../../lib/throwMoment";
import { grantSound } from "../../lib/epicSound";
import { track } from "../../lib/analytics";
import { num } from "../v3/WriteHeader";
import { tr } from "../../lib/i18n";
import { heroDemo } from "../drop/heroDemo";
import "../../styles/home-drop.css";

interface Req { name: string; type: DocType; state: "reading" | "done" | "failed"; found: number; confirm: number; dates: number; error?: string }
interface Batch { req: Req[]; waiting: boolean; filed: FiledInfo | null }

/** ثلاث دوائر مربوطة بشريط يترسم: الروبريك، المهام، الملفات */
function Rings({ n, first }: { n: (number | null)[]; first: string }) {
  const names = [first, tr("المهام"), tr("الملفات")];
  return (
    <span className="hdp-win" aria-hidden>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><path d="M-30 250C70 300 90 120 200 130S330 260 430 60" pathLength="1" /></svg>
      <span>{n.map((x, i) => <b key={names[i]} className={!x ? "off" : undefined} style={{ "--i": i } as CSSProperties}>{x === null ? "—" : num(x)}<small>{names[i]}</small></b>)}</span>
    </span>
  );
}

/** كرت الرئيسية: يرمون كل ملفات البحث مرة وحدة، وبعدها ملخص واحد. يصغر بعد أول رفع أو «مو الحين» (أسبوع)، وما يختفي */
export default function HomeDrop({ front }: { front: boolean }) {
  const { team, currentUser, mode, canWrite } = useAuth();
  const { project } = useResearchProject();
  const demo = heroDemo() === "home";
  const [small, setSmall] = useState(false);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const uid = currentUser?.id ?? "";
  const teamId = team?.id ?? "";
  const projectId = project?.id ?? "";
  const live = mode === "supabase" && !!supabase;

  // الفريق يوصل بعد أول رسمة
  useEffect(() => setSmall(!demo && !!teamId && isSmall(uid, teamId)), [demo, uid, teamId]);

  // انحطت ملفات من أي مكان بالموقع = الكرت يصغر
  useEffect(() => {
    const filed = (e: Event) => {
      const info = (e as CustomEvent<FiledInfo>).detail;
      if (teamId) putDone(teamId);
      setSmall(true);
      setBatch((b) => b && { ...b, filed: info });
    };
    const closed = () => setBatch((b) => b && { ...b, waiting: false });
    window.addEventListener(FILED_EVENT, filed);
    window.addEventListener(DROP_CLOSED, closed);
    return () => {
      window.removeEventListener(FILED_EVENT, filed);
      window.removeEventListener(DROP_CLOSED, closed);
    };
  }, [teamId]);

  const take = useCallback(
    (all: File[]) => {
      if (!all.length) return;
      if (!live || !teamId || !uid) return setNote(tr("هذي الميزة تشتغل بحساب فريقكم الحقيقي."));
      setNote(null);
      throwMoment(all.map((f) => f.name));
      const { req, rest } = projectId ? splitFiles(all) : { req: [], rest: all };
      track("home_drop", { req: req.length, rest: rest.length });
      setBatch({ req: req.map((r) => ({ name: r.file.name, type: r.type, state: "reading", found: 0, confirm: 0, dates: 0 })), waiting: rest.length > 0, filed: null });
      const put = (i: number, p: Partial<Req>) => setBatch((b) => b && { ...b, req: b.req.map((r, n) => (n === i ? { ...r, ...p } : r)) });
      req.forEach(async ({ file, type }, i) => {
        try {
          const up = await uploadDoc(file, { teamId, projectId, uid, docType: type });
          if (!up.doc) return put(i, { state: "failed", error: up.error });
          putDone(teamId);
          setSmall(true);
          const read = await processDoc(up.doc.id);
          if (read.status !== "read") return put(i, { state: "failed", error: errorText(read.error_code) });
          const a = await analyzeDoc(up.doc.id);
          if (a.error_code) return put(i, { state: "failed", error: errorText(a.error_code) });
          put(i, { state: "done", found: a.requirements ?? 0, confirm: a.needsConfirmation ?? 0, dates: a.deadlines ?? 0 });
        } catch {
          put(i, { state: "failed", error: errorText("failed") });
        }
      });
      if (rest.length) queueDrop(rest, "global");
    },
    [live, teamId, uid, projectId],
  );
  const show = canWrite || demo;
  useEffect(() => {
    if (!show || !front || !live || batch) return;
    setHomeTaker(take);
    return () => setHomeTaker(null);
  }, [show, front, live, batch, take]);

  const later = () => {
    if (teamId) putLater(uid, teamId);
    setSmall(true);
    track("home_drop", { later: 1 });
  };

  return (
    <>
      {show && small && (
        <button type="button" className="hdp-bar" onClick={() => setSmall(false)} data-testid="home-drop-bar">
          <WishOrb pulse={0} at={[0.5, 0.5]} size={0.36} />
          <span><b>{tr("ارموا ملفات جديدة")}</b><small>{tr("اطلبوا، وويسي يرتّبها لكم")}</small></span>
          <ChevronLeft size={24} aria-hidden />
        </button>
      )}
      {show && !small && (
        <section className="hdp" aria-labelledby="hdp-t">
          <WishScene />
          <div className="hdp-say">
            <h2 id="hdp-t">{tr("ارموا ملفات بحثكم هنا")}</h2>
            <p>{tr("روبريك، دراسات، ملاحظات، كلها دفعة وحدة. اطلبوا وويسي يحقق لكم: يرتّب كل ملف بقسمه، ويطلّع من الروبريك المتطلبات والمواعيد.")}</p>
            <input ref={pick} type="file" multiple hidden accept={ACCEPT} onChange={(e) => (take(Array.from(e.target.files ?? [])), (e.target.value = ""))} data-testid="home-drop-input" />
            <button type="button" className="hdp-go" onClick={() => pick.current?.click()}>{tr("اختاروا الملفات")}</button>
            <button type="button" className="hdp-no" onClick={later}>{tr("مو الحين")}</button>
            {note && <p role="status" className="hdp-note">{note}</p>}
          </div>
        </section>
      )}
      {batch && !batch.waiting && <Result batch={batch} onClose={() => setBatch(null)} />}
    </>
  );
}

const Row = ({ to, name, children, go }: { to: string; name: string; children: ReactNode; go: () => void }) => (
  <li><Link to={to} onClick={go}><span><b>{name}</b><small>{children}</small></span><ChevronLeft size={22} aria-hidden /></Link></li>
);

function Result({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const { req, filed } = batch;
  const reading = req.some((r) => r.state === "reading");
  const done = req.filter((r) => r.state === "done");
  const failed = req.filter((r) => r.state === "failed");
  const nothing = !reading && !done.length && !failed.length && !filed;
  // تركوا شاشة «ارموا» بدون ما يحطون شي: ما فيه شي نلخّصه
  useEffect(() => {
    if (nothing) onClose();
  }, [nothing, onClose]);
  const granted = !reading && (done.length > 0 || !!filed);
  useEffect(() => {
    if (granted) grantSound();
  }, [granted]);
  if (nothing) return null;

  if (reading)
    return (
      <PopCard onClose={onClose} title={tr("ويسي يقرأ ملفاتكم")} text={tr("يطلّع المتطلبات والدرجات والمواعيد، وكل وحدة معها صفحتها.")} photo="/pic/s2.webp" act="search" actions={<button type="button" className="pc-no" onClick={onClose}>{tr("كمّلوا شغلكم، وويسي يكمّل القراءة")}</button>}>
        <ul className="hdp-read" aria-live="polite">{req.map((r, i) => <li key={i} className={r.state}><span dir="auto">{r.name}</span><i aria-hidden /></li>)}</ul>
      </PopCard>
    );

  const sum = (k: "found" | "confirm" | "dates") => done.reduce((n, r) => n + r[k], 0);
  const rubric = done.length ? sum("found") : null;
  const tasks = filed?.dests.tasks ?? 0;
  const dates = sum("dates") + (filed?.dests.calendar ?? 0);
  const files = (filed?.files ?? 0) + done.length;
  const ok = done.length > 0 || !!filed;
  const first = done.length && !done.some((r) => r.type === "rubric") ? tr("المتطلبات") : tr("الروبريك");
  return (
    <PopCard
      onClose={onClose}
      title={ok ? tr("كل ملف راح لمكانه") : tr("ما قدرنا نقرأ الملف")}
      art={ok ? <Rings n={[rubric, tasks, files]} first={first} /> : undefined}
      photo={ok ? undefined : "/pic/s2.webp"}
      act={ok ? "cheer" : "think"}
      className="hdp-pop"
      actions={
        <>
          <Link to={done.length ? "/requirements" : ok ? "/drop" : "/documents"} className="pc-go" onClick={onClose}>{done.length ? tr("شوفوا المتطلبات") : ok ? tr("شوفوا اللي انحط") : tr("جرّبوا ملف ثاني")}</Link>
          <button type="button" className="pc-no" onClick={onClose}>{tr("رجوع للرئيسية")}</button>
        </>
      }
    >
      <ul className="hdp-sum">
        <Row to={done.length ? "/requirements" : "/documents"} name={first} go={onClose}>
          {done.length
            ? [tr("المتطلبات: {0}", num(rubric ?? 0)), sum("confirm") ? tr("تحتاج تأكيدكم: {0}", num(sum("confirm"))) : ""].filter(Boolean).join(" · ")
            : failed.length ? failed[0].error : tr("ما لقيناه بين ملفاتكم. ارفعوه متى ما جهز.")}
        </Row>
        {ok && <Row to="/tasks" name={tr("المهام")} go={onClose}>{tasks ? tr("مهام جديدة: {0}", num(tasks)) : tr("ما طلع منها مهام")}</Row>}
        {ok && dates > 0 && <Row to={filed?.dests.calendar ? "/calendar" : "/requirements"} name={tr("المواعيد")} go={onClose}>{tr("مواعيد لقيناها: {0}", num(dates))}</Row>}
        {ok && <Row to="/drop" name={tr("الملفات")} go={onClose}>{tr("ملفات مرتّبة: {0}", num(files))}</Row>}
      </ul>
    </PopCard>
  );
}
