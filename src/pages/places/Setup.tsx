import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Copy, MessageCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, setLang, tr } from "../../lib/i18n";
import { useReqDocs } from "../../components/docs/useReqDocs";
import { DocList, DocToasts, DropZone } from "../../components/docs/ReqDocsPanel";
import "../../styles/req-docs.css";
import { publicBase } from "../../lib/publicUrl";
import {
  deviceTimezone,
  isFilled,
  launchSetup,
  loadLocal,
  loadSetup,
  pendingSteps,
  resumeStep,
  saveSetup,
  STEPS,
  validDeadline,
  type SetupAnswers,
  type SetupState,
} from "../../lib/setup";
import { Button } from "../../components/ds";
import WesyTour from "./WesyTour";
import "../../styles/setup.css";

/* تدفق الإعداد الواحد (المرحلة ٧): سؤال بكل شاشة بصورة موضوعه، شريط تقدّم، حفظ تلقائي مع كل تغيير،
   و«تخطّ» لأي شي اختياري (يروح لقائمة المعلومات الناقصة). آخر شاشة «مساحة بحثك جاهزة» وزر واحد «ابدأ مساحة بحثك».
   الآيباد والكمبيوتر: شاشة وحدة بدون سكرول. */

const Next = isEn ? ArrowRight : ArrowLeft;
const Back = isEn ? ArrowLeft : ArrowRight;

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="su-field">
      <span className="su-field__label">{label}</span>
      {children}
      {hint && <span className="su-field__hint">{hint}</span>}
    </label>
  );
}

