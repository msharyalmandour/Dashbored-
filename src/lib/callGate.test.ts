import { describe, expect, it } from "vitest";
import { shouldShowCall } from "./callGate";

const base = { callId: "c1", shownCallId: "", snoozeCallId: "", snoozeUntil: 0, now: 1000, myAnswer: null };
describe("callGate", () => {
  it("تنعرض أول مرة", () => expect(shouldShowCall(base)).toBe(true));
  it("ما تعود بنفس الجلسة (تحديث الصفحة)", () => expect(shouldShowCall({ ...base, shownCallId: "c1" })).toBe(false));
  it("ما تنعرض أثناء التأجيل المحفوظ، وترجع بعده مرة", () => {
    expect(shouldShowCall({ ...base, snoozeCallId: "c1", snoozeUntil: 2000 })).toBe(false);
    expect(shouldShowCall({ ...base, snoozeCallId: "c1", snoozeUntil: 500, myAnswer: "later" })).toBe(true);
  });
  it("رد نهائي ما يعيد العرض، واجتماع جديد ينعرض", () => {
    expect(shouldShowCall({ ...base, myAnswer: "cant" })).toBe(false);
    expect(shouldShowCall({ ...base, callId: "c2", shownCallId: "c1" })).toBe(true);
  });
});
