import { describe, expect, it } from "vitest";
import { shouldOfferTour } from "./guideGate";

/* بوابة إرشاد أول دخول (P2-B): عرض واحد قابل للتخطي، ما يتكدّس فوق تجهيز
   المساحة ولا يرجع بعد الرفض/الإنهاء — بدون حذف أي نظام إرشاد ثاني. */
const base = {
  uid: "u1",
  dismissed: false,
  explainSeen: false,
  tourFinished: false,
  tourActive: false,
  quest: null,
};

describe("shouldOfferTour", () => {
  it("يعرض الجولة لأول دخول بدون إرشاد ثاني شغّال", () => {
    expect(shouldOfferTour(base)).toBe(true);
    expect(shouldOfferTour({ ...base, quest: { level: 3, xp: 0, done: {}, finished: true } })).toBe(true);
    expect(shouldOfferTour({ ...base, quest: { level: 1, xp: 0, done: {}, skipped: true } })).toBe(true);
  });

  it("تجهيز المساحة غير المنتهي هو الإرشاد الوحيد — الجولة تنتظر", () => {
    expect(shouldOfferTour({ ...base, quest: { level: 1, xp: 0, done: {} } })).toBe(false);
  });

  it("ما يرجع بعد التخطي أو الشرح أو إنهاء الجولة أو أثناءها", () => {
    expect(shouldOfferTour({ ...base, dismissed: true })).toBe(false);
    expect(shouldOfferTour({ ...base, explainSeen: true })).toBe(false);
    expect(shouldOfferTour({ ...base, tourFinished: true })).toBe(false);
    expect(shouldOfferTour({ ...base, tourActive: true })).toBe(false);
    expect(shouldOfferTour({ ...base, uid: "" })).toBe(false);
  });
});
