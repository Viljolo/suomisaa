// Watch face complications (WidgetKit accessory widgets), embedded in the Watch app.
const path = require("path");
const shared = require("../../plugins/watch-shared");

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => {
  const brand = shared.loadBrand(config._internal?.projectRoot ?? path.join(__dirname, "..", ".."));
  shared.writeInfoPlist(__dirname, {
    ...shared.commonInfo(config, brand),
    NSExtension: { NSExtensionPointIdentifier: "com.apple.widgetkit-extension" },
  });
  return {
    type: "watch-widget",
    name: "SuomisaaComplications",
    displayName: brand.name,
    bundleIdentifier: ".watchkitapp.widgets",
    deploymentTarget: shared.WATCHOS_DEPLOYMENT_TARGET,
    colors: { $accent: "#FF3B30", $widgetBackground: "#0B1F3A" },
    entitlements: shared.appGroupEntitlements(config),
  };
};
