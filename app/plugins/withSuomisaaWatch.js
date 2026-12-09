// Expo config plugin: Suomisää Apple Watch app + watch face complications.
// Usage in app.config.ts:  plugins: [..., "./plugins/withSuomisaaWatch"]
const fs = require("fs");
const path = require("path");
const { withFinalizedMod } = require("expo/config-plugins");
const withAppleTargets = require("@bacons/apple-targets/app.plugin");

const TEAM_ID = "DM37J829B6"; // Leap Laboratory / Ville-Juhani (from the App Store provisioning profile)

/** Keeps watch target versions identical to the iPhone app (App Store Connect requirement). */
function syncWatchVersions(pbxproj, version, build) {
  return pbxproj.replace(/buildSettings = \{([\s\S]*?)\n\t\t\t\};/g, (block, body) => {
    if (!/SDKROOT = watchos;/.test(body)) return block;
    return block
      .replace(/MARKETING_VERSION = [^;]+;/, `MARKETING_VERSION = ${version};`)
      .replace(/CURRENT_PROJECT_VERSION = [^;]+;/, `CURRENT_PROJECT_VERSION = ${build};`);
  });
}

const withSuomisaaWatch = (config, props = {}) => {
  config.ios = config.ios || {};
  config.ios.appleTeamId = config.ios.appleTeamId || props.appleTeamId || TEAM_ID;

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
