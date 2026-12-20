import { describe, expect, it } from "vitest";
import { shouldShowReferralPopup } from "./referralPopup";

const DAY = 86_400_000;
const now = new Date(2026, 11, 20, 12, 0).getTime();
const base = { referralCode: "ABC123", daysToDeadline: 60, teamCreatedAt: new Date(now - 30 * DAY).toISOString(), nowMs: now };

describe("shouldShowReferralPopup", () => {
  it("shows for an established team far from the deadline", () => {
    expect(shouldShowReferralPopup(base)).toBe(true);
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: null })).toBe(true);
  });
  it("never nags around a submission deadline", () => {
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: 7 })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: 0 })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: -3 })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: 8 })).toBe(true);
    expect(shouldShowReferralPopup({ ...base, daysToDeadline: -20 })).toBe(true);
  });
  it("respects dismissal and show cooldowns", () => {
    expect(shouldShowReferralPopup({ ...base, lastDismissedAt: now - 29 * DAY })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, lastDismissedAt: now - 31 * DAY })).toBe(true);
    expect(shouldShowReferralPopup({ ...base, lastShownAt: now - 13 * DAY })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, lastShownAt: now - 15 * DAY })).toBe(true);
  });
  it("leaves brand-new teams and code-less teams alone", () => {
    expect(shouldShowReferralPopup({ ...base, teamCreatedAt: new Date(now - DAY).toISOString() })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, referralCode: "" })).toBe(false);
    expect(shouldShowReferralPopup({ ...base, referralCode: null })).toBe(false);
  });
});
