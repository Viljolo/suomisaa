/** Trimmed from a live FMI WFS simple response (2026-12-02), plus one extra symbol hour. */
export const FMI_EDITED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection timeStamp="2026-12-02T12:32:17Z" numberReturned="4"
  xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:BsWfs="http://xml.fmi.fi/schema/wfs/2.0">
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.1">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>Temperature</BsWfs:ParameterName>
      <BsWfs:ParameterValue>6.74</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.2">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WindSpeedMS</BsWfs:ParameterName>
      <BsWfs:ParameterValue>7.8</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.3">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WindDirection</BsWfs:ParameterName>
      <BsWfs:ParameterValue>228.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.4">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WindGust</BsWfs:ParameterName>
      <BsWfs:ParameterValue>NaN</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.5">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>Precipitation1h</BsWfs:ParameterName>
      <BsWfs:ParameterValue>0.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.6">
      <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WeatherSymbol3</BsWfs:ParameterName>
      <BsWfs:ParameterValue>1.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.7">
      <BsWfs:Time>2026-12-02T13:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>Temperature</BsWfs:ParameterName>
      <BsWfs:ParameterValue>5.1</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.8">
      <BsWfs:Time>2026-12-02T13:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>Precipitation1h</BsWfs:ParameterName>
      <BsWfs:ParameterValue>0.4</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.9">
      <BsWfs:Time>2026-12-02T13:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WeatherSymbol3</BsWfs:ParameterName>
      <BsWfs:ParameterValue>32.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.10">
      <BsWfs:Time>2026-12-02T14:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WeatherSymbol3</BsWfs:ParameterName>
      <BsWfs:ParameterValue>52.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
  <wfs:member>
    <BsWfs:BsWfsElement gml:id="BsWfsElement.11">
      <BsWfs:Time>2026-12-02T14:00:00Z</BsWfs:Time>
      <BsWfs:ParameterName>WeatherSymbol3</BsWfs:ParameterName>
      <BsWfs:ParameterValue>999.0</BsWfs:ParameterValue>
    </BsWfs:BsWfsElement>
  </wfs:member>
</wfs:FeatureCollection>`;

export const FMI_EXCEPTION_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ExceptionReport xmlns="http://www.opengis.net/ows/1.1" version="2.0.0">
  <Exception exceptionCode="InvalidParameterValue">
    <ExceptionText>Unknown parameter</ExceptionText>
  </Exception>
</ExceptionReport>`;

export const WAM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:BsWfs="http://xml.fmi.fi/schema/wfs/2.0">
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>SigWaveHeight</BsWfs:ParameterName>
    <BsWfs:ParameterValue>1.605</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>WavePeriod</BsWfs:ParameterName>
    <BsWfs:ParameterValue>6</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>WaveDirection</BsWfs:ParameterName>
    <BsWfs:ParameterValue>253</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T18:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>SigWaveHeight</BsWfs:ParameterName>
    <BsWfs:ParameterValue>2.2</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
</wfs:FeatureCollection>`;

export const SEA_XML = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:BsWfs="http://xml.fmi.fi/schema/wfs/2.0">
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>SeaLevel</BsWfs:ParameterName>
    <BsWfs:ParameterValue>7.3</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>SeaLevelN2000</BsWfs:ParameterName>
    <BsWfs:ParameterValue>28.4</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
</wfs:FeatureCollection>`;

export const MAREO_XML = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:BsWfs="http://xml.fmi.fi/schema/wfs/2.0">
  <wfs:member><BsWfs:BsWfsElement>
    <BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time>
    <BsWfs:ParameterName>TW</BsWfs:ParameterName>
    <BsWfs:ParameterValue>4.7</BsWfs:ParameterValue>
  </BsWfs:BsWfsElement></wfs:member>
