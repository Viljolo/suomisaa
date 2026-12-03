import { PNG } from "pngjs";
import { precipColor } from "../../packages/weather-core/src/radar";

export function renderGridPng(values: ArrayLike<number>, width: number, height: number): Buffer {
  const png = new PNG({ width, height, colorType: 6 });
  for (let index = 0; index < width * height; index += 1) {
    const [red, green, blue, alpha] = precipColor(values[index] ?? 0);
    const offset = index * 4;
    png.data[offset] = red;
    png.data[offset + 1] = green;
    png.data[offset + 2] = blue;
    png.data[offset + 3] = alpha;
  }
  return PNG.sync.write(png);
}
