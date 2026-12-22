/** تحميل الصفحة قبل الضغطة: أول ما الأصبع أو الماوس يلمس الرابط نبدأ ننزّل ملفها، فتفتح على طول */
type Load = () => Promise<unknown>;

const saveData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

export function installPrefetch(pages: Record<string, Load>): () => void {
  const done = new Set<string>();
  const warm = (path: string) => {
    const load = pages[path];
    if (!load || done.has(path)) return;
    done.add(path);
    load().catch(() => done.delete(path));
  };
  const onIntent = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.('a[href^="#/"]');
    if (a) warm(a.getAttribute("href")!.slice(1).split("?")[0]);
  };
  const events = ["pointerover", "pointerdown", "focusin"] as const;
  events.forEach((n) => document.addEventListener(n, onIntent, { passive: true }));
  // الأقسام الرئيسية: لما المتصفح يفضى (ونوقف لو الجوال على توفير البيانات)
  const idle = window.setTimeout(() => {
    if (!saveData()) ["/", "/proposal", "/team", "/tasks"].forEach(warm);
  }, 5000);
  return () => {
    clearTimeout(idle);
    events.forEach((n) => document.removeEventListener(n, onIntent));
  };
}
