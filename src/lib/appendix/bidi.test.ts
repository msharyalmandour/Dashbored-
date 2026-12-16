import { describe, expect, it } from "vitest";
import { baseDir, visualOrder } from "./bidi";

/* نختبر بحروف عربية خام (بدون تشكيل) عشان نقرأ النتيجة: المرئي = من اليسار لليمين */
const rev = (s: string) => [...s].reverse().join("");

describe("visualOrder — ترتيب مرئي للـ PDF", () => {
  it("عربي خالص: ينقلب كامل", () => {
    expect(visualOrder("من الى")).toBe(rev("من الى"));
  });
  it("أرقام داخل العربي تبقى بترتيبها", () => {
    // منطقي: «من 12 الى 345» ← مرئي: «345 ىلا 12 نم»
    expect(visualOrder("من 12 الى 345")).toBe(`345 ${rev("الى")} 12 ${rev("من")}`);
    expect(visualOrder("النسبة 45.5%")).toBe(`45.5% ${rev("النسبة")}`);
  });
  it("الإنجليزي بين قوسين داخل جملة عربية", () => {
    // منطقي: «مقياس (CAM-ICU) جديد» ← مرئي: «ديدج (CAM-ICU) سايقم»
    expect(visualOrder("مقياس (CAM-ICU) جديد")).toBe(`${rev("جديد")} (CAM-ICU) ${rev("مقياس")}`);
    // قوس بعد رقم وآخر السطر
    expect(visualOrder("من 1 الى 5 (CAM)")).toBe(`(CAM) 5 ${rev("الى")} 1 ${rev("من")}`);
  });
  it("فقرة إنجليزية فيها كلمة عربية", () => {
    expect(visualOrder("Appendix A (الاستبيان) v2.1")).toBe(`Appendix A (${rev("الاستبيان")}) v2.1`);
  });
  it("اتجاه الفقرة من أول حرف قوي", () => {
    expect(baseDir("2024 الملحق")).toBe("rtl");
    expect(baseDir("Table 1 جدول")).toBe("ltr");
  });
});
