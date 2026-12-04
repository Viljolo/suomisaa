import { Camera, GeoJSONSource, ImageSource, Layer, Map, RasterSource, ViewAnnotation, type CameraRef } from "@maplibre/maplibre-react-native";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { FINLAND_GEO_BOUNDS } from "../../../packages/weather-core/src/radar";
import { absoluteUrl, type RadarFrame } from "../api";
import { useTheme } from "../theme-context";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

/**
 * Radar frames are tiled WMS layers (transparent PNG, our own colour ramp), one source per
 * frame. All frames stay mounted so playback only flips opacity and never reloads or flickers.
 */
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
  const theme = useTheme();
  const camera = useRef<CameraRef>(null);
  const bounds = FINLAND_GEO_BOUNDS;
  const active = frames[index];

  useEffect(() => {
    camera.current?.easeTo({ center: [lon, lat], zoom: 7, duration: 600 });
  }, [lat, lon, recenterKey]);

  return (
    <View testID="radar-map" style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={STYLE}
        logo={false}
        compass={false}
        attribution
        // Legend pills, GPS button and the playback bar float over the corners; keep OSM attribution visible.
        attributionPosition={{ top: 104, left: 10 }}
      >
        <Camera ref={camera} initialViewState={{ center: [lon, lat], zoom: 7 }} />
        {frames.map((frame) =>
          frame.cells ? (
            <GeoJSONSource key={frame.id} id={`radar-${frame.id}`} data={frame.cells as never}>
              <Layer
                id={`radar-layer-${frame.id}`}
                type="fill"
                paint={{ "fill-color": ["get", "color"], "fill-opacity": frame.id === active?.id ? 0.62 : 0, "fill-antialias": false }}
              />
            </GeoJSONSource>
          ) : frame.tileUrl ? (
            <RasterSource key={frame.id} id={`radar-${frame.id}`} tiles={[frame.tileUrl]} tileSize={256} minzoom={3} maxzoom={10}>
              <Layer
                id={`radar-layer-${frame.id}`}
                type="raster"
                paint={{ "raster-opacity": frame.id === active?.id ? 1 : 0, "raster-fade-duration": 0 }}
              />
            </RasterSource>
          ) : null,
        )}
        {active && !active.tileUrl && active.imagePath ? (
          <ImageSource
            id="radar-image"
            url={absoluteUrl(active.imagePath)}
            coordinates={[
              [bounds.west, bounds.north],
              [bounds.east, bounds.north],
              [bounds.east, bounds.south],
              [bounds.west, bounds.south],
            ]}
          >
            <Layer id="radar-image-layer" type="raster" paint={{ "raster-opacity": 1, "raster-fade-duration": 0 }} />
          </ImageSource>
        ) : null}
        <ViewAnnotation lngLat={[lon, lat]} anchor="center">
          <View style={[styles.dot, { borderColor: "#FFFFFF", backgroundColor: theme.night ? "#4DA3FF" : "#1B6EC2" }]} />
        </ViewAnnotation>
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
});
