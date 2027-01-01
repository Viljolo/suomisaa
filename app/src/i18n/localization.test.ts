import { afterEach, describe, expect, it } from "vitest";
import type { WarningsResponse } from "../api";
import { createLocalService, localGetJson } from "../localApi";
import { labelFromAddress, localizedPlaceName } from "../placeLabel";
import { dedupeWarnings, groupWarnings, localizeWarnings, mergeWarningResponses } from "../warnings";
import { warningBadge } from "./display";
import { locationNoticeKey, locationNoticeText } from "./locationNotice";
import { setLanguageForTests } from "./runtime";

afterEach(() => setLanguageForTests("fi"));

const NOW = new Date("2026-12-02T12:30:00Z");

const XML = `<feed xmlns="http://www.w3.org/2005/Atom" xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">
<entry><id>sea-1</id><content type="application/xml"><cap:alert>
<cap:identifier>sea-1</cap:identifier><cap:status>Actual</cap:status><cap:msgType>Alert</cap:msgType>
<cap:info><cap:language>fi-FI</cap:language><cap:event>Tuulivaroitus merelle</cap:event><cap:urgency>Immediate</cap:urgency><cap:severity>Severe</cap:severity>
<cap:onset>2026-12-02T12:00:00Z</cap:onset><cap:expires>2026-12-03T12:00:00Z</cap:expires><cap:description>Navakkaa tuulta.</cap:description>
<cap:area><cap:areaDesc>Suomenlahti</cap:areaDesc></cap:area></cap:info>
<cap:info><cap:language>en-GB</cap:language><cap:event>Wind warning for sea areas</cap:event><cap:urgency>Immediate</cap:urgency><cap:severity>Severe</cap:severity>
<cap:onset>2026-12-02T12:00:00Z</cap:onset><cap:expires>2026-12-03T12:00:00Z</cap:expires><cap:description>Strong wind.</cap:description>
<cap:area><cap:areaDesc>Gulf of Finland</cap:areaDesc></cap:area></cap:info>
</cap:alert></content></entry>
</feed>`;

describe("live language switching", () => {
  it("stores location notices as keys and renders them in the current language", () => {
    const failed = locationNoticeKey("unavailable");
    const off = locationNoticeKey("services-off");
    const denied = locationNoticeKey("denied");
    const blocked = locationNoticeKey("blocked");
    expect([failed, off, denied, blocked]).toEqual(["fallback", "fallback", "denied", "denied"]);

    setLanguageForTests("fi");
    expect(locationNoticeText(failed)).toBe("Sijaintia ei saatu. Näytetään Helsinki.");
    expect(locationNoticeText(denied)).toBe("Sijainti ei ole sallittu. Näytetään Helsinki.");
    setLanguageForTests("en");
    expect(locationNoticeText(failed)).toBe("Location unavailable. Showing Helsinki.");
    expect(locationNoticeText(denied)).toBe("Location is not allowed. Showing Helsinki.");
    setLanguageForTests("fi");
    expect(locationNoticeText(failed)).toBe("Sijaintia ei saatu. Näytetään Helsinki.");
    expect(locationNoticeText(null)).toBeNull();
  });

  it("re-renders generated place names in the current language and keeps real names", () => {
    const unnamed = { ...labelFromAddress({ isoCountryCode: "XX" }, 0, -30), lat: 0, lon: -30 };
    const coords = { ...labelFromAddress(null, 0, -30), lat: 0, lon: -30 };
    const city = { ...labelFromAddress({ city: "Helsinki", isoCountryCode: "FI" }, 60.17, 24.94), lat: 60.17, lon: 24.94 };
    expect(unnamed.nameKind).toBe("currentLocation");
    expect(localizedPlaceName(unnamed)).toBe("Nykyinen sijainti");
    expect(localizedPlaceName(coords)).toBe("0,00, -30,00");
    setLanguageForTests("en");
    expect(localizedPlaceName(unnamed)).toBe("Current location");
    expect(localizedPlaceName(coords)).toBe("0.00, -30.00");
    expect(localizedPlaceName(city)).toBe("Helsinki");
  });

  it("renders already loaded warnings in both languages without refetching", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(XML, { status: 200 });
    }) as unknown as typeof fetch;
    const svc = createLocalService(fetchImpl, () => NOW);
    const body = (await localGetJson("/api/v1/warnings?lat=60.17&lon=24.94&lang=fi", svc)) as WarningsResponse;
    const data = mergeWarningResponses([{ name: "Helsinki", body }]);
    expect(data).toHaveLength(1);

    const english = localizeWarnings(data, "en");
    setLanguageForTests("en");
    expect(english[0]).toMatchObject({ event: "Wind warning for sea areas", description: "Strong wind.", areas: ["Gulf of Finland"] });
    expect(warningBadge(english[0].color, english[0].badge, english[0].severity)).toBe("Orange");

    setLanguageForTests("fi");
    const finnish = localizeWarnings(english, "fi");
    expect(finnish[0]).toMatchObject({ event: "Tuulivaroitus merelle", description: "Navakkaa tuulta.", areas: ["Suomenlahti"] });
    expect(warningBadge(finnish[0].color, finnish[0].badge, finnish[0].severity)).toBe("Oranssi");
    expect(groupWarnings(finnish, "Helsinki")[0].kind).toBe("marine");
    expect(calls).toBe(1);
  });

  it("keeps warnings from older backends that send only one language", () => {
    const legacy = dedupeWarnings([{
      id: "a", event: "Tuulivaroitus", severity: "severe", badge: "Oranssi", color: "orange", scope: "land",
      areas: ["Uusimaa"], onset: "2026-12-02T12:00:00Z", expires: "2026-12-03T12:00:00Z",
      description: "Tuulta.", instruction: null, places: ["Helsinki"],
    }]);
    expect(localizeWarnings(legacy, "en")[0].event).toBe("Tuulivaroitus");
  });
});
