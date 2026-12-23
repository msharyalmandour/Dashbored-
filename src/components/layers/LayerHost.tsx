import PixelSky from "../wesychat/PixelSky";
import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { UNSAFE_LocationContext, useLocation, useNavigate, useNavigationType, type Location } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import clsx from "clsx";
import { layerTitle, menuItemFor } from "../../lib/appMenu";
import RouteFallback from "../ui/RouteFallback";
import { tr } from "../../lib/i18n";
import { replay } from "../motion/useAlive";

/* الطبقات (2026-12-09، طلب المالك «تطبيق واحد»): الرئيسية تبقى تحت دايمًا، وأي قسم ينفتح فوقها كطبقة.
   - الرابط نفسه ما تغيّر (HashRouter): /tasks يبقى /tasks — يعني الروابط والإشعارات والرجوع بالمتصفح تشتغل.
   - آخر MAX طبقات تبقى «حيّة» مخفية: لو رجعتوا لها تلقونها مثل ما تركتوها (المكتوب، المكان بالصفحة، التبويب).
   - كل طبقة تشوف «موقعها» هي (LocationContext) عشان الصفحات المخفية ما تتأثر بالتنقل. */

const MAX = 5;

interface Cached {
  key: string;
  element: ReactNode;
  location: Location;
}

/** مفتاح الطبقة: القسم بالقائمة (تبويبات القسم الداخلية مثل /project/files = نفس الطبقة)، وإلا المسار نفسه */
export const layerKey = (pathname: string) => {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return "/";
  return menuItemFor(path)?.to ?? path;
};

export function useLayerCache(outlet: ReactNode, location: Location) {
  const cache = useRef<Map<string, Cached>>(new Map());
  const key = layerKey(location.pathname);
  if (key !== "/" && outlet) {
    // نحدّث عنصر الطبقة الحالية (البحث ?tab= يتغيّر) ونخليها آخر وحدة بالترتيب
    cache.current.delete(key);
    cache.current.set(key, { key, element: outlet, location });
    while (cache.current.size > MAX) cache.current.delete(cache.current.keys().next().value!);
  }
  return { layers: [...cache.current.values()], current: key === "/" ? null : key, forget: (k: string) => cache.current.delete(k) };
}

export default function LayerHost({
  layers,
  current,
  onMenu,
  renderChrome,
}: {
  layers: Cached[];
  current: string | null;
  onMenu: () => void;
  /** يلف محتوى كل طبقة (مشهد القسم + تبويبات القسم) — يتنادى داخل موقع الطبقة نفسها */
  renderChrome: (content: ReactNode, key: string) => ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const open = !!current;
  const wasOpen = useRef(false);
  const opening = open && !wasOpen.current;
  useEffect(() => {
    wasOpen.current = open;
  }, [open]);

  // الصفحة المفتوحة من قبل ترجع بحركتها. أول فتح ما يحتاج: حركتها تشتغل لحالها
  const seen = useRef(new Set<string>());
  const stack = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!current) return;
    if (seen.current.has(current)) replay(stack.current?.querySelector(".ly-page.on") ?? null);
    seen.current.add(current);
  }, [current]);

  // الصفحة تحت ما تتحرك وهي مغطاة، والتركيز يروح للطبقة
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, [open]);

  const close = () => navigate("/");
  const back = () => {
    // دخلتوا مباشرة على الرابط (ما فيه صفحة قبلها بالتطبيق) → الرجوع يودّي للرئيسية
    if (location.key === "default") navigate("/");
    else navigate(-1);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // نوافذ ثانية مفتوحة (ويسي، حوار) تقفل نفسها أول
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      navigate("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, navigate]);

  if (!layers.length) return null;
  const recent = layers.filter((l) => {
    const item = menuItemFor(l.location.pathname);
    // المخفي بالقائمة (مساحة المشروع، المهارات) صار داخل ويسي، فما يطلع تبويب لحاله
    return item && (!item.hidden || l.key === current);
  }).slice(-4).reverse();

  return (
    <div className={clsx("ly-root", open && "on")} aria-hidden={!open}>
      <div className="ly-scrim" onClick={close} aria-hidden />
      <section className={clsx("ly-sheet", opening && "opening")} role="dialog" aria-modal="false" aria-label={current ? layerTitle(current) : tr("قسم")}>
        <header className="ly-bar">
          <button type="button" className="ly-ic" onClick={back} aria-label={tr("رجوع")} title={tr("رجوع")}>
            <ArrowRight size={18} className="ltr:rotate-180" />
          </button>
          <b className="ly-title" dir="auto">
            {current ? layerTitle(current) : ""}
          </b>
          {recent.length > 1 && (
            <nav className="ly-tabs" aria-label={tr("الأقسام المفتوحة")}>
              {recent.map((l) => (
                <button key={l.key} type="button" className={clsx("ly-tab", l.key === current && "on")} onClick={() => navigate(`${l.location.pathname}${l.location.search}`)} aria-current={l.key === current ? "page" : undefined}>
                  {layerTitle(l.key)}
                </button>
              ))}
            </nav>
          )}
          <span className="flex-1" />
          <button type="button" className="ly-ic" onClick={onMenu} aria-label={tr("كل الأقسام")} title={tr("كل الأقسام")}>
            <Menu size={18} />
          </button>
          <button type="button" className="ly-ic" onClick={close} aria-label={tr("إغلاق والرجوع للرئيسية")} title={tr("الرئيسية")}>
            <X size={18} />
          </button>
        </header>
        {/* أرضية كل الصفحات: بكسلات زرقا تتحرك تحت (ويسي عنده سماه) */}
        {open && !current?.startsWith("/wesy") && <PixelSky low deep className="ly-ground" />}
        <div className="ly-stack" ref={stack}>
          {layers.map((l) => {
            const on = l.key === current;
            return (
              <UNSAFE_LocationContext.Provider key={l.key} value={{ location: on ? location : l.location, navigationType }}>
                <div className={clsx("ly-page", on && "on")} data-ly-scroll inert={!on} aria-hidden={!on}>
                  <main className="ly-main">
                    {renderChrome(
                      <Suspense fallback={<RouteFallback />}>{l.element}</Suspense>,
                      (on ? location : l.location).pathname,
                    )}
                  </main>
                </div>
              </UNSAFE_LocationContext.Provider>
            );
          })}
        </div>
      </section>
    </div>
  );
}
