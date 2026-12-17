import { describe, expect, it } from "vitest";
import { bindRequest, corsBag } from "./cors.ts";

describe("corsBag", () => {
  it("يعكس أصل الإنتاج ويرفض الأصل الغريب", async () => {
    const headers = corsBag();
    const allowed = await bindRequest(new Request("https://wesyncapp.com", { headers: { origin: "https://wesyncapp.com" } }), async () => ({ ...headers }));
    expect(allowed["Access-Control-Allow-Origin"]).toBe("https://wesyncapp.com");
    expect(allowed["Vary"]).toBe("Origin");

    const blocked = await bindRequest(new Request("https://wesyncapp.com", { headers: { origin: "https://evil.example" } }), async () => ({ ...headers }));
    expect(blocked["Access-Control-Allow-Origin"]).toBe("https://wesyncapp.com");
  });
});
