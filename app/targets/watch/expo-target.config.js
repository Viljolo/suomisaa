// Apple Watch app target (single-target SwiftUI watch app embedded in the iPhone app).
const path = require("path");
const shared = require("../../plugins/watch-shared");

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => {
  const brand = shared.loadBrand(config._internal?.projectRoot ?? path.join(__dirname, "..", ".."));
  shared.writeInfoPlist(__dirname, {
    ...shared.commonInfo(config, brand),
    WKApplication: true,
    // Installable and usable without the iPhone nearby (direct MET Norway fallback).
    WKRunsIndependentlyOfCompanionApp: true,
    NSLocationWhenInUseUsageDescription: `${brand.name} käyttää sijaintiasi näyttääkseen lähimmän paikkakunnan sään kellossa.`,
    CFBundleURLTypes: [{ CFBundleURLSchemes: ["suomisaa-watch"] }],
  });
  return {
    type: "watch",
    name: "SuomisaaWatch",
    displayName: brand.name,
    bundleIdentifier: ".watchkitapp",
    deploymentTarget: shared.WATCHOS_DEPLOYMENT_TARGET,
    icon: "../../assets/icon.png",
    colors: { $accent: "#FF3B30" },
    entitlements: shared.appGroupEntitlements(config),
  };
};
