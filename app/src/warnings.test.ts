import { describe, expect, it } from "vitest";
import { fixtureWarnings } from "./fixtures";
import { dedupeWarnings, groupWarnings, mergeWarningResponses, warningWhere, type PlacedWarning } from "./warnings";

describe("warning grouping", () => {
  it("keeps marine warnings out of the current-place group and sorts by severity then time", () => {
    const merged = mergeWarningResponses([{ name: "Helsinki", body: fixtureWarnings }]);
    const groups = groupWarnings(merged, "Helsinki", "Meri");
    expect(groups.map((group) => group.title)).toEqual(["Helsinki", "Meri"]);
    expect(groups[0].warnings.map((item) => item.event)).toEqual(["Lumimyrskyvaroitus", "Tuulivaroitus", "Liikenneväylien liukkaus"]);
    expect(groups[1].warnings.map((item) => item.event)).toEqual(["Tuulivaroitus merelle"]);
    expect(groups[1].warnings[0].places).toEqual([]);
  });

  it("collapses duplicate warnings that share type, severity and area", () => {
    const base: PlacedWarning = {
      id: "a",
      event: "Tuulivaroitus",
      severity: "severe",
      badge: "Oranssi",
      color: "orange",
      scope: "land",
      areas: ["Uusimaa"],
      onset: "2026-12-02T12:00:00+02:00",
      expires: "2026-12-02T18:00:00+02:00",
      description: "Tuulta 18 m/s.",
      instruction: null,
      places: ["Helsinki"],
    };
    const extra: PlacedWarning = {
      ...base,
      id: "b",
      places: ["Espoo"],
      areas: ["Uusimaa", "Kymenlaakso"],
      expires: "2026-12-02T22:00:00+02:00",
      description: "Lounaistuulta 18 m/s, puuskissa 25 m/s.",
    };
    const [one] = dedupeWarnings([base, extra]);
    expect(one.places).toEqual(["Helsinki", "Espoo"]);
    expect(one.areas).toEqual(["Uusimaa", "Kymenlaakso"]);
    expect(one.expires).toBe("2026-12-02T22:00:00+02:00");
    expect(one.description).toContain("puuskissa");
  });

  it("lists where as places and areas without repeating a name", () => {
    expect(warningWhere({ ...fixtureWarnings.warnings[0], places: ["Helsinki"], areas: ["Helsinki", "Espoo"] } as PlacedWarning)).toBe(
      "Helsinki, Espoo",
    );
  });
});
