import { expect, it } from "vitest";
import { toSpoken, voiceFor } from "./readAloud";

it("يقسم الرد جمل وفقرات بدون رموز", () => {
  expect(toSpoken("**أول** جملة. ثاني جملة؟\n\n- نقطة 3.5 هنا")).toEqual([
    { para: true, text: "أول جملة." },
    { para: false, text: "ثاني جملة؟" },
    { para: true, text: "نقطة 3.5 هنا" },
  ]);
});

it("الصوت على لغة الرد", () => {
  const v = [{ lang: "en-US" }, { lang: "ar-SA" }];
  expect(voiceFor("هلا", v)?.lang).toBe("ar-SA");
  expect(voiceFor("Hi", v)?.lang).toBe("en-US");
  expect(voiceFor("هلا", [v[0]])).toBeNull();
});
