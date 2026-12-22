import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { heroFor } from "../../data/heroes";
import { pageSceneFor } from "../../data/pageScenes";
import { openAgent } from "../../lib/agentBus";
import { tr } from "../../lib/i18n";
import PixelWesy from "../brand/PixelWesy";
import PageScene from "../scene/PageScene";
import { HeroSlots } from "./slot";

/** إطار الصفحة: صورة كبيرة عليها العنوان وأرقام الصفحة، ثم التبويبات، ثم المحتوى */
export default function PageHero({ tabs, children }: { tabs: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation();
  // نفس استثناءات المشهد (محضر مفتوح، استبيان يتعدّل): بدون راس
  // المحضر الجديد له راسه، بدون صورة ولا مشهد
  const bare = pathname === "/meeting-minutes/new";
  const h = bare ? null : pageSceneFor(pathname) || pathname === "/desk" || pathname === "/pulse" || pathname.startsWith("/team/") ? heroFor(pathname) : null;
  const [data, setData] = useState<HTMLElement | null>(null);
  const [acts, setActs] = useState<HTMLElement | null>(null);
  return (
    <HeroSlots.Provider value={{ data: h ? data : null, acts: h ? acts : null }}>
      {h ? (
        <header className="psh" key={h.path}>
          <div className="psh-pic" aria-hidden><img src={h.img} alt="" style={{ objectPosition: h.at }} decoding="async" fetchPriority="high" /></div>
          <div className="psh-copy">
            <h1 data-own-color="">{tr(h.title)}</h1>
            <p>{tr(h.line)}</p>
            <div className="psh-do">
              <div ref={setActs} className="psh-acts" />
              <button type="button" className="psh-ask" onClick={() => openAgent()}>
                <PixelWesy head act="wave" rounds={2} size={34} />
                {tr("اسأل ويسي")}
              </button>
            </div>
          </div>
          <div ref={setData} className="psh-data" />
        </header>
      ) : bare ? null : (
        <PageScene />
      )}
      {tabs}
      {children}
    </HeroSlots.Provider>
  );
}
