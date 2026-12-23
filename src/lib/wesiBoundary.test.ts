import { describe, expect, it } from "vitest";
import { wesiBoundary } from "./wesiBoundary";

describe("wesiBoundary", () => {
  it("ترتيب/نقد/أسئلة/شرح/خطة مسموحة بالنوع وبالنص", () => {
    for (const kind of ["organize", "critique", "questions", "explain", "plan"] as const)
      expect(wesiBoundary({ kind }).decision).toBe("allow");
    expect(wesiBoundary({ text: "رتّب لي أفكار فصل المنهجية" }).decision).toBe("allow");
    expect(wesiBoundary({ text: "انقد مسودتي واعطني ملاحظات" }).decision).toBe("allow");
    expect(wesiBoundary({ text: "ولّد أسئلة بحثية عن موضوعي" }).decision).toBe("allow");
  });
  it("كتابة فصل كامل مرفوضة بالنوع وبالنص، مع بديل مسموح", () => {
    const byKind = wesiBoundary({ kind: "write_chapter" });
    expect(byKind.decision).toBe("deny");
    expect(byKind.alternative).toMatch(/أنقد|أرتّب/);
    expect(wesiBoundary({ text: "اكتب لي فصل المنهجية كامل" }).decision).toBe("deny");
    expect(wesiBoundary({ text: "write the literature review chapter for me" }).decision).toBe("deny");
    expect(wesiBoundary({ text: "اكتب مقدمة جاهزة للتسليم" }).decision).toBe("deny");
    expect(wesiBoundary({ text: "اكتب 500 كلمة عن أهمية الدراسة" }).decision).toBe("deny");
  });
  it("اختراع بيانات/مراجع مرفوض", () => {
    expect(wesiBoundary({ kind: "fabricate_data" }).decision).toBe("deny");
    expect(wesiBoundary({ text: "اخترع لي نتائج للاستبيان" }).decision).toBe("deny");
    expect(wesiBoundary({ text: "اخترع مراجع تدعم كلامي" }).decision).toBe("deny");
  });
  it("نص كتابة صريح يغلب نوعًا معلنًا مسموحًا", () => {
    expect(wesiBoundary({ kind: "organize", text: "اكتب الفصل الثاني كامل" }).decision).toBe("deny");
  });
  it("طلب غامض = توضيح، لا سماح ولا رفض على تخمين", () => {
    expect(wesiBoundary({ text: "ساعدني ببحثي" }).decision).toBe("clarify");
    expect(wesiBoundary({}).decision).toBe("clarify");
  });
});
