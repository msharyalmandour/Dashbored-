import { expect, it } from "vitest";
import { ambassadorLevel } from "./ambassadorLevel";

it("المستوى والباقي للي بعده", () => {
  expect(ambassadorLevel(0)).toEqual({ at: -1, left: 1 });
  expect(ambassadorLevel(1)).toEqual({ at: 0, left: 2 });
  expect(ambassadorLevel(3)).toEqual({ at: 1, left: 3 });
  expect(ambassadorLevel(9)).toEqual({ at: 2, left: null });
});
