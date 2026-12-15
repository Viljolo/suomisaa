// Expo config plugin: Suomisää Apple Watch app + watch face complications.
// Usage in app.config.ts:  plugins: [..., "./plugins/withSuomisaaWatch"]
const fs = require("fs");
const path = require("path");
const { withEntitlementsPlist, withFinalizedMod } = require("expo/config-plugins");
const withAppleTargets = require("@bacons/apple-targets/app.plugin");

const TEAM_ID = "DM37J829B6"; // Leap Laboratory / Ville-Juhani (from the App Store provisioning profile)

/** Keeps watch target versions identical to the iPhone app (App Store Connect requirement).
 *  The iPhone widget extension is iPhone-only, matching the app (supportsTablet: false). */
function syncWatchVersions(pbxproj, version, build) {
  return pbxproj.replace(/buildSettings = \{([\s\S]*?)\n\t\t\t\};/g, (block, body) => {
    if (/SDKROOT = watchos;/.test(body)) {
      return block
        .replace(/MARKETING_VERSION = [^;]+;/, `MARKETING_VERSION = ${version};`)
        .replace(/CURRENT_PROJECT_VERSION = [^;]+;/, `CURRENT_PROJECT_VERSION = ${build};`);
    }
    if (/PRODUCT_BUNDLE_IDENTIFIER = [^;]*\.widgets;/.test(body)) {
      return block.replace(/TARGETED_DEVICE_FAMILY = [^;]+;/, "TARGETED_DEVICE_FAMILY = 1;");
    }
    return block;
  });
}

/** The iPhone app must share the App Group so widgets and the watch read the same forecast. */
function withMainAppGroup(config) {
  return withEntitlementsPlist(config, (cfg) => {
    if (process.env.SUOMISAA_WATCH_APP_GROUP === "0") return cfg;
    const bundleId = cfg.ios?.bundleIdentifier;
    if (!bundleId) return cfg;
    const group = `group.${bundleId}`;
    const key = "com.apple.security.application-groups";
    const current = Array.isArray(cfg.modResults[key]) ? cfg.modResults[key] : [];
    if (!current.includes(group)) cfg.modResults[key] = [...current, group];
    return cfg;
  });
}

const withSuomisaaWatch = (config, props = {}) => {
  config.ios = config.ios || {};
  config.ios.appleTeamId = config.ios.appleTeamId || props.appleTeamId || TEAM_ID;

  config = withMainAppGroup(config);
  config = withAppleTargets(config, { root: props.root || "./targets" });

  config = withFinalizedMod(config, [
    "ios",
    async (cfg) => {
      const iosDir = cfg.modRequest.platformProjectRoot;
      const proj = fs.readdirSync(iosDir).find((f) => f.endsWith(".xcodeproj"));
      if (!proj) return cfg;
      const file = path.join(iosDir, proj, "project.pbxproj");
      const before = fs.readFileSync(file, "utf8");
      const after = syncWatchVersions(before, cfg.version, cfg.ios.buildNumber || "1");
      if (after !== before) fs.writeFileSync(file, after);
      return cfg;
    },
  ]);
  return config;
};

module.exports = withSuomisaaWatch;
module.exports.syncWatchVersions = syncWatchVersions;
