import { describe, expect, it } from "vitest";
import config from "../app.config";
import brand from "../../brand.config.json";
import { copy } from "./copy";

describe("branding stays in one file", () => {
  it("matches the Expo config to brand.config.json", () => {
    // Native project name is ASCII (EAS cannot resolve an Xcode target named "ää"); the visible name stays Suomisää.
    expect(config.name).toBe("Suomisaa");
    expect(config.ios?.infoPlist?.CFBundleDisplayName).toBe(brand.name);
    expect(config.slug).toBe(brand.slug);
    expect(config.scheme).toBe(brand.scheme);
    expect(config.ios?.bundleIdentifier).toBe(brand.appId);
    expect(config.android?.package).toBe(brand.appId);
  });
});

describe("Finnish copy", () => {
  it("names every screen and the empty warning state", () => {
    expect(copy.tabs).toEqual({
      weather: "Sää",
      radar: "Sadetutka",
      warnings: "Varoitukset",
      favorites: "Suosikit",
    });
    expect(copy.noWarnings).toBe("Ei voimassa olevia varoituksia");
    expect(copy.show24).toContain("24");
    expect(copy.details).toContain("Merisää");
    expect(copy.play).toBe("Toista");
    expect(copy.pause).toBe("Tauko");
    expect(JSON.stringify(copy)).not.toMatch(/lorem|cookie|welcome/i);
  });
});
