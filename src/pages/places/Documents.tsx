import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, tr } from "../../lib/i18n";
import { summarize } from "../../lib/reqDocs";
import { useReqDocs } from "../../components/docs/useReqDocs";
import { DocList, DocToasts, DropZone, TypeGuide } from "../../components/docs/ReqDocsPanel";
import "../../styles/req-docs.css";

/* ملفات المتطلبات (المرحلة ٨، القسم ٤). شاشة وحدة على الآيباد والكمبيوتر:
   شريط بصورة فوق، وتحته عمودين: الرفع ووش ترفع | القائمة (تتمرّر داخل صندوقها). الجوال يتمرّر عادي. */

const Arrow = isEn ? ArrowRight : ArrowLeft;

export default function DocumentsPage() {
  const { currentUser, team } = useAuth();
  const { project } = useResearchProject();
  const api = useReqDocs({ teamId: team?.id, projectId: project?.id, uid: currentUser?.id });
  const s = summarize(api.docs);
  // مجموع آخر تحليل لكل ملف موجود
  const done = api.docs.map((d) => api.analyses[d.id]).filter((a) => a && a.status === "done");
  const found = done.reduce((n, a) => n + a!.requirement_count, 0);
  const needs = done.reduce((n, a) => n + Number(a!.summary?.needs_confirmation ?? 0), 0);
  const conflicts = done.reduce((n, a) => n + a!.conflict_count, 0);

  return (
    <div className="rdoc">
      <header className="rdoc-hero" style={{ backgroundImage: "url(/ph/w4.webp)" }}>
        <span className="pl-shade" aria-hidden="true" />
        <div className="rdoc-hero__body">
          <h1 className="rdoc-hero__title" data-own-color="">
            {tr("ملفات المتطلبات")}
          </h1>
          <p className="rdoc-hero__text">{tr("ارفع الروبرك وكل ملف فيه متطلبات بحثك. ويسي يقرأ كل ملف أول ما يوصل.")}</p>
        </div>
        <div className="rdoc-hero__stats" aria-live="polite">
          <span>{tr("{0} ملف", s.count)}</span>
          <span className={s.hasRubric ? "is-ok" : ""}>{s.hasRubric ? tr("الروبرك موجود") : tr("الروبرك ناقص")}</span>
        </div>
      </header>

      <div className="rdoc-cols">
        <section className="rdoc-col rdoc-col--add" aria-label={tr("رفع الملفات")}>
          <DropZone api={api} />
          <TypeGuide className="rdoc-guide--wide" />
        </section>
        <section className="rdoc-col rdoc-col--list" aria-label={tr("ملفات المتطلبات")}>
          <div className="rdoc-col__head">
            <h2>{tr("ملفاتك")}</h2>
            <Link to="/project/requirements" className="rdoc-next">
              {tr("المتطلبات")}
              <Arrow size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="rdoc-scroll">
            <DocList api={api} />
          </div>
          <TypeGuide className="rdoc-guide--phone" />
          {found > 0 ? (
            <Link to="/project/requirements" className="rdoc-result" data-testid="rdoc-result">
              <span>
                <b>{tr("{0} متطلب طلع من ملفاتك", found)}</b>
                <span>
                  {[needs ? tr("{0} تحتاج تأكيد", needs) : "", conflicts ? tr("{0} تعارض بين الملفات", conflicts) : "", tr("كل واحد معه ملفه وصفحته")].filter(Boolean).join(" · ")}
                </span>
              </span>
              <Arrow size={18} aria-hidden="true" />
            </Link>
          ) : (
            <p className="rdoc-foot">{tr("ويسي يطلّع من كل ملف المتطلبات والدرجات والمواعيد، كل واحد بصفحته ونصه. ما يعتمد شي قبل تأكيدك.")}</p>
          )}
        </section>
      </div>
      <DocToasts api={api} />
    </div>
  );
}
