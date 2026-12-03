import brandConfig from "../../../brand.config.json";

/** Single branding source: repo-root brand.config.json. */
export const brand = brandConfig;
export type Brand = typeof brand;
