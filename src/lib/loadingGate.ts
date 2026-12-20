/* بوابة التحميل الأول (P2-B): شاشة العلامة الكاملة (AppSplash/BrandLoader) مرة وحدة
   بأول تحميل فعلي بالجلسة بس. أي تحميل بعدها = هيكل سياقي هادئ (skeleton) بمكان
   المحتوى نفسه، مو شاشة كاملة تتكرر ثوانٍ عند كل تنقّل أو إعادة تركيب.
   المنطق نقي هنا عشان يُختبر بدون متصفح؛ التخزين يُمرَّر من المكوّن. */

export const FIRST_LOAD_KEY = "wesync.firstLoadShown";

export type LoadPresentation = "brand" | "skeleton";

/** أول مرة بالجلسة = علامة، بعدها = هيكل. */
export function loadPresentation(alreadyShown: boolean): LoadPresentation {
  return alreadyShown ? "skeleton" : "brand";
}

type SessionStore = Pick<Storage, "getItem" | "setItem">;

/** يطالب بعرض العلامة: true لأول طالب بالجلسة فقط، ويعلّمها معروضة.
    بدون تخزين (تصفح خاص/SSR) نرجع للهيكل — أهدأ من علامة تتكرر. */
export function claimFirstLoad(store: SessionStore | null | undefined): LoadPresentation {
  if (!store) return "skeleton";
  try {
    const shown = store.getItem(FIRST_LOAD_KEY) === "1";
    if (!shown) store.setItem(FIRST_LOAD_KEY, "1");
    return loadPresentation(shown);
  } catch {
    return "skeleton";
  }
}

/** شاشة الترحيب (BrandSplash) تنقفل لحالها بعد ما تخلص حركتها — ما توقف أحد
    بانتظار ضغطة. «قلّل الحركة»: آخر لقطة على طول، فمهلة أقصر تكفي للقراءة. */
export function splashAutoCloseMs(reducedMotion: boolean): number {
  return reducedMotion ? 1600 : 2400;
}
