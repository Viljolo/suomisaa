import { Camera, ImageSource, Layer, Map, ViewAnnotation, type CameraRef } from "@maplibre/maplibre-react-native";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { FINLAND_GEO_BOUNDS } from "../../../packages/weather-core/src/radar";
import { useTheme } from "../theme-context";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

export function RadarMap({
  imageUrl,
  lat,
  lon,
  recenterKey = 0,
}: {
  imageUrl: string | null;
  lat: number;
  lon: number;
  recenterKey?: number;
}) {
  const theme = useTheme();
  const camera = useRef<CameraRef>(null);
  const bounds = FINLAND_GEO_BOUNDS;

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
        {imageUrl ? (
          <ImageSource
            id="radar"
            url={imageUrl}
            coordinates={[
              [bounds.west, bounds.north],
              [bounds.east, bounds.north],
              [bounds.east, bounds.south],
              [bounds.west, bounds.south],
            ]}
          >
            <Layer id="radar-layer" type="raster" paint={{ "raster-opacity": 0.78 }} />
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
