// iPhone Home Screen and Lock Screen Widgets (WidgetKit extension)
const path = require("path");
const shared = require("../../plugins/watch-shared");

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => {
  const brand = shared.loadBrand(config._internal?.projectRoot ?? path.join(__dirname, "..", ".."));
  shared.writeInfoPlist(__dirname, {
    ...shared.commonInfo(config, brand),
    NSExtension: { NSExtensionPointIdentifier: "com.apple.widgetkit-extension" },
    CFBundleDisplayName: brand.name,
  });
  return {
    type: "widget",
    name: "SuomisaaWidgets",
    displayName: brand.name,
    bundleIdentifier: ".widgets",
    // iOS 18 so the same extension can host WidgetKit families and Control Center controls
    // without an availability split inside WidgetBundle (that split does not type-check).
    deploymentTarget: "18.0",
    colors: { $accent: "#003580", $widgetBackground: "#0B1F3A" },
    entitlements: shared.appGroupEntitlements(config),
  };
};