</wfs:FeatureCollection>`;

export const CAP_ATOM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Ilmatieteen laitoksen varoitukset</title>
  <updated>2026-12-02T09:25:20Z</updated>
  <entry>
    <id>urn:oid:land-helsinki</id>
    <title>Oranssi liikennesää: Helsinki</title>
    <content type="text/xml">
      <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <identifier>urn:oid:land-helsinki</identifier>
        <status>Actual</status>
        <msgType>Alert</msgType>
        <info>
          <language>fi-FI</language>
          <event>Liikennesää</event>
          <urgency>Expected</urgency>
          <severity>Severe</severity>
          <onset>2026-12-02T11:25:19+02:00</onset>
          <expires>2026-12-03T00:00:00+02:00</expires>
          <description>Ajokeli on erittäin huono lumisateen vuoksi.</description>
          <instruction>Vältä tarpeetonta matkustamista.</instruction>
          <parameter><valueName>color</valueName><value>orange</value></parameter>
          <eventCode><valueName>profile:cap</valueName><value>trafficWeather</value></eventCode>
          <area>
            <areaDesc>Helsinki</areaDesc>
            <polygon>60.10,24.80 60.10,25.10 60.30,25.10 60.30,24.80 60.10,24.80</polygon>
          </area>
        </info>
        <info>
          <language>en-GB</language>
          <event>Road weather</event>
          <description>Ignore English when Finnish exists.</description>
        </info>
      </alert>
    </content>
  </entry>
  <entry>
    <id>urn:oid:land-enontekio</id>
    <content type="text/xml">
      <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <identifier>urn:oid:land-enontekio</identifier>
        <status>Actual</status>
        <msgType>Alert</msgType>
        <info>
          <language>fi-FI</language>
          <event>Liikennesää</event>
          <severity>Moderate</severity>
          <onset>2026-12-02T11:25:19+02:00</onset>
          <expires>2026-12-03T00:00:00+02:00</expires>
          <description>Ajokeli on huono.</description>
          <parameter><valueName>color</valueName><value>yellow</value></parameter>
          <area>
            <areaDesc>Enontekiö</areaDesc>
            <polygon>68.30,23.00 68.30,24.20 69.00,24.20 69.00,23.00 68.30,23.00</polygon>
          </area>
        </info>
      </alert>
    </content>
  </entry>
  <entry>
    <id>urn:oid:sea-gulf</id>
    <content type="text/xml">
      <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <identifier>urn:oid:sea-gulf</identifier>
        <status>Actual</status>
        <msgType>Update</msgType>
        <info>
          <language>fi-FI</language>
          <event>Tuulivaroitus merelle</event>
          <severity>Moderate</severity>
          <urgency>Expected</urgency>
          <onset>2026-12-02T11:25:19+02:00</onset>
          <expires>2026-12-03T07:00:00+02:00</expires>
          <description>Kovan tuulen varoitus: Lounaistuulta 14 m/s.</description>
          <parameter><valueName>color</valueName><value>yellow</value></parameter>
          <eventCode><valueName>profile:cap</valueName><value>seaWind</value></eventCode>
          <area>
            <areaDesc>Suomenlahden länsiosa</areaDesc>
            <polygon>59.40,22.00 59.40,24.00 59.90,24.00 59.90,22.00 59.40,22.00</polygon>
          </area>
        </info>
      </alert>
    </content>
  </entry>
  <entry>
    <id>urn:oid:cancel-me</id>
    <content type="text/xml">
      <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <identifier>urn:oid:cancel-me</identifier>
        <status>Actual</status>
        <msgType>Cancel</msgType>
        <info>
          <language>fi-FI</language>
          <event>Tuulivaroitus</event>
          <severity>Severe</severity>
          <expires>2026-12-04T00:00:00Z</expires>
          <description>Peruttu.</description>
        </info>
      </alert>
    </content>
  </entry>
  <entry>
    <id>urn:oid:expired</id>
    <content type="text/xml">
      <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <identifier>urn:oid:expired</identifier>
        <status>Actual</status>
        <msgType>Alert</msgType>
        <info>
          <language>fi-FI</language>
          <event>Tuulivaroitus</event>
          <severity>Extreme</severity>
          <expires>2026-12-01T00:00:00Z</expires>
          <description>Vanhentunut.</description>
          <area><areaDesc>Helsinki</areaDesc><polygon>60.10,24.80 60.10,25.10 60.30,25.10 60.30,24.80 60.10,24.80</polygon></area>
        </info>
      </alert>
    </content>
  </entry>
</feed>`;

export const RADAR_XML = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:wfs="http://www.opengis.net/wfs/2.0">
  <wfs:member>
    <gml:rangeSet>
      <gml:File>
        <gml:fileReference>https://openwms.fmi.fi/geoserver/Radar/wms?service=WMS&amp;version=1.3.0&amp;request=GetMap&amp;time=2026-12-02T12:05:00Z&amp;format=image%2Fgeotiff</gml:fileReference>
      </gml:File>
    </gml:rangeSet>
  </wfs:member>
  <wfs:member>
    <gml:rangeSet>
      <gml:File>
        <gml:fileReference>https://openwms.fmi.fi/geoserver/Radar/wms?service=WMS&amp;version=1.3.0&amp;request=GetMap&amp;time=2026-12-02T12:00:00Z&amp;format=image%2Fgeotiff</gml:fileReference>
      </gml:File>
    </gml:rangeSet>
  </wfs:member>
</wfs:FeatureCollection>`;

export const MET_JSON = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [24.9384, 60.1699] },
  properties: {
    meta: { updated_at: "2026-12-02T12:05:04Z" },
    timeseries: [
      {
        time: "2026-12-02T12:00:00Z",
        data: {
          instant: {
            details: {
              air_pressure_at_sea_level: 1017.1,
              air_temperature: 6.7,
              cloud_area_fraction: 100,
              relative_humidity: 89.4,
              wind_from_direction: 228,
              wind_speed: 9.4,
              wind_speed_of_gust: 12.1,
            },
          },
          next_6_hours: {
            summary: { symbol_code: "lightrain" },
            details: { precipitation_amount: 1 },
          },
          next_1_hours: {
            summary: { symbol_code: "cloudy" },
            details: { precipitation_amount: 0 },
          },
        },
      },
      {
        time: "2026-12-02T13:00:00Z",
        data: {
          instant: { details: { air_temperature: 4.2, wind_speed: 6 } },
          next_6_hours: {
            summary: { symbol_code: "lightsnow" },
            details: { precipitation_amount: 6 },
          },
        },
      },
    ],
  },
};
