import { useEffect, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { pageSceneFor, type PageScene as Scene } from "../../data/pageScenes";
import { openAgent } from "../../lib/agentBus";
import { tr } from "../../lib/i18n";
import PixelWesy from "../brand/PixelWesy";
import { ART } from "./art";

/** الصفحات اللي شافوا مشهدها من فتحوا الموقع */
const seen = new Set<string>();

/** أول كل صفحة: سماء بلونها، ورسمتها تتحرك مرة وحدة، وويسي يقول وش تسوون هنا */
export default function PageScene() {
  const s = pageSceneFor(useLocation().pathname);
  return s && <SceneCard key={s.path} s={s} />;
}

function SceneCard({ s }: { s: Scene }) {
  const [small] = useState(() => seen.has(s.path));
  useEffect(() => {
    seen.add(s.path);
  }, [s.path]);
  return (
    <aside className={small ? "psc sm" : "psc"} style={{ "--c": s.c } as CSSProperties} aria-label={tr("ويسي")}>
      <i className="psc-sun" aria-hidden />
      <i className="psc-cl" aria-hidden />
      <i className="psc-cl b" aria-hidden />
      <PixelWesy className="psc-w" act={s.act} rounds={small ? 1 : 2} />
      <i className="psc-hill" aria-hidden />
      <svg className="psc-art" viewBox="0 0 200 150" aria-hidden fill="none" stroke="#14171F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">{ART[s.art]}</svg>
      <div className="psc-say">
        <p>{tr(s.say)}</p>
        <button type="button" onClick={() => openAgent()}>{tr("اسأل ويسي")}</button>
      </div>
    </aside>
  );
}
