// Writes fi and en InfoPlist.strings so permission prompts follow the device language.
const fs = require("fs");
const path = require("path");
const { withDangerousMod, withInfoPlist } = require("expo/config-plugins");

function stringsFile(location) {
  const escaped = String(location).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `NSLocationWhenInUseUsageDescription = "${escaped}";\n`;
}

function withIosLocalizations(config, props = {}) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.CFBundleDevelopmentRegion = "fi";
    cfg.modResults.CFBundleLocalizations = ["fi", "en"];
    return cfg;
  });

  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const projectName = cfg.modRequest.projectName;
      const root = path.join(cfg.modRequest.platformProjectRoot, projectName);
      const fi = props.fi || cfg.ios?.infoPlist?.NSLocationWhenInUseUsageDescription || "";
      const en = props.en || fi;
      for (const [lang, text] of [
        ["fi", fi],
        ["en", en],
      ]) {
        const dir = path.join(root, `${lang}.lproj`);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "InfoPlist.strings"), stringsFile(text));
      }
      return cfg;
    },
  ]);
}

module.exports = withIosLocalizations;
