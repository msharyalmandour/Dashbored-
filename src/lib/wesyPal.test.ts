import { expect, it } from "vitest";
import { CHATS, JOKES, deck } from "./wesyPal";

it("ويسي يلف على كل النكت قبل ما يعيد وحدة", () => {
  const draw = deck(JOKES);
  expect(new Set(JOKES.map(() => draw())).size).toBe(JOKES.length);
});
it("كل نكتة فيها سالفة وضربة، وما فيه جملة فاضية", () => {
  for (const j of JOKES) expect(j().every((s) => s.length > 3)).toBe(true);
  for (const c of CHATS) expect(c().length).toBeGreaterThan(3);
});
