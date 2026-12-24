import { useState } from "react";
import PopCard from "./ui/PopCard";
import { Download, MoreVertical, PlusSquare, Share } from "lucide-react";
import { useInstallApp } from "../hooks/useInstallApp";
import { tr } from "../lib/i18n";

type Variant = "dark" | "light";

const btn: Record<Variant, string> = {
  dark: "border-white/20 bg-white/[0.07] text-white/85 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-md hover:bg-white/10",
  light: "border-brand-200 bg-paper text-brand-800 hover:bg-surface-muted",
};

/** زر "ثبّتوا التطبيق" — يخفي نفسه لو التطبيق مثبّت أصلًا. أندرويد: نافذة التثبيت مباشرة. آيفون: خطوات مصوّرة. */
export default function InstallAppButton({ variant = "dark", className = "" }: { variant?: Variant; className?: string }) {
  const { mode, install } = useInstallApp();
  const [open, setOpen] = useState(false);
  if (mode === "installed") return null;

  const onClick = async () => {
    if (mode === "prompt") await install();
    else setOpen(true);
  };

  const steps: [string, typeof Share?][] =
    mode === "ios"
      ? [[tr("اضغطوا زر المشاركة أسفل سفاري"), Share], [tr("مرّروا لتحت واختاروا «إضافة إلى الشاشة الرئيسية»"), PlusSquare], [tr("اضغطوا «إضافة»")]]
      : mode === "ios-other-browser"
        ? [[tr("افتحوا الموقع بسفاري")], [tr("زر المشاركة، وبعده «إضافة إلى الشاشة الرئيسية»"), Share]]
        : [[tr("افتحوا قائمة المتصفح"), MoreVertical], [tr("اختاروا «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»")]];
  const tile = className.includes("nv-p");

  return (
    <>
      <button type="button" onClick={onClick} className={tile ? className : `inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${btn[variant]} ${className}`}>
        <i aria-hidden><Download size={tile ? 22 : 14} /></i><span>{tr("ثبّتوا التطبيق على جوالكم")}</span>
      </button>
      {open && (
        <PopCard
          onClose={() => setOpen(false)}
          photo="/pic/o4.webp"
          focus="40% 50%"
          title={tr("Wesync على شاشتكم الرئيسية")}
          text={tr("يفتح بملء الشاشة مثل أي تطبيق، وبدون ما تنزّلون شي من المتجر.")}
          actions={<button type="button" className="pc-go" data-first onClick={() => setOpen(false)}>{tr("تمام")}</button>}
        >
          <ol className="pc-st">
            {steps.map(([t, Ic], i) => <li key={t}><i aria-hidden>{i + 1}</i><span>{t}</span>{Ic && <Ic size={22} aria-hidden />}</li>)}
          </ol>
        </PopCard>
      )}
    </>
  );
}
