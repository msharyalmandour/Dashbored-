import { Suspense, lazy, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Image as ImageIcon, Paperclip, Pin, PinOff, Search, X } from "lucide-react";
import WesyLoad from "../brand/WesyLoad";
import PixelWesy from "../brand/PixelWesy";
import { useModal } from "../../hooks/useModal";
import { GROUPS, SKILLS, type SkillGroup } from "../../lib/wesyChat/skills";
import { tr } from "../../lib/i18n";

const Project = lazy(() => import("../../pages/Project"));
const AgentSkills = lazy(() => import("../../pages/AgentSkills"));

type Tab = "skills" | "project" | "talk";

/** كل شي يسويه ويسي، من داخل المحادثة: المهارات، ومساحة المشروع، والمناقشة (كانت أقسام وبطاقات برّا) */
export default function SkillSheet({ host, active, pins, onPin, onPick, onFiles, onImages, onClose }: {
  host: HTMLElement;
  active: string | null;
  pins: string[];
  onPin: (id: string) => void;
  onPick: (id: string) => void;
  onFiles: () => void;
  onImages: () => void;
  onClose: () => void;
}) {
  const box = useModal<HTMLDivElement>(onClose);
  const [tab, setTab] = useState<Tab>("skills");
  const [group, setGroup] = useState<SkillGroup>("research");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? SKILLS.filter((s) => `${s.label} ${s.desc}`.toLowerCase().includes(n)) : SKILLS.filter((s) => s.group === group);
  }, [q, group]);

  return createPortal(
    <div ref={box} className="wsk" role="dialog" aria-modal="true" aria-label={tr("وش يسوي لكم ويسي؟")}>
      <header className="wsk-h">
        <button type="button" data-first className="wsk-x" onClick={onClose} aria-label={tr("رجوع للمحادثة")}><ArrowRight size={24} className="ltr:rotate-180" /></button>
        <div className="wsk-tabs" role="tablist" aria-label={tr("أقسام ويسي")}>
          {([["skills", tr("المهارات")], ["project", tr("مشروعكم")], ["talk", tr("المناقشة")]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <PixelWesy act="cheer" size={64} />
      </header>
      <div className="wsk-b" key={tab}>
        {tab !== "skills" ? (
          <Suspense fallback={<WesyLoad />}>{tab === "project" ? <Project inside /> : <AgentSkills />}</Suspense>
        ) : (
          <>
            <div className="wsk-up">
              <button type="button" onClick={onFiles}><Paperclip size={22} aria-hidden /><b>{tr("ملف")}</b><small dir="ltr">PDF · Word · Excel</small></button>
              <button type="button" onClick={onImages}><ImageIcon size={22} aria-hidden /><b>{tr("صورة")}</b><small>{tr("تعليمات أو جدول")}</small></button>
            </div>
            <label className="wsk-q">
              <Search size={20} aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("وش تبون تسوون؟")} aria-label={tr("ابحثوا بالمهارات")} />
              {q && <button type="button" onClick={() => setQ("")} aria-label={tr("امسح البحث")}><X size={18} /></button>}
            </label>
            {!q.trim() && (
              <div className="wsk-g" role="tablist" aria-label={tr("نوع المهارة")}>
                {GROUPS.map((g) => <button key={g.id} type="button" role="tab" aria-selected={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</button>)}
              </div>
            )}
            <ul className="wsk-l">
              {list.map((s) => (
                <li key={s.id}>
                  <button type="button" className="wsk-s" aria-pressed={active === s.id} onClick={() => onPick(s.id)}>
                    <s.icon size={24} aria-hidden /><b>{s.label}</b><small>{s.desc}</small>
                  </button>
                  <button type="button" className="wsk-p" aria-pressed={pins.includes(s.id)} onClick={() => onPin(s.id)} aria-label={pins.includes(s.id) ? tr("شيل {0} من جنب الخانة", s.label) : tr("ثبّت {0} جنب الخانة", s.label)}>
                    {pins.includes(s.id) ? <PinOff size={18} /> : <Pin size={18} />}
                  </button>
                </li>
              ))}
            </ul>
            {!list.length && <p className="wsk-0">{tr("ما فيه مهارة بهالاسم. اكتبوا طلبكم لويسي مباشرة.")}</p>}
          </>
        )}
      </div>
    </div>,
    host,
  );
}
