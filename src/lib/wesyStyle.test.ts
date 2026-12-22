import { expect, it } from "vitest";
import { withStyle } from "./wesyStyle";

it("الأسلوب الأساسي ما يغيّر السؤال", () => expect(withStyle("وش الناقص؟", "calm")).toBe("وش الناقص؟"));
it("الأسلوب يلحق السؤال", () => expect(withStyle("وش الناقص؟", "direct")).toMatch(/^وش الناقص؟\n\n\(أسلوب الرد/));
it("السؤال الطويل ينرسل كامل بدون أسلوب", () => {
  const long = "س".repeat(470);
  expect(withStyle(long, "strict")).toBe(long);
});
