import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useTasksData } from "../../hooks/useTasksData";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { openAgent } from "../../lib/agentBus";
import { isEn, tr } from "../../lib/i18n";
import { loadContribution, logFact, removeFact, saveRatings, setPeerEnabled, type ContribData } from "../../lib/teamContributionData";
import {
  cleanDay,
  cleanRatings,
  cleanSummary,
  gentleReminders,
  kindLabel,
  memberDigest,
  mergeFacts,
  periodOf,
  reminderLine,
  reportText,
  taskFacts,
  todayRiyadh,
  type LoggedKind,
} from "../../lib/teamContribution";
import { Button, EmptyState, Sheet, Skeleton, Tabs, Toast } from "../../components/ds";
import "../../styles/team-contribution.css";

/* مساهمة الفريق (المرحلة ١٣): سجل حقائق، تقييم زملاء خاص، تقرير، وتذكير هادي.
   زر أساسي واحد: «سجّل شغل». التقييم والتقرير أزرار ثانوية. */

const Back = isEn ? ChevronLeft : ChevronRight;
const LANG = isEn ? "en" : "ar";
const KINDS: LoggedKind[] = ["meeting", "writing", "file_added", "requirement", "note"];

function kindTitle(kind: LoggedKind): string {
  if (kind === "meeting") return tr("اجتماع");
  if (kind === "writing") return tr("كتابة");
  if (kind === "file_added") return tr("ملف");
  if (kind === "requirement") return tr("متطلب");
  return tr("ملاحظة");
}

/* الاسم الكامل دايمًا: الاسم الأول وحده قصّ «اختبار القائدة» و«اختبار المشتت»
   لنفس «اختبار» فما عاد ينعرف مين صاحب الشغل. */
function fullName(name: string) {
  return name.replace(/\s+/g, " ").trim() || name;
}

function Scale({ label, low, high, value, onChange }: { label: string; low: string; high: string; value: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <div className="tc-q">
      <span id={id}>{label}</span>
      <div className="tc-scale" role="group" aria-labelledby={id}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={value === n} className={value === n ? "is-on" : ""} onClick={() => onChange(n)}>
            <span className="tc-num">{n}</span>
          </button>
        ))}
      </div>
      <span className="tc-ends">
        <i>{low}</i>
        <i>{high}</i>
      </span>
    </div>
  );
}

