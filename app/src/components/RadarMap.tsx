import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type HostInstance } from "react-native";
import "maplibre-gl/dist/maplibre-gl.css";
import { FINLAND_GEO_BOUNDS } from "../../../packages/weather-core/src/radar";
import { absoluteUrl, type RadarFrame } from "../api";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const PREFIX = "radar-";

function corners(): [[number, number], [number, number], [number, number], [number, number]] {
  const bounds = FINLAND_GEO_BOUNDS;
  return [
    [bounds.west, bounds.north],
    [bounds.east, bounds.north],
    [bounds.east, bounds.south],
    [bounds.west, bounds.south],
  ];
}

/** Web radar map: same tiled WMS frames as native, one raster source per frame, opacity flips on playback. */
export function RadarMap({
  frames,
  index,
  lat,
  lon,
  recenterKey = 0,
}: {
  frames: RadarFrame[];
  index: number;
  lat: number;
  lon: number;
  recenterKey?: number;
}) {
  const host = useRef<HostInstance>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markerRef = useRef<import("maplibre-gl").Marker | null>(null);
  const [ready, setReady] = useState(false);
  const start = useRef({ lat, lon });

  useEffect(() => {
    let map: import("maplibre-gl").Map | null = null;
    let observer: ResizeObserver | null = null;
    let cancelled = false;
    const node = host.current as unknown as HTMLElement | null;
    if (!node) return undefined;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled) return;
      map = new maplibre.Map({
        container: node,
        style: STYLE,
        center: [start.current.lon, start.current.lat],
        zoom: 7,
        attributionControl: false,
      });
      // Floating legend, GPS button and playback bar cover the corners: keep OSM attribution visible below the legend.
      if (!document.getElementById("suomisaa-map-ornaments")) {
        const css = document.createElement("style");
        css.id = "suomisaa-map-ornaments";
        css.textContent = ".maplibregl-ctrl-top-left{top:104px}.maplibregl-ctrl-top-right{top:104px}";
        document.head.appendChild(css);
      }
      map.addControl(new maplibre.AttributionControl({ compact: true }), "top-left");
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      const dot = document.createElement("div");
      dot.style.cssText = "width:18px;height:18px;border-radius:50%;border:3px solid #fff;background:#1B6EC2;box-shadow:0 1px 4px rgba(0,0,0,.35)";
      markerRef.current = new maplibre.Marker({ element: dot }).setLngLat([start.current.lon, start.current.lat]).addTo(map);
      map.on("load", () => {
        if (!cancelled) setReady(true);
      });
      observer = new ResizeObserver(() => map?.resize());
      observer.observe(node);
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    mapRef.current?.easeTo({ center: [lon, lat], zoom: 7, duration: 600 });
    markerRef.current?.setLngLat([lon, lat]);
  }, [lat, lon, recenterKey, ready]);

  // (Re)build one raster source per frame when the frame list changes.
  const frameKey = frames.map((frame) => frame.id).join("|");
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const style = map.getStyle();
    for (const layer of style.layers ?? []) if (layer.id.startsWith(PREFIX)) map.removeLayer(layer.id);
    for (const id of Object.keys(style.sources ?? {})) if (id.startsWith(PREFIX)) map.removeSource(id);
    for (const frame of frames) {
      const id = `${PREFIX}${frame.id}`;
      if (frame.cells) {
        map.addSource(id, { type: "geojson", data: frame.cells as never });
        map.addLayer({ id, type: "fill", source: id, paint: { "fill-color": ["get", "color"], "fill-opacity": 0, "fill-antialias": false } });
        continue;
      }
      if (frame.tileUrl) {
        map.addSource(id, { type: "raster", tiles: [frame.tileUrl], tileSize: 256, minzoom: 3, maxzoom: 10 });
      } else if (frame.imagePath) {
        map.addSource(id, { type: "image", url: absoluteUrl(frame.imagePath), coordinates: corners() });
      } else {
        continue;
      }
      map.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": 0, "raster-fade-duration": 0 } });
    }
  }, [frameKey, ready]);

  const activeId = frames[index]?.id;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const frame of frames) {
      const id = `${PREFIX}${frame.id}`;
      if (!map.getLayer(id)) continue;
      if (frame.cells) map.setPaintProperty(id, "fill-opacity", frame.id === activeId ? 0.62 : 0);
      else map.setPaintProperty(id, "raster-opacity", frame.id === activeId ? 1 : 0);
    }
  }, [activeId, frameKey, ready]);

  return (
    <View testID="radar-map" style={styles.fill} collapsable={false}>
      <View ref={host} style={styles.fill} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
