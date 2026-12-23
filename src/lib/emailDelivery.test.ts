import { describe, expect, it } from "vitest";
import { isDeliverable, isPermanentFailure } from "../../supabase/functions/_shared/email.ts";

describe("isDeliverable", () => {
  it("accepts real addresses", () => {
    expect(isDeliverable("a.student@uni.edu.sa")).toBe(true);
    expect(isDeliverable("  someone@gmail.com ")).toBe(true);
  });
  it("rejects reserved test domains that never receive mail", () => {
    for (const e of ["t1@example.com", "x@sub.example.org", "y@example.net", "z@foo.test", "q@site.invalid", "w@localhost.localhost"]) expect(isDeliverable(e)).toBe(false);
  });
  it("rejects malformed or empty", () => {
    for (const e of ["", null, undefined, "nobody", "a@b", "a b@c.com"]) expect(isDeliverable(e as string)).toBe(false);
  });
  it("does not reject real domains that merely contain the word example", () => {
    expect(isDeliverable("a@myexample.com")).toBe(true);
  });
});

describe("isPermanentFailure", () => {
  it("treats 4xx as permanent except timeout and rate-limit", () => {
    expect(isPermanentFailure(422)).toBe(true);
    expect(isPermanentFailure(400)).toBe(true);
    expect(isPermanentFailure(403)).toBe(true);
    expect(isPermanentFailure(408)).toBe(false);
    expect(isPermanentFailure(429)).toBe(false);
  });
  it("retries server errors", () => {
    expect(isPermanentFailure(500)).toBe(false);
    expect(isPermanentFailure(503)).toBe(false);
  });
});
