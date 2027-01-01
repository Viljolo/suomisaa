import { describe, expect, it } from "vitest";
import { en } from "./en";
import { fi } from "./fi";
import { languageFromTag, resolveLanguage } from "./runtime";

function keys(value: unknown, prefix = ""): string[] {
  if (value == null || typeof value !== "object" || Array.isArray(value) || typeof value === "function") return [prefix];
  return Object.keys(value as object).flatMap((key) => keys((value as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key));
}

describe("language resources", () => {
  it("keeps Finnish and English keys aligned", () => {
    expect(keys(en).sort()).toEqual(keys(fi).sort());
  });

  it("defaults Finnish devices to Finnish and every other device to English", () => {
    expect(languageFromTag("fi")).toBe("fi");
    expect(languageFromTag("fi-FI")).toBe("fi");
    expect(languageFromTag("en-US")).toBe("en");
    expect(languageFromTag("sv-SE")).toBe("en");
    expect(resolveLanguage("system", "fi")).toBe("fi");
    expect(resolveLanguage("system", "en")).toBe("en");
    expect(resolveLanguage("en", "fi")).toBe("en");
  });
});
