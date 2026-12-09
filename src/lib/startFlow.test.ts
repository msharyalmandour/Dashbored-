import { describe, expect, it } from "vitest";
import { advanceStart, isStartFinished, resumeStep } from "./startFlow";

describe("Wesy first-run", () => {
  it("walks the three questions then the template offer, and stop states stay stopped", () => {
    expect(advanceStart("welcome")).toBe("topic");
    expect(advanceStart("topic")).toBe("deadline");
    expect(advanceStart("deadline")).toBe("team");
    expect(advanceStart("team")).toBe("templates");
    expect(advanceStart("templates")).toBe("done");
    expect(advanceStart("done")).toBe("done");
    expect(isStartFinished("skipped")).toBe(true);
    expect(isStartFinished("topic")).toBe(false);
  });

  it("resumes a saved step and treats an empty value as the welcome", () => {
    expect(resumeStep(null)).toBe("welcome");
    expect(resumeStep("deadline")).toBe("deadline");
    expect(resumeStep("done")).toBe("done");
  });
});
