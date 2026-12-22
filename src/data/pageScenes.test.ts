import { expect, it } from "vitest";
import { ART } from "../components/scene/art";
import { PAGE_SCENES, pageSceneFor } from "./pageScenes";

it("كل صفحة تاخذ مشهدها هي، مو مشهد أبوها", () => {
  for (const s of PAGE_SCENES) expect(pageSceneFor(s.path)?.path).toBe(s.path);
});
it("كل رسمة مطلوبة موجودة", () => {
  for (const s of PAGE_SCENES) expect(ART[s.art], s.art).toBeTruthy();
});
it("المستند والمحرّر بدون مشهد", () => {
  expect(pageSceneFor("/meeting-minutes/abc")).toBeNull();
  expect(pageSceneFor("/surveys/12")).toBeNull();
  expect(pageSceneFor("/meeting-minutes/new")).not.toBeNull();
  expect(pageSceneFor("/")).toBeNull();
});
