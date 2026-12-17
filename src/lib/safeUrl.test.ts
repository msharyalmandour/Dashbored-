import { describe, expect, it } from "vitest";
import { allowOrigin, isGoogleOAuthUrl, publicHttpUrl, safeHref, storageOwnedByTeam, timingSafeEqual } from "../../supabase/functions/_shared/guard.ts";

const TEAM = "11111111-1111-4111-8111-111111111111";

describe("storageOwnedByTeam", () => {
  it("يقبل مسار الفريق ويرفض التراجع والنسخ", () => {
    expect(storageOwnedByTeam(`${TEAM}/drop/file.pdf`, TEAM)).toBe(true);
    expect(storageOwnedByTeam(`${TEAM}/voice/a.webm`, TEAM, "voice")).toBe(true);
    expect(storageOwnedByTeam(`${TEAM}/../other/file.pdf`, TEAM)).toBe(false);
    expect(storageOwnedByTeam(`${TEAM}/./secret`, TEAM)).toBe(false);
    expect(storageOwnedByTeam(`/${TEAM}/file.pdf`, TEAM)).toBe(false);
    expect(storageOwnedByTeam(`${TEAM}x/file.pdf`, TEAM)).toBe(false);
    expect(storageOwnedByTeam(`${TEAM}/file.pdf`, "not-a-uuid")).toBe(false);
  });
});

describe("publicHttpUrl", () => {
  it("يرفض العناوين الداخلية ويسمح بالبحث العام", () => {
    expect(publicHttpUrl("https://pubmed.ncbi.nlm.nih.gov/123")?.hostname).toBe("pubmed.ncbi.nlm.nih.gov");
    expect(publicHttpUrl("http://127.0.0.1/latest/meta-data")).toBeNull();
    expect(publicHttpUrl("http://169.254.169.254/")).toBeNull();
    expect(publicHttpUrl("http://2130706433/")).toBeNull();
    expect(publicHttpUrl("http://0177.0.0.1/")).toBeNull();
    expect(isGoogleOAuthUrl("https://accounts.google.com/o/oauth2/v2/auth?client_id=x")).toBe(true);
    expect(isGoogleOAuthUrl("https://evil.example/o/oauth2/v2/auth")).toBe(false);
    expect(publicHttpUrl("http://10.1.2.3/")).toBeNull();
    expect(publicHttpUrl("http://localhost/admin")).toBeNull();
    expect(publicHttpUrl("javascript:alert(1)")).toBeNull();
    expect(publicHttpUrl("https://user:pass@example.com/")).toBeNull();
  });
});

describe("safeHref", () => {
  it("ما يمرّر javascript ويمرّر https والمسارات الداخلية", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("https://drive.google.com/file/d/1")).toBe("https://drive.google.com/file/d/1");
    expect(safeHref("/tasks")).toBe("/tasks");
    expect(safeHref("#/team")).toBe("#/team");
    expect(safeHref("http://192.168.1.9/")).toBeNull();
  });
});

describe("allowOrigin", () => {
  it("يسمح بالإنتاج والمعاينة والمحلي ويرفض الباقي", () => {
    expect(allowOrigin("https://wesyncapp.com")).toBe("https://wesyncapp.com");
    expect(allowOrigin("https://www.wesyncapp.com")).toBe("https://www.wesyncapp.com");
    expect(allowOrigin("https://dashbored-git-main-team.vercel.app")).toBe("https://dashbored-git-main-team.vercel.app");
    expect(allowOrigin("http://localhost:5173")).toBe("http://localhost:5173");
    expect(allowOrigin("https://evil.example")).toBe("https://wesyncapp.com");
    expect(allowOrigin(null)).toBe("https://wesyncapp.com");
  });
});

describe("timingSafeEqual", () => {
  it("يطابق النص نفسه فقط", () => {
    expect(timingSafeEqual("secret", "secret")).toBe(true);
    expect(timingSafeEqual("secret", "secreT")).toBe(false);
    expect(timingSafeEqual("secret", "secret-long")).toBe(false);
  });
});
