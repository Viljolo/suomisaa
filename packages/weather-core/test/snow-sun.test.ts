import { describe, expect, it } from "vitest";
import { parseSnowDepth } from "../src/fmi-wfs";
import { nextSunrise, sunTimes } from "../src/sun";

function element(lat: number, lon: number, time: string, value: string, name = "snow_aws"): string {
  return `<wfs:member><BsWfs:BsWfsElement gml:id="x"><BsWfs:Location><gml:Point srsDimension="2"><gml:pos>${lat} ${lon} </gml:pos></gml:Point></BsWfs:Location>
<BsWfs:Time>${time}</BsWfs:Time><BsWfs:ParameterName>${name}</BsWfs:ParameterName><BsWfs:ParameterValue>${value}</BsWfs:ParameterValue></BsWfs:BsWfsElement></wfs:member>`;
}

describe("snow depth (FMI snow_aws)", () => {
  it("takes the newest reading of the nearest station", () => {
    const xml = [
      element(69.75637, 27.00678, "2026-12-04T06:50:00Z", "16.0"),
      element(69.75637, 27.00678, "2026-12-04T07:00:00Z", "17.0"),
      element(70.08203, 27.8965, "2026-12-04T07:00:00Z", "10.0"),
    ].join("");
    const snow = parseSnowDepth(xml, 69.91, 27.03);
    expect(snow).toMatchObject({ depthCm: 17, observedAt: "2026-12-04T07:00:00Z" });
    expect(snow?.distanceKm).toBeLessThan(20);
  });

  it("treats -1 (bare ground) as 0 and skips NaN readings and other parameters", () => {
    const xml = [
      element(60.17523, 24.94459, "2026-12-04T07:00:00Z", "NaN"),
      element(60.17523, 24.94459, "2026-12-04T06:50:00Z", "-1.0"),
      element(60.2, 24.96, "2026-12-04T07:00:00Z", "5", "t2m"),
    ].join("");
    expect(parseSnowDepth(xml, 60.17, 24.94)).toMatchObject({ depthCm: 0, observedAt: "2026-12-04T06:50:00Z" });
  });

  it("returns null without data, far from any station, or on an OWS exception", () => {
    expect(parseSnowDepth("<wfs:FeatureCollection/>", 60.17, 24.94)).toBeNull();
    expect(parseSnowDepth(element(69.75, 27, "2026-12-04T07:00:00Z", "17"), 60.17, 24.94)).toBeNull();
    expect(parseSnowDepth("<ows:ExceptionReport><Exception/></ows:ExceptionReport>", 60.17, 24.94)).toBeNull();
  });
});

describe("next sunrise in polar night", () => {
  const DEC4 = new Date("2026-12-04T07:00:00Z");
  const fi = (iso: string) => new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

  it("Utsjoki in December is in kaamos and the sun returns in mid January", () => {
    expect(sunTimes(DEC4, 69.91, 27.03).state).toBe("polar-night");
    const next = nextSunrise(DEC4, 69.91, 27.03);
    expect(next).not.toBeNull();
    const local = new Date(next!.iso);
    expect(next!.daysAhead).toBeGreaterThan(35);
    expect(next!.daysAhead).toBeLessThan(55);
    // 17 January 2027, around noon Helsinki time (a minute or two of algorithm tolerance).
    expect(fi(next!.iso)).toMatch(/^1[5-9]\.1\./);
    expect(local.getUTCHours()).toBeGreaterThanOrEqual(9);
    expect(local.getUTCHours()).toBeLessThanOrEqual(11);
    // The day before has no sunrise at all.
    expect(sunTimes(new Date(Date.parse(next!.iso) - 2 * 86400000), 69.91, 27.03).state).toBe("polar-night");
  });

  it("Kilpisjärvi returns earlier than Utsjoki; Helsinki has a sunrise today", () => {
    const kilpis = nextSunrise(DEC4, 69.05, 20.79)!;
    const utsjoki = nextSunrise(DEC4, 69.91, 27.03)!;
    expect(Date.parse(kilpis.iso)).toBeLessThan(Date.parse(utsjoki.iso));
    expect(nextSunrise(new Date("2026-12-04T00:30:00Z"), 60.17, 24.94)?.daysAhead).toBe(0);
  });

  it("only returns sunrises after `from`", () => {
    const after = nextSunrise(new Date("2026-12-04T12:00:00Z"), 60.17, 24.94)!;
    expect(Date.parse(after.iso)).toBeGreaterThan(Date.parse("2026-12-04T12:00:00Z"));
    expect(after.daysAhead).toBe(1);
  });
});
