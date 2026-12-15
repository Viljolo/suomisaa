// Shared helpers for the two Apple Watch targets (used by targets/*/expo-target.config.js).
const fs = require("fs");
const path = require("path");

/** Lowest watchOS that Xcode 27 (EAS image for Expo SDK 58) can target, and the lowest
 *  that has WidgetKit accessory complications. Apple Watch Series 4 / SE (1st gen) and newer. */
const WATCHOS_DEPLOYMENT_TARGET = "9.0";

function loadBrand(projectRoot) {
  for (const candidate of [path.join(projectRoot, "..", "brand.config.json"), path.join(projectRoot, "brand.config.json")]) {
    if (fs.existsSync(candidate)) return JSON.parse(fs.readFileSync(candidate, "utf8"));
  }
  throw new Error("[suomisaa-watch] brand.config.json not found");
}

function appGroupFor(bundleId) {
  return `group.${bundleId}`;
}

function esc(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function toXml(value, indent) {
  const pad = "\t".repeat(indent);
  if (typeof value === "boolean") return `${pad}<${value}/>`;
  if (typeof value === "number") return `${pad}<${Number.isInteger(value) ? "integer" : "real"}>${value}</${Number.isInteger(value) ? "integer" : "real"}>`;
  if (Array.isArray(value)) return `${pad}<array>\n${value.map((v) => toXml(v, indent + 1)).join("\n")}\n${pad}</array>`;
  if (value && typeof value === "object") {
    const body = Object.entries(value)
      .map(([k, v]) => `${pad}\t<key>${esc(k)}</key>\n${toXml(v, indent + 1)}`)
      .join("\n");
    return `${pad}<dict>\n${body}\n${pad}</dict>`;
  }
  return `${pad}<string>${esc(value)}</string>`;
}

/** Writes a deterministic Info.plist (the target folder's Info.plist is user-managed by apple-targets). */
function writeInfoPlist(dir, dict) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${toXml(dict, 0)}\n</plist>\n`;
  const file = path.join(dir, "Info.plist");
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== xml) fs.writeFileSync(file, xml);
}

/** Keys both watch targets read at runtime (SuomisaaConfig in SuomisaaShared.swift). */
function commonInfo(config, brand) {
  const bundleId = config.ios.bundleIdentifier;
  return {
    // Must equal the iPhone app's version/build or App Store Connect rejects the upload.
    CFBundleShortVersionString: String(config.version),
    CFBundleVersion: String(config.ios.buildNumber || "1"),
    SuomisaaAppGroup: appGroupFor(bundleId),
    SuomisaaUserAgent: brand.userAgent,
    SuomisaaDefaultPlaceName: brand.defaultLocation.name,
    SuomisaaDefaultLat: String(brand.defaultLocation.lat),
    SuomisaaDefaultLon: String(brand.defaultLocation.lon),
  };
}

/** Optional: set SUOMISAA_WATCH_APP_GROUP=0 to build without the App Group (before it exists in the portal). */
function appGroupEntitlements(config) {
  if (process.env.SUOMISAA_WATCH_APP_GROUP === "0") return undefined;
  return { "com.apple.security.application-groups": [appGroupFor(config.ios.bundleIdentifier)] };
}

module.exports = { WATCHOS_DEPLOYMENT_TARGET, loadBrand, appGroupFor, writeInfoPlist, commonInfo, appGroupEntitlements };
