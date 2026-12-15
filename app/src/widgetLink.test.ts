import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { widgetLinkToRoute } from "./widgetLink";

describe("widget deep links", () => {
  it("maps suomisaa://open to the main weather screen", () => {
    expect(widgetLinkToRoute("suomisaa://open")).toBe("/");
    expect(widgetLinkToRoute("/open")).toBe("/");
    expect(widgetLinkToRoute("suomisaa://open/")).toBe("/");
  });

  it("keeps query parameters", () => {
    expect(widgetLinkToRoute("suomisaa://open?place=helsinki")).toBe("/?place=helsinki");
  });

  it("maps unknown widget paths and empty input to /", () => {
    expect(widgetLinkToRoute("suomisaa://something-else")).toBe("/");
    expect(widgetLinkToRoute(null)).toBe("/");
    expect(widgetLinkToRoute("/")).toBe("/");
  });

  it("every iPhone widget URL resolves to /", () => {
    const dir = join(__dirname, "..", "targets", "widget");
    const urls = readdirSync(dir)
      .filter((f) => f.endsWith(".swift"))
      .flatMap((f) => [...readFileSync(join(dir, f), "utf8").matchAll(/widgetURL\(URL\(string: "([^"]+)"/g)].map((m) => m[1]));
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(widgetLinkToRoute(u)).toBe("/");
  });
});
