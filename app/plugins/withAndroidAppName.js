// Shows the real product name (Suomisää) under the Android launcher icon.
// The Expo config "name" stays ASCII ("Suomisaa") because EAS cannot resolve the Xcode target otherwise.
const { withStringsXml, AndroidConfig } = require("expo/config-plugins");
const brand = require("../../brand.config.json");

module.exports = function withAndroidAppName(config) {
  return withStringsXml(config, (cfg) => {
    cfg.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: "app_name", value: brand.name })],
      cfg.modResults,
    );
    return cfg;
  });
};
