/** Coarse Finland sample used for wind arrows and MEPS precipitation frames. */
export const SAMPLE_POINTS = [
  { lat: 60.1, lon: 19.94 },
  { lat: 59.82, lon: 22.97 },
  { lat: 60.45, lon: 22.27 },
  { lat: 60.17, lon: 24.94 },
  { lat: 61.5, lon: 23.76 },
  { lat: 61.06, lon: 28.19 },
  { lat: 62.89, lon: 27.68 },
  { lat: 63.1, lon: 21.62 },
  { lat: 63.84, lon: 23.13 },
  { lat: 62.6, lon: 29.76 },
  { lat: 64.23, lon: 27.73 },
  { lat: 65.01, lon: 25.47 },
  { lat: 66.5, lon: 25.73 },
  { lat: 67.42, lon: 26.59 },
  { lat: 68.39, lon: 23.63 },
  { lat: 69.91, lon: 27.03 },
];

/** Verified FMI mareograph. Water temperature is shown only near this coast. */
export const MAREOGRAPHS = [{ id: "132310", name: "Helsinki Kaivopuisto", lat: 60.1537, lon: 24.9562 }];

/**
 * Wider lattice (about 1° latitude × 2° longitude, ~38 points over Finland and its coast) for the
 * hourly MEPS precipitation forecast frames. 16 points were too coarse to look like rain areas.
 */
export const PRECIP_POINTS: Array<{ lat: number; lon: number }> = [
  { lat: 60.0, lon: 20.5 }, { lat: 60.0, lon: 23.0 }, { lat: 60.0, lon: 25.5 }, { lat: 60.0, lon: 27.5 },
  { lat: 61.0, lon: 22.0 }, { lat: 61.0, lon: 24.0 }, { lat: 61.0, lon: 26.0 }, { lat: 61.0, lon: 28.0 }, { lat: 61.0, lon: 30.0 },
  { lat: 62.0, lon: 22.0 }, { lat: 62.0, lon: 24.5 }, { lat: 62.0, lon: 27.0 }, { lat: 62.0, lon: 29.5 }, { lat: 62.0, lon: 31.0 },
  { lat: 63.0, lon: 22.0 }, { lat: 63.0, lon: 24.5 }, { lat: 63.0, lon: 27.0 }, { lat: 63.0, lon: 29.5 }, { lat: 63.0, lon: 31.0 },
  { lat: 64.0, lon: 23.0 }, { lat: 64.0, lon: 25.5 }, { lat: 64.0, lon: 28.0 }, { lat: 64.0, lon: 30.0 },
  { lat: 65.0, lon: 24.5 }, { lat: 65.0, lon: 27.0 }, { lat: 65.0, lon: 29.5 },
  { lat: 66.0, lon: 25.0 }, { lat: 66.0, lon: 28.0 }, { lat: 66.0, lon: 29.5 },
  { lat: 67.0, lon: 24.0 }, { lat: 67.0, lon: 26.5 }, { lat: 67.0, lon: 29.0 },
  { lat: 68.0, lon: 23.5 }, { lat: 68.0, lon: 26.0 }, { lat: 68.0, lon: 28.5 },
  { lat: 69.0, lon: 26.0 }, { lat: 69.0, lon: 28.5 },
  { lat: 70.0, lon: 27.5 },
];