export default function TeamContribution() {
  const navigate = useNavigate();
  const { currentUser, team, isLeader } = useAuth();
  const { project } = useResearchProject();
  const { roster, loading: rosterLoading } = useTeamRoster();
  const { tasks, loading: tasksLoading } = useTasksData();
  const uid = currentUser?.id ?? "";
  const tid = team?.id ?? "";
  const today = todayRiyadh();
  const period = periodOf(today);
  const [pack, setPack] = useState<ContribData | null>(null);
  const [tab, setTab] = useState("log");
  const [logOpen, setLogOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [kind, setKind] = useState<LoggedKind>("note");
  const [summary, setSummary] = useState("");
  const [day, setDay] = useState(today);
  const [scores, setScores] = useState<Record<string, { clarity: number; together: number }>>({});

  const reload = useCallback(async () => {
    if (!tid) return;
    setPack(await loadContribution({ teamId: tid, projectId: project?.id ?? null, uid, period, memberIds: roster.map((m) => m.id), members: roster.map((m) => ({ id: m.id, name: m.name })) }));
  }, [tid, project?.id, uid, period, roster]);
  useEffect(() => {
    void Promise.resolve().then(reload);
  }, [reload]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const people = useMemo(() => [...roster].sort((a, b) => a.name.localeCompare(b.name, isEn ? "en" : "ar")), [roster]);
  const others = people.filter((m) => m.id !== uid);
  const facts = useMemo(
    () => mergeFacts([taskFacts(tasks.map((t) => ({ id: t.id, assigneeId: t.assigneeId, title: t.title, status: t.status, completedAt: t.completedAt, completedById: t.completedById }))), pack?.extra ?? [], pack?.logged ?? []]),
    [tasks, pack],
  );
  const nameOf = useCallback((id: string) => fullName(people.find((m) => m.id === id)?.name ?? ""), [people]);
  const digests = useMemo(() => memberDigest(people.map((m) => m.id), facts, today), [people, facts, today]);
  const reminders = useMemo(
    () => gentleReminders({ memberIds: people.map((m) => m.id), facts, today, peerEnabled: !!pack?.peerEnabled, myId: uid || null, myRatedIds: (pack?.myRatings ?? []).map((r) => r.aboutId) }),
    [people, facts, today, pack, uid],
  );
  const report = useMemo(
    () =>
      reportText({
        teamName: team?.name ?? "",
        today,
        lang: LANG,
        members: people.map((m) => ({ id: m.id, name: m.name })),
        facts,
        aggregates: pack?.aggregates ?? [],
        peerEnabled: !!pack?.peerEnabled,
        reminders,
      }),
    [team?.name, today, people, facts, pack, reminders],
  );

  if (!tid) return <EmptyState icon={Users} title={tr("لسه ما فيه فريق")} why={tr("ادخلوا بحساب الفريق عشان يسجّل الشغل باسمكم.")} />;
  if (!pack || ((rosterLoading || tasksLoading) && roster.length === 0)) return <div className="tc" aria-busy="true"><Skeleton lines={5} /></div>;
  if (roster.length === 0) return <EmptyState icon={Users} title={tr("لسه ما فيه أعضاء")} why={tr("ادعوا فريقكم من صفحة الفريق، والسجل هنا يلتقط الشغل.")} action={tr("صفحة الفريق")} onAction={() => navigate("/team")} />;

  const saveLog = async () => {
    const text = cleanSummary(summary);
    const when = cleanDay(day, today);
    if (!text) return setToast({ text: tr("اكتب جملة أوضح، من كلمتين لحد ١٨٠ حرف.") });
    if (!when) return setToast({ text: tr("التاريخ الجاي ما ينسجل.") });
    setBusy(true);
    const id = await logFact({ teamId: tid, projectId: project?.id ?? null, uid, kind, summary: text, happenedOn: when, source: pack.source });
    setBusy(false);
    if (!id) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setLogOpen(false);
    setSummary("");
    setToast({
      text: tr("انسجل."),
      undo: async () => {
        setToast(null);
        await removeFact(tid, id, pack.source);
        await reload();
      },
    });
    await reload();
  };

  const savePeer = async () => {
    const drafts = others.map((m) => ({ aboutId: m.id, clarity: scores[m.id]?.clarity ?? 0, together: scores[m.id]?.together ?? 0 }));
    const half = drafts.some((d) => (d.clarity > 0) !== (d.together > 0));
    const clean = cleanRatings(uid, people.map((m) => m.id), drafts.filter((d) => d.clarity > 0 && d.together > 0));
    if (half || !clean) return setToast({ text: tr("اختر الرقمين مع بعض لكل شخص تقيّمه.") });
    setBusy(true);
    const ok = await saveRatings({ teamId: tid, uid, period, drafts: clean, source: pack.source });
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setRateOpen(false);
    setToast({ text: tr("انحفظ تقييمك.") });
    await reload();
  };

  const togglePeer = async () => {
    if (!isLeader) return;
    const next = !pack.peerEnabled;
    setPack({ ...pack, peerEnabled: next });
    const ok = await setPeerEnabled(tid, next, pack.source);
    if (!ok) {
      setPack({ ...pack, peerEnabled: !next });
      setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
      return;
    }
    await reload();
  };

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setToast({ text: tr("تم النسخ") });
    } catch {
      setToast({ text: tr("النسخ ما اشتغل. نزّل الملف.") });
    }
  };

  const download = () => {
    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `wesync-contribution-${today}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const openRate = () => {
    const init: Record<string, { clarity: number; together: number }> = {};
    for (const m of others) {
      const prev = pack.myRatings.find((r) => r.aboutId === m.id);
      init[m.id] = { clarity: prev?.clarity ?? 0, together: prev?.together ?? 0 };
    }
    setScores(init);
    setRateOpen(true);
  };

  const shown = pack.aggregates.filter((a) => a.shown);

  return (
    <div className="tc" data-testid="contribution-page">
      <div className="tc-top">
        <Link to="/team-hub" className="tc-back">
          <Back size={16} aria-hidden="true" /> {tr("الفريق")}
        </Link>
      </div>
      <header className="tc-head">
        <div>
          <h1 data-own-color="">{tr("مساهمة الفريق")}</h1>
          <p>{tr("هذي حقائق انسجلت، مو درجة ولا ترتيب.")}</p>
          <p>{tr("تُجمع تلقائيًا من شغلكم بالمنصة: مهام مكتملة، كتابة أقسام، دراسات مضافة، محاضر وحضور اجتماعات، ردود على المشرفة، ملفات ومتطلبات — وفوقها ما تسجّلونه يدويًا.")}</p>
        </div>
        <Button icon={<Plus size={18} />} onClick={() => { setKind("note"); setDay(today); setLogOpen(true); }}>
          {tr("سجّل شغل")}
        </Button>
      </header>
      {pack.pendingSql && <p className="tc-pending">{tr("الحفظ على هالجهاز لين يتشغّل جدول المساهمة للفريق.")}</p>}
      <Tabs
        label={tr("مساهمة الفريق")}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "log", label: tr("السجل") },
          { id: "peer", label: tr("التقييم") },
          { id: "report", label: tr("التقرير") },
        ]}
      />
      <div className="tc-body">
        {reminders.length > 0 && (
          <div className="tc-reminders">
            {reminders.map((r) => (
              <p key={r.kind} className="tc-remind" role="status">
                {reminderLine(r, nameOf, LANG)}
              </p>
            ))}
          </div>
        )}

        {tab === "log" && (
          <div className="tc-split">
            <section>
              <h2 className="tc-h" data-own-color="">{tr("الأعضاء")}</h2>
              <ul className="tc-members">
                {digests.map((d) => {
                  const m = people.find((p) => p.id === d.memberId);
                  if (!m) return null;
                  return (
                    <li key={d.memberId} className="tc-member">
                      <span className="tc-av" aria-hidden="true">{m.initials}</span>
                      <span>
                        <b>{fullName(m.name)}</b>
                        <span className="tc-member__last">
                          {d.latest ? `${kindLabel(d.latest.kind, LANG)} · ${d.latest.summary}` : tr("ما انسجل شي باسمه بعد")}
                        </span>
                      </span>
                      <span className="tc-member__n">
                        <b className="tc-num">{d.total}</b>
                        <small>{tr("بالمجموع · {0} هذا الشهر", d.month)}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section>
              <h2 className="tc-h" data-own-color="">{tr("آخر الحقائق")}</h2>
              {facts.length === 0 ? (
                <p className="tc-muted">{tr("لما تخلص مهمة أو تسجّل شغل، يطلع هنا.")}</p>
              ) : (
                <ul className="tc-feed">
                  {facts.slice(0, 20).map((f) => (
                    <li key={f.id} className="tc-fact">
                      <p>
                        <b>{nameOf(f.actorId)}</b> · {kindLabel(f.kind, LANG)} · {f.summary}
                      </p>
                      <time className="tc-num" dateTime={f.happenedOn ?? undefined}>{f.happenedOn ?? tr("بدون تاريخ")}</time>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="tc-ask" onClick={() => openAgent(tr("اشرح لي سجل المساهمة بهدوء، وكيف نستخدمه بدون ما نحاسب أحد."))}>
                {tr("اسأل ويسي")}
              </button>
            </section>
          </div>
        )}

        {tab === "peer" && (
          <section className="tc-form">
            {isLeader ? (
              <button type="button" className="tc-switch" role="switch" aria-checked={pack.peerEnabled} onClick={() => void togglePeer()}>
                <span>{tr("تقييم الزملاء")}</span>
                <i className={pack.peerEnabled ? "is-on" : ""} aria-hidden="true" />
              </button>
            ) : (
              <p className="tc-muted">{pack.peerEnabled ? tr("التقييم مفتوح لهالشهر.") : tr("التقييم مطفي. القائد يقدر يفتحه لما يبون صورة أهدى.")}</p>
            )}
            <p className="tc-muted">{tr("يفتح تقييم خاص. المتوسط يطلع بدون أسماء، ولما يقيّم ثلاثة على الأقل.")}</p>
            {people.length < 2 ? (
              <p className="tc-muted">{tr("أنت لحالك بهالفريق. المساهمة هنا سجل شغلك، والتقييم يبدأ لما ينضم أحد.")}</p>
            ) : pack.peerEnabled ? (
              <>
                <div className="tc-actions">
                  <Button variant="secondary" onClick={openRate}>{tr("قيّم زملاءك")}</Button>
                </div>
                {pack.myRatings.length > 0 && <p className="tc-muted">{tr("تقييمك محفوظ لهالشهر.")}</p>}
                {shown.length === 0 ? (
                  <p className="tc-muted">{tr("لسه ما كمل العدد. المتوسط يطلع لما يقيّم ثلاثة، بدون أسماء.")}</p>
                ) : (
                  <ul className="tc-aggs">
                    {people.filter((m) => shown.some((a) => a.aboutId === m.id)).map((m) => {
                      const a = shown.find((x) => x.aboutId === m.id)!;
                      return (
                        <li key={m.id} className="tc-agg">
                          <b>{fullName(m.name)}</b>
                          <span className="tc-num">{tr("وضوح {0} من ٥", a.clarity?.toFixed(1))} · {tr("شغل سوا {0} من ٥", a.together?.toFixed(1))} · {tr("من {0} زملاء", a.raters)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : null}
          </section>
        )}

        {tab === "report" && (
          <section className="tc-form">
            <div className="tc-actions">
              <Button variant="secondary" onClick={() => void copyReport()}>{tr("انسخ التقرير")}</Button>
              <Button variant="secondary" onClick={download}>{tr("نزّل التقرير")}</Button>
            </div>
            <pre className="tc-report">{report}</pre>
          </section>
        )}
      </div>

      <Sheet open={logOpen} onClose={() => setLogOpen(false)} title={tr("سجّل شغل")} footer={<Button onClick={() => void saveLog()} loading={busy}>{tr("احفظ")}</Button>}>
        <div className="tc-form">
          <div>
            <h3>{tr("وش نوع الشغل")}</h3>
            <div className="tc-kinds">
              {KINDS.map((k) => (
                <button key={k} type="button" className={`tc-kind ${kind === k ? "is-on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {kindTitle(k)}
                </button>
              ))}
            </div>
          </div>
          <label className="tc-q">
            <span>{tr("وش سويت")}</span>
            <textarea className="tc-area" value={summary} maxLength={180} onChange={(e) => setSummary(e.target.value)} placeholder={tr("جملة وحدة عن الشغل، بدون تقييم.")} />
          </label>
          <label className="tc-q">
            <span>{tr("التاريخ")}</span>
            <input className="tc-input" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} />
          </label>
        </div>
      </Sheet>

      <Sheet open={rateOpen} onClose={() => setRateOpen(false)} title={tr("قيّم زملاءك")} size="l" footer={<Button onClick={() => void savePeer()} loading={busy}>{tr("احفظ التقييم")}</Button>}>
        <div className="tc-form">
          <p className="tc-muted">{tr("اسمك ما ينحفظ مع المتوسط، وما أحد يشوف رقمك لحاله.")}</p>
          {others.map((m) => (
            <div key={m.id} className="tc-person">
              <b>{fullName(m.name)}</b>
              <Scale label={tr("وضوح الشغل لي")} low={tr("ما وصلني")} high={tr("واضح")} value={scores[m.id]?.clarity ?? 0} onChange={(n) => setScores((s) => ({ ...s, [m.id]: { clarity: n, together: s[m.id]?.together ?? 0 } }))} />
              <Scale label={tr("قدّيش اشتغلنا سوا")} low={tr("نادرًا")} high={tr("كثير")} value={scores[m.id]?.together ?? 0} onChange={(n) => setScores((s) => ({ ...s, [m.id]: { clarity: s[m.id]?.clarity ?? 0, together: n } }))} />
            </div>
          ))}
        </div>
      </Sheet>

      {toast && (
        <div className="tc-toast">
          <Toast icon={Check} title={toast.text} undo={toast.undo} />
        </div>
      )}
    </div>
  );
}
