import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allMenuItems, layerTitle, menuItemFor } from "./appMenu";
import { layerKey } from "../components/layers/LayerHost";

describe("القائمة الموحّدة والطبقات", () => {
  it("كل بند بالقائمة له مسار حقيقي بالتطبيق", () => {
    const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
    for (const it of allMenuItems()) expect(app.includes(`path="${it.to}"`), it.to).toBe(true);
  });
  it("أطول تطابق يفوز (الدراسات مو محادثة ويسي)", () => {
    expect(menuItemFor("/research-search/studies")?.to).toBe("/research-search/studies");
    expect(menuItemFor("/research-search")?.to).toBe("/research-search");
    expect(menuItemFor("/meeting-minutes/abc")?.to).toBe("/meeting-minutes");
    expect(layerTitle("/project/files")).toBe("مساحة المشروع");
  });
  it("تبويبات القسم الداخلية = نفس الطبقة", () => {
    expect(layerKey("/project/files")).toBe("/project");
    expect(layerKey("/project")).toBe("/project");
    expect(layerKey("/")).toBe("/");
    expect(layerKey("/surveys/123")).toBe("/surveys");
    expect(layerKey("/unknown/page")).toBe("/unknown/page");
  });
});
