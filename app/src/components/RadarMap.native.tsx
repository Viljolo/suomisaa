import { Camera, ImageSource, Layer, Map, ViewAnnotation } from "@maplibre/maplibre-react-native";
import { StyleSheet, View } from "react-native";
import { FINLAND_GEO_BOUNDS } from "../../../packages/weather-core/src/radar";
import type { WindPoint } from "../api";
import { WindArrow } from "./WindArrow";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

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
  const bounds = FINLAND_GEO_BOUNDS;
  return (
    <View testID="radar-map" style={styles.fill}>
      <Map style={styles.fill} mapStyle={STYLE}>
        <Camera initialViewState={{ center: [lon, lat], zoom: 6.2 }} />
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
            <Layer id="radar-layer" type="raster" paint={{ "raster-opacity": 0.75 }} />
          </ImageSource>
        ) : null}
        {points.map((point) => (
          <ViewAnnotation key={`${point.lat}-${point.lon}`} lngLat={[point.lon, point.lat]} anchor="center">
            <WindArrow rotation={point.rotationDeg} size={point.size} color={point.color} label={point.label} />
          </ViewAnnotation>
        ))}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
