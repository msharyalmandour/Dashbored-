import { expect, it } from "vitest";
import { streakMark } from "./streakWin";

it("يحتفل مرة وحدة لكل رقم", () => {
  expect(streakMark(2, 0)).toBeNull();
  expect(streakMark(3, 0)).toBe(3);
  expect(streakMark(5, 3)).toBeNull();
  expect(streakMark(7, 3)).toBe(6);
});
it("انقطعوا ورجعوا: ما نعيد نفس الرقم", () => {
  expect(streakMark(3, 6)).toBeNull();
});
