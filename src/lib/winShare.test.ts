import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { WIN_KINDS, WIN_NAME, winLink, winMessage, winOfStage } from "./winShare";

it("رسالة الصاحب والدفعة فيها الرابط، ورسالة الأهل رابط بدون كلام دعاية", () => {
  const link = winLink("background", "ABC123");
  expect(link).toContain("/w/background?r=ABC123");
  expect(winMessage("background", "friend", link)).toContain(link);
  expect(winMessage("background", "batch", link)).toContain(link);
  expect(winMessage("background", "family", link)).not.toMatch(/هدية|جرّبوه/);
});
it("كل إنجاز له اسم وصفحة معاينة وصورة", () => {
  for (const k of WIN_KINDS) {
    expect(WIN_NAME[k]().length).toBeGreaterThan(2);
    expect(readFileSync(`public/w/${k}/index.html`, "utf8")).toContain(`https://wesyncapp.com/w/${k}.jpg`);
    expect(existsSync(`public/w/${k}.jpg`)).toBe(true);
  }
});
it("كل مرحلة تنربط بإنجاز", () => {
  expect(winOfStage("research-gap")).toBe("gap");
  expect(winOfStage("شي غريب")).toBe("research");
});
