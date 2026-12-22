import { Link } from "react-router-dom";
import { tr } from "../lib/i18n";

/** 404: الصفحة الضايعة نفسها تمشي وتوقف، وزر واحد يرجعهم */
export default function NotFound() {
  return (
    <div className="nf">
      <svg viewBox="0 0 200 230" aria-hidden>
        <g className="nf-legs" fill="none" stroke="#0E1220" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
          <path className="a" d="M82 150c-4 22 2 34-2 56h-17" />
          <path className="b" d="M122 150c6 20-2 36 4 56h-17" />
        </g>
        <g className="nf-body">
          <path d="M52 22 122 8l36 30-12 112-104 6z" fill="#0E1220" strokeLinejoin="round" stroke="#0E1220" strokeWidth="8" />
          <path d="m122 8 2 32 34-2z" fill="#4C8DF6" />
          <g fill="#fff"><path d="M62 78c10-6 22-5 30 2-2 12-9 18-17 18s-13-8-13-20z" /><path d="M106 78c9-6 21-6 29 1-2 12-8 18-16 18s-13-8-13-19z" /></g>
          <g fill="#0E1220" className="nf-eyes"><circle cx="78" cy="87" r="6" /><circle cx="121" cy="86" r="6" /></g>
          <path d="M84 122c10-5 20-5 30 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </g>
      </svg>
      <h1>{tr("الصفحة ضاعت…")}</h1>
      <p>{tr("يمكن انحذفت، أو الرابط ناقص.")}</p>
      <Link to="/">{tr("ارجعوا للرئيسية")}</Link>
    </div>
  );
}