function Choice<T extends string>({ value, options, onChange, label }: { value?: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="su-choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={`su-opt ${value === o.id ? "is-on" : ""}`} onClick={() => onChange(o.id)}>
          {value === o.id && <Check size={16} aria-hidden="true" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Setup() {
  const { currentUser, team } = useAuth();
  const { project } = useResearchProject();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const uid = currentUser?.id ?? "local";
  const [state, setState] = useState<SetupState>(() => loadLocal(uid));
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [tour, setTour] = useState(false);

  // نحمّل من القاعدة مرة، ونكمل من وين وقف (أو من «المراجعة» لو جاي من قائمة الناقص)
  useEffect(() => {
    let alive = true;
    void loadSetup(uid).then((s) => {
      if (!alive) return;
      const a: SetupAnswers = {
        fullName: s.answers.fullName ?? currentUser?.name,
        university: s.answers.university ?? team?.university ?? undefined,
        timezone: s.answers.timezone ?? deviceTimezone(),
        lang: s.answers.lang ?? (isEn ? "en" : "ar"),
        ...s.answers,
      };
      const reviewIdx = STEPS.length - 1;
      const step = params.get("step") === "review" ? reviewIdx : resumeStep(s);
      setState({ ...s, answers: a, step });
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const step = STEPS[state.step];
  const a = state.answers;

  const commit = (next: SetupState) => {
    setState(next);
    void saveSetup(uid, team?.id, next);
  };
  const set = (patch: Partial<SetupAnswers>) => commit({ ...state, answers: { ...state.answers, ...patch } });
  const go = (i: number) => {
    setErr(null);
    commit({ ...state, step: Math.max(0, Math.min(STEPS.length - 1, i)) });
  };

  const next = () => {
    if (step.required && !isFilled(step.id, a)) {
      setErr(step.id === "dates" ? validDeadline(a.deadline, a.startDate) : tr("هذي المعلومة ضرورية"));
      return;
    }
    go(state.step + 1);
  };
  const skip = () => commit({ ...state, skipped: Array.from(new Set([...state.skipped, step.id])), step: state.step + 1 });

  const launch = async () => {
    setBusy(true);
    setErr(null);
    const r = await launchSetup({ uid, teamId: team?.id, projectId: project?.id, state });
    setBusy(false);
    if (r.error) return setErr(tr("ما قدرنا نحفظ: {0}", r.error));
    setState((s) => ({ ...s, completedAt: s.completedAt ?? new Date().toISOString() }));
    setTour(true);
  };

  const teamLink = team?.id ? `${publicBase()}#/login?team=${team.id}` : "";
  const supLink = team?.shareToken ? `${publicBase()}#/supervisor/${team.shareToken}` : "";
  const copy = async (text: string, which: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      set({ invited: true });
    } catch {
      /* المتصفح منع النسخ */
    }
  };

  if (tour) return <WesyTour onDone={() => navigate("/")} />;
  if (!loaded) return <div className="su su--loading" aria-busy="true" />;

  const pct = Math.round((state.step / (STEPS.length - 1)) * 100);
  const isReview = step.id === "review";
  const pending = pendingSteps(a);

  return (
    <div className="su">
      <aside className="su-photo" style={{ backgroundImage: `url(${step.photo})` }} aria-hidden="true">
        <span className="su-shade" />
      </aside>

      <section className="su-panel" aria-labelledby="su-title">
        <div className="su-top">
          <div className="su-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={tr("تقدّم الإعداد")}>
            <i style={{ inlineSize: `${pct}%` }} />
          </div>
          <span className="su-count">{tr("{0} من {1}", state.step + 1, STEPS.length)}</span>
        </div>

        <div className="su-body">
          <h1 id="su-title" className="su-title" data-own-color="">
            {step.title}
          </h1>
          <p className="su-why">{step.why}</p>

          {step.id === "name" && (
            <>
              <Field label={tr("اسمك الكامل")}>
                <input className="su-input" value={a.fullName ?? ""} onChange={(e) => set({ fullName: e.target.value })} autoComplete="name" />
              </Field>
              <Field label={tr("لغة الواجهة")}>
                <Choice
                  label={tr("لغة الواجهة")}
                  value={a.lang}
                  options={[
                    { id: "ar", label: "العربية" },
                    { id: "en", label: "English" },
                  ]}
                  onChange={(v) => {
                    const nextState = { ...state, answers: { ...a, lang: v } };
                    void saveSetup(uid, team?.id, nextState).then(() => {
                      if ((v === "en") !== isEn) setLang(v);
                      else setState(nextState);
                    });
                  }}
                />
              </Field>
            </>
          )}

          {step.id === "academic" && (
            <div className="su-grid">
              <Field label={tr("الجامعة")}>
                <input className="su-input" value={a.university ?? ""} onChange={(e) => set({ university: e.target.value })} />
              </Field>
              <Field label={tr("الكلية")}>
                <input className="su-input" value={a.college ?? ""} onChange={(e) => set({ college: e.target.value })} />
              </Field>
              <Field label={tr("القسم")}>
                <input className="su-input" value={a.department ?? ""} onChange={(e) => set({ department: e.target.value })} />
              </Field>
              <Field label={tr("البرنامج")}>
                <input className="su-input" value={a.program ?? ""} onChange={(e) => set({ program: e.target.value })} />
              </Field>
              <Field label={tr("المستوى")}>
                <select className="su-input" value={a.level ?? ""} onChange={(e) => set({ level: (e.target.value || undefined) as SetupAnswers["level"] })}>
                  <option value="">{tr("اختر")}</option>
                  <option value="undergraduate">{tr("بكالوريوس")}</option>
                  <option value="masters">{tr("ماجستير")}</option>
                  <option value="phd">{tr("دكتوراه")}</option>
                  <option value="other">{tr("غير ذلك")}</option>
                </select>
              </Field>
              <Field label={tr("المنطقة الزمنية")} hint={tr("أخذناها من جهازك، تقدر تغيّرها")}>
                <input className="su-input" dir="ltr" value={a.timezone ?? ""} onChange={(e) => set({ timezone: e.target.value })} />
              </Field>
            </div>
          )}

          {step.id === "mode" && (
            <Choice
              label={step.title}
              value={a.mode}
              options={[
                { id: "team", label: tr("مع فريق") },
                { id: "individual", label: tr("لحالي") },
              ]}
              onChange={(v) => set({ mode: v })}
            />
          )}

          {step.id === "dates" && (
            <div className="su-grid">
              <Field label={tr("موعد التسليم النهائي (ضروري)")}>
                <input className="su-input" type="date" value={a.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value })} />
              </Field>
              <Field label={tr("تاريخ بداية المشروع (اختياري)")}>
                <input className="su-input" type="date" value={a.startDate ?? ""} onChange={(e) => set({ startDate: e.target.value })} />
              </Field>
            </div>
          )}

          {step.id === "upload" && (
            <SetupUpload teamId={team?.id} projectId={project?.id} uid={currentUser?.id} onCount={(n) => n !== (a.uploaded ?? 0) && set({ uploaded: n })} />
          )}

          {step.id === "project" && (
            <div className="su-grid">
              <Field label={tr("عنوان البحث")}>
                <input className="su-input" value={a.title ?? ""} onChange={(e) => set({ title: e.target.value })} />
              </Field>
              <Field label={tr("نوع البحث")}>
                <select className="su-input" value={a.researchType ?? ""} onChange={(e) => set({ researchType: e.target.value as SetupAnswers["researchType"] })}>
                  <option value="">{tr("ما أدري للحين")}</option>
                  <option value="quantitative">{tr("كمّي")}</option>
                  <option value="qualitative">{tr("نوعي")}</option>
                  <option value="mixed-methods">{tr("مختلط")}</option>
                </select>
              </Field>
              <Field label={tr("الموضوع بسطر")}>
                <input className="su-input" value={a.topic ?? ""} onChange={(e) => set({ topic: e.target.value })} />
              </Field>
            </div>
          )}

          {step.id === "invite" && (
            <div className="su-links">
              {teamLink && (
                <div className="su-link">
                  <b>{tr("رابط الفريق")}</b>
                  <div className="su-link__row">
                    <Button size="s" variant="secondary" icon={copied === "team" ? <Check size={16} /> : <Copy size={16} />} onClick={() => void copy(teamLink, "team")}>
                      {copied === "team" ? tr("تم النسخ") : tr("انسخ الرابط")}
                    </Button>
                    <a
                      className="ds-btn ds-btn--secondary ds-btn--s"
                      href={`https://wa.me/?text=${encodeURIComponent(tr("انضموا لفريق بحثنا على Wesync عشان نشتغل على البحث مع بعض: {0}", teamLink))}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => set({ invited: true })}
                    >
                      <MessageCircle size={16} aria-hidden="true" />
                      <span>{tr("واتساب")}</span>
                    </a>
                  </div>
                </div>
              )}
              {supLink && (
                <div className="su-link">
                  <b>{tr("رابط المشرف/ة (يشوف ويعلّق بس)")}</b>
                  <div className="su-link__row">
                    <Button size="s" variant="secondary" icon={copied === "sup" ? <Check size={16} /> : <Copy size={16} />} onClick={() => void copy(supLink, "sup")}>
                      {copied === "sup" ? tr("تم النسخ") : tr("انسخ الرابط")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step.id === "drive" && (
            <div className="su-links">
              <Button
                variant="secondary"
                onClick={() => {
                  set({ drive: true });
                  navigate("/drive");
                }}
              >
                {tr("افتح ربط قوقل درايف")}
              </Button>
              <p className="su-why">{tr("نطلب أقل صلاحية، وما نقول «مربوط» إلا بعد ما ينجح الربط فعلًا. الإعداد ينحفظ وترجع تكمل.")}</p>
            </div>
          )}

          {step.id === "notify" && (
            <Choice
              label={step.title}
              value={a.emailReminders === undefined ? undefined : a.emailReminders ? "on" : "off"}
              options={[
                { id: "on", label: tr("ذكّروني بالإيميل قبل المواعيد") },
                { id: "off", label: tr("بدون تذكير بالإيميل") },
              ]}
              onChange={(v) => set({ emailReminders: v === "on" })}
            />
          )}

          {isReview && (
            <div className="su-review">
              <ul className="su-sum">
                {STEPS.slice(0, -1).map((s, i) => (
                  <li key={s.id}>
                    <span className={`su-sum__dot ${isFilled(s.id, a) ? "is-on" : ""}`} aria-hidden="true">
                      {isFilled(s.id, a) && <Check size={14} />}
                    </span>
                    <span className="su-sum__t">{s.title}</span>
                    <button type="button" className="su-sum__edit" onClick={() => go(i)}>
                      {isFilled(s.id, a) ? tr("عدّل") : tr("كمّل")}
                    </button>
                  </li>
                ))}
              </ul>
              {pending.length > 0 && <p className="su-why">{tr("الناقص يظهر لكم بالمساحة («معلومات ناقصة») وتكملونه متى ما بغيتوا.")}</p>}
            </div>
          )}
          {err && (
            <p className="su-err" role="alert">
              {err}
            </p>
          )}
        </div>

        <div className="su-foot">
          {state.step > 0 && (
            <Button variant="quiet" icon={<Back size={18} />} onClick={() => go(state.step - 1)}>
              {tr("رجوع")}
            </Button>
          )}
          <span className="su-foot__spacer" />
          {!step.required && !isFilled(step.id, a) && (
            <Button variant="quiet" onClick={skip}>
              {tr("تخطّ")}
            </Button>
          )}
          {isReview ? (
            <Button loading={busy} onClick={() => void launch()}>
              {state.completedAt ? tr("حفظ التعديلات") : tr("ابدأ مساحة بحثك")}
            </Button>
          ) : (
            <Button icon={<Next size={18} />} onClick={next}>
              {tr("التالي")}
            </Button>
          )}
        </div>
        {state.completedAt && !isReview && (
          <Link className="su-later" to="/">
            {tr("رجوع للرئيسية")}
          </Link>
        )}
      </section>
    </div>
  );
}


/** خطوة الرفع: نفس لوحة ملفات المتطلبات (/documents) بشكل مختصر. الملفات تنحفظ كملفات متطلبات وتنقرأ مباشرة */
function SetupUpload({ teamId, projectId, uid, onCount }: { teamId?: string | null; projectId?: string | null; uid?: string | null; onCount: (n: number) => void }) {
  const api = useReqDocs({ teamId, projectId, uid });
  const n = api.docs.length;
  const report = useRef(onCount);
  useEffect(() => {
    report.current = onCount;
  });
  useEffect(() => {
    if (!api.loading) report.current(n);
  }, [n, api.loading]);
  return (
    <div className="su-docs">
      <DropZone api={api} compact />
      {(api.docs.length > 0 || api.pending.length > 0) && <DocList api={api} />}
      <p className="su-why">{n ? tr("رفعت {0} ملف. ويسي يقرأها، وتقدر تكمل الإعداد.", n) : tr("ابدأ بالروبرك إذا عندك. تقدر تضيف الباقي بعدين من «ملفات المتطلبات».")}</p>
      <DocToasts api={api} />
    </div>
  );
}
