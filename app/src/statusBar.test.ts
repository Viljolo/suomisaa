import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { skyTheme } from "./theme";

const source = (rel: string) => readFileSync(join(__dirname, rel), "utf8");

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("status bar and light theme contrast", () => {
  it("uses the resolved app theme for every status bar, including modals", () => {
    const shared = source("components/AppStatusBar.tsx");
    expect(shared).toContain("useThemeMode()");
    expect(shared).toContain('style={night ? "light" : "dark"}');
    const files = ["app", "components", "screens"].flatMap((dir) =>
      readdirSync(join(__dirname, dir)).filter((f) => f.endsWith(".tsx")).map((f) => dir + "/" + f),
    );
    expect(files.filter((f) => source(f).includes("<StatusBar"))).toEqual(["components/AppStatusBar.tsx"]);
    expect(source("app/_layout.tsx")).toContain("<AppStatusBar />");
    expect(source("app/_layout.tsx")).toContain("statusBarStyle: night ? \"light\" : \"dark\"");
    const modals = files.filter((f) => source(f).includes("<Modal"));
    expect(modals.sort()).toEqual(["components/AboutCard.tsx", "screens/WeatherScreen.tsx"]);
    for (const f of modals) {
      const modal = source(f).split("<Modal")[1].split("</Modal>")[0];
      expect(modal).toContain("<AppStatusBar />");
    }
  });

  it("keeps light theme text and icons readable on every light background", () => {
    for (const symbol of ["clear", "cloudy", "rain", "snow"] as const) {
      const light = skyTheme(symbol, false);
      expect(light.status).toBe("dark");
      for (const bg of [...light.gradient, "#FFFFFF", "#EBF3FA", "#CADAEB"]) {
        for (const fg of [light.ink, light.muted, light.accent, light.primary, light.sky]) {
          expect(contrast(fg, bg), symbol + " " + fg + " on " + bg).toBeGreaterThanOrEqual(4.5);
        }
        for (const fg of [light.sun, light.good, light.heart]) {
          expect(contrast(fg, bg), symbol + " " + fg + " on " + bg).toBeGreaterThanOrEqual(3);
        }
      }
      expect(contrast("#FFFFFF", light.good)).toBeGreaterThanOrEqual(4.5);
    }
    expect(skyTheme("clear", true).status).toBe("light");
  });
});
