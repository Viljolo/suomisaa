import { describe, expect, it } from "vitest";
import { APP_STORE_URL, PLAY_STORE_URL, shareAppContent, storeReviewUrl } from "./feedback";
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
  it("Android puts the Google Play link inside the message and never mentions iPhone or Apple Watch", () => {
    const c = shareAppContent("android");
    expect(c.url).toBeUndefined();
    expect(PLAY_STORE_URL).toBe("https://play.google.com/store/apps/details?id=com.leaplaboratory.suomisaa");
    expect(c.message).toBe(`Kokeile Suomisää-sovellusta, selkeä suomalainen sää Androidille: ${PLAY_STORE_URL}`);
    expect(c.message).not.toMatch(/iPhone|Apple|apps\.apple/);
  });
  it("rating opens the store of the platform", () => {
    expect(storeReviewUrl("android")).toBe(PLAY_STORE_URL);
    expect(storeReviewUrl("ios")).toContain("apps.apple.com");
  });
  it("has a Finnish row label", () => {
    expect(copy.shareRow).toBe("Jaa sovellus kaverille");
  });
});
