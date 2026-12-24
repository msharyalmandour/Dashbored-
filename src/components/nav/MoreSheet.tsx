import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { ArrowRight, Compass, CreditCard, Flag, LogOut, PersonStanding, RefreshCw, ScrollText, Search, Volume2, X, type LucideIcon } from "lucide-react";
import AvatarPicker from "../AvatarPicker";
import IdeaButton from "../IdeaButton";
import InstallAppButton from "../InstallAppButton";
import Avatar from "../ui/Avatar";
import { useAuth } from "../../context/AuthContext";
import { themes, useTheme } from "../../context/ThemeContext";
import { isEn, setLang, tr } from "../../lib/i18n";
import { motionReduced } from "../../lib/motionPref";
import { answerMotion } from "../../lib/motionOn";
import { morePages } from "../../lib/navSections";
import { isSoundEnabled, isSyncSoundOn, setSoundEnabled, setSyncSoundOn } from "../../lib/sound";

function Pick<T extends string>({ label, value, items, onChange }: { label: string; value: T; items: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="mrs-r" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div className="mrs-seg">
        {items.map((it) => (
          <button key={it.id} type="button" role="radio" aria-checked={value === it.id} onClick={() => value !== it.id && onChange(it.id)}>{it.label}</button>
        ))}
      </div>
    </div>
  );
}

function Switch({ icon: Icon, label, on, onChange }: { icon: LucideIcon; label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="mrs-r" onClick={() => onChange(!on)}>
      <Icon size={22} aria-hidden /><span>{label}</span><i aria-hidden />
    </button>
  );
}

/** «المزيد»: صفحة كاملة داخل القائمة (كانت مربع يغطي الأقسام) */
export default function MoreSheet({ onBack, onGo }: { onBack: () => void; onGo: () => void }) {
  const { currentUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [sound, setSound] = useState(isSoundEnabled);
  const [sync, setSync] = useState(isSyncSoundOn);
  const [calm, setCalm] = useState(motionReduced);
  const [picker, setPicker] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
  }, []);
  if (!currentUser) return null;

  const tile = (to: string, icon: ReactNode, label: string) => (
    <NavLink key={to} to={to} onClick={onGo} className="nv-p"><i aria-hidden>{icon}</i><span>{label}</span></NavLink>
  );
  return (
    <div className="mrs" role="region" aria-label={tr("المزيد")}>
      <header className="mrs-h">
        <button ref={back} type="button" className="nv-x" onClick={onBack} aria-label={tr("رجوع للأقسام")}><ArrowRight size={24} className="ltr:rotate-180" /></button>
        <h2>{tr("المزيد")}</h2>
        <button type="button" className="nv-x" onClick={onGo} aria-label={tr("إغلاق القائمة")}><X size={24} /></button>
      </header>
      <div className="mrs-b">
        <button type="button" className="mrs-me" onClick={() => setPicker(true)}>
          <Avatar initials={currentUser.initials} name={currentUser.name} avatar={currentUser.avatar} px={64} />
          <span><b dir="auto">{currentUser.name}</b><small>{tr("غيّروا شكلكم اللي يشوفه الفريق")}</small></span>
        </button>
        <NavLink to="/ambassador" onClick={onGo} className="mrs-amb">
          <img src="/pic/t2.webp" alt="" loading="lazy" decoding="async" />
          <span><b>{tr("صيروا سفراء Wesync")}</b><small>{tr("أشهر مجانية")}</small></span>
        </NavLink>
        <div className="nv-g">
          <button type="button" className="nv-p" onClick={() => (onGo(), window.dispatchEvent(new Event("nursync:open-command-palette")))}>
            <i aria-hidden><Search size={22} /></i><span>{tr("انتقلوا بسرعة")}</span>
          </button>
          {tile("/receipts", <ScrollText size={22} />, tr("سجل رحلتكم"))}
          {tile("/start", <Flag size={22} />, tr("بدأتوا قبل؟"))}
          {tile("/guide", <Compass size={22} />, tr("دليل الطالب"))}
          {morePages.filter((p) => !p.hideInNav).map((p) => tile(p.to, p.to === "/pricing" ? <CreditCard size={22} /> : <p.icon size={22} />, p.label))}
          <IdeaButton className="nv-p" />
          <InstallAppButton className="nv-p" />
        </div>
        <section className="mrs-set">
          <h3>{tr("على ذوقكم")}</h3>
          <Pick label={tr("المظهر")} value={theme} items={themes.map((t) => ({ id: t.id, label: t.label }))} onChange={setTheme} />
          <Pick label={tr("اللغة")} value={isEn ? "en" : "ar"} items={[{ id: "ar", label: "عربي" }, { id: "en", label: "English" }]} onChange={setLang} />
          <Switch icon={Volume2} label={tr("أصوات التفاعل")} on={sound} onChange={(v) => (setSoundEnabled(v), setSound(v))} />
          <Switch icon={RefreshCw} label={tr("أصوات اللحظات الكبيرة")} on={sync} onChange={(v) => (setSyncSoundOn(v), setSync(v))} />
          <Switch icon={PersonStanding} label={tr("قلّل الحركة")} on={calm} onChange={(v) => (setCalm(v), void answerMotion(currentUser.id, !v))} />
        </section>
        <button type="button" className="mrs-out" onClick={logout}><LogOut size={20} aria-hidden />{tr("تسجيل الخروج")}</button>
      </div>
      <AvatarPicker open={picker} onClose={() => setPicker(false)} />
    </div>
  );
}
