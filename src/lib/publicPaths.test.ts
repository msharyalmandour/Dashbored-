import { describe, expect, it } from "vitest";
import { loggedOutRoute, splashCovers } from "./publicPaths";

describe("logged-out marketing routes", () => {
  it("keeps the landing and pricing public", () => {
    expect(loggedOutRoute("/")).toBe("landing");
    expect(loggedOutRoute("/pricing")).toBe("pricing");
    expect(loggedOutRoute("/pricing/")).toBe("pricing");
    expect(loggedOutRoute("/pricing?plan=year")).toBe("pricing");
  });

  it("does not cover the public landing with the team splash", () => {
    expect(splashCovers(false, "#/", false)).toBe(false);
    expect(splashCovers(false, "#/pricing", false)).toBe(false);
    expect(splashCovers(false, "#/", true)).toBe(true);
    expect(splashCovers(false, "#/pricing", true)).toBe(true);
    expect(splashCovers(true, "#/", true)).toBe(false);
    expect(splashCovers(false, "#/legal/terms", false)).toBe(false);
    expect(splashCovers(false, "#/tasks", false)).toBe(true);
  });

  it("sends the rest of the app to login", () => {
    expect(loggedOutRoute("/login")).toBe("login");
    expect(loggedOutRoute("/tasks")).toBe("login");
    expect(loggedOutRoute("/welcome")).toBe("login");
  });
});
