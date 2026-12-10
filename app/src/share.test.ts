import { describe, expect, it } from "vitest";
import { APP_STORE_URL, shareAppContent } from "./feedback";
import { copy } from "./copy";

describe("Jaa sovellus", () => {
  it("links to the real App Store page", () => {
    expect(APP_STORE_URL).toBe("https://apps.apple.com/fi/app/id6842390565");
  });
  it("iOS passes the link as url and Finnish text as message", () => {
    const c = shareAppContent("ios");
    expect(c.url).toBe(APP_STORE_URL);
    expect(c.message).toMatch(/^Kokeile Suomisää/);
    expect(c.message).not.toContain("http");
  });
  it("Android puts the link inside the message", () => {
    const c = shareAppContent("android");
    expect(c.url).toBeUndefined();
    expect(c.message).toContain(APP_STORE_URL);
  });
  it("has a Finnish row label", () => {
    expect(copy.shareRow).toBe("Jaa sovellus kaverille");
  });
});
