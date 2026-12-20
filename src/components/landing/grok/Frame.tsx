import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import WLogo from "../../brand/WLogo";
import { isEn, setLang, tr } from "../../../lib/i18n";
import { legalDocs, type LegalDocId } from "../../../lib/legal";
import { TRIAL_DAYS } from "../../../lib/plans";
import { scrollToId } from "./reveal";
import "../../../styles/landing-grok.css";

const DOCS: LegalDocId[] = ["terms", "privacy", "refund", "contact"];

export default function GrokFrame({
  children,
  current,
  title,
}: {
  children: ReactNode;
  current: "home" | "pricing";
  title: string;
}) {
  useEffect(() => {
    const prevTitle = document.title;
    const prevBg = document.body.style.backgroundColor;
    document.title = title;
    document.body.style.backgroundColor = "var(--wx-black)";
    const root = document.documentElement;
    const sync = () => root.toggleAttribute("data-page-hidden", document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.title = prevTitle;
      document.body.style.backgroundColor = prevBg;
      document.removeEventListener("visibilitychange", sync);
      root.removeAttribute("data-page-hidden");
    };
  }, [title]);

  return (
    <div className="gk">
      <button type="button" className="gk-skip-link" onClick={() => document.getElementById("gk-main")?.focus()}>
        {tr("تخطَّ إلى المحتوى")}
      </button>
      <header className="gk-nav">
        <div className="gk-wrap gk-nav-in">
          <Link to="/" className="gk-brand" aria-label={tr("Wesync، الصفحة الرئيسية")}>
            <WLogo size={32} />
          </Link>
          <nav className="gk-nav-links" aria-label={tr("تنقّل الصفحة")}>
            {current === "home" ? (
              <>
                <button type="button" onClick={() => scrollToId("gk-how")}>{tr("كيف يشتغل")}</button>
                <button type="button" onClick={() => scrollToId("gk-preview")}>{tr("سويناه لك")}</button>
                <button type="button" onClick={() => scrollToId("gk-stages")}>{tr("المراحل")}</button>
                <button type="button" onClick={() => scrollToId("gk-pricing")}>{tr("الأسعار")}</button>
                <button type="button" onClick={() => scrollToId("gk-faq")}>{tr("الأسئلة")}</button>
              </>
            ) : (
              <Link to="/">{tr("الصفحة الرئيسية")}</Link>
            )}
          </nav>
          <div className="gk-nav-end">
            <button
              type="button"
              className="gk-lang"
              onClick={() => setLang(isEn ? "ar" : "en")}
              aria-label={isEn ? "التبديل للعربية" : "Switch to English"}
              lang={isEn ? "ar" : "en"}
            >
              {isEn ? "ع" : "EN"}
            </button>
            <Link to="/login" className="gk-login">{tr("دخول")}</Link>
            <Link to="/login?signup=1" className="gk-nav-start">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
          </div>
        </div>
      </header>
      <main id="gk-main" tabIndex={-1}>
        {children}
      </main>
      {current === "home" && (
        <div className="gk-sticky-cta">
          <Link to="/login?signup=1" className="gk-btn gk-btn-primary">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
        </div>
      )}
      <footer className="gk-foot">
        <div className="gk-wrap gk-foot-in">
          <Link to="/" className="gk-brand" aria-label={tr("Wesync، الصفحة الرئيسية")}>
            <WLogo size={28} />
          </Link>
          <p>{tr("ويسي يرتّب، وأنتم تكتبون.")}</p>
          <nav aria-label={tr("صفحات قانونية")}>
            {DOCS.map((id) => (
              <Link key={id} to={`/legal/${id}`}>{legalDocs[id].title}</Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
