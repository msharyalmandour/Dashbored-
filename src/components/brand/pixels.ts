/** أدوات مشتركة للوحات البكسل (السما، الصور، تعبئة الـW) */
export const rgb = (hex: string) => {
  const h = hex.trim().slice(1);
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const ramp = (tokens: string[], at: Element = document.documentElement) => {
  const css = getComputedStyle(at);
  return tokens.map((t) => rgb(css.getPropertyValue(t).trim() || "#000000"));
};
/** بدون متصفح (رسم بالسيرفر والاختبارات) = ثابت */
export const calm = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
