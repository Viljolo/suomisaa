import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type HostInstance } from "react-native";
import "maplibre-gl/dist/maplibre-gl.css";
import { FINLAND_GEO_BOUNDS } from "../../../packages/weather-core/src/radar";
import type { WindPoint } from "../api";
import { WindArrow } from "./WindArrow";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

function corners(): [[number, number], [number, number], [number, number], [number, number]] {
  const bounds = FINLAND_GEO_BOUNDS;
  return [
    [bounds.west, bounds.north],
    [bounds.east, bounds.north],
    [bounds.east, bounds.south],
    [bounds.west, bounds.south],
  ];
}

export function RadarMap({
  imageUrl,
  lat,
  lon,
  points,
}: {
  imageUrl: string | null;
  lat: number;
  lon: number;
  points: WindPoint[];
}) {
  const host = useRef<HostInstance>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const projectRef = useRef<(map: import("maplibre-gl").Map | null) => void>(() => undefined);
  const [ready, setReady] = useState(false);
  const [arrows, setArrows] = useState<Array<WindPoint & { x: number; y: number }>>([]);

  projectRef.current = (map) => {
    if (!map) return;
    try {
      setArrows(
        pointsRef.current.map((point) => {
          const pixel = map.project([point.lon, point.lat]);
          return { ...point, x: pixel.x, y: pixel.y };
        }),
      );
    } catch {
      setArrows([]);
    }
  };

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
        center: [lon, lat],
        zoom: 8.5,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      const refresh = () => {
        if (!map) return;
        map.resize();
        projectRef.current(map);
      };
      map.on("load", () => {
        if (cancelled || !map) return;
        setReady(true);
        refresh();
      });
      map.on("move", () => projectRef.current(map));
      observer = new ResizeObserver(() => refresh());
      observer.observe(node);
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [lat, lon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !imageUrl) return;
    const source = map.getSource("radar") as import("maplibre-gl").ImageSource | undefined;
    if (!source) {
      map.addSource("radar", { type: "image", url: imageUrl, coordinates: corners() });
      map.addLayer({ id: "radar-layer", type: "raster", source: "radar", paint: { "raster-opacity": 0.72 } });
    } else {
      source.updateImage({ url: imageUrl, coordinates: corners() });
    }
  }, [imageUrl, ready]);

  useEffect(() => {
    projectRef.current(mapRef.current);
  }, [points, ready]);

  return (
    <View testID="radar-map" style={styles.fill} collapsable={false}>
      <View ref={host} style={styles.fill} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {arrows.map((arrow) => (
          <View key={`${arrow.lat}-${arrow.lon}`} style={[styles.arrow, { left: arrow.x - arrow.size / 2, top: arrow.y - arrow.size }]}>
            <WindArrow rotation={arrow.rotationDeg} size={arrow.size} color={arrow.color} label={arrow.label} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  arrow: { position: "absolute" },
});
