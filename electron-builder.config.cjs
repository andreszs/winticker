// electron-builder configuration for the Microsoft Store (MSIX/AppX) build.
//
// The Store identity comes from Partner Center → Product management → Product
// identity. Override it with WINTICKER_STORE_* environment variables to build a
// locally installable package under a different identity.
const store = {
  identityName: process.env.WINTICKER_STORE_IDENTITY_NAME || "WinTicker.Dev",
  publisher: process.env.WINTICKER_STORE_PUBLISHER || "CN=WinTicker Dev",
  publisherDisplayName: process.env.WINTICKER_STORE_PUBLISHER_DISPLAY_NAME || "andreszs",
};

module.exports = {
  appId: "net.argim.winticker",
  productName: "WinTicker",
  directories: { output: "dist", buildResources: "build" },
  files: [
    "package.json",
    "electron/**",
    "lib/**",
    "src/**",
    "assets/**",
    "native/bin/WinTicker.ico",
    "native/bin/WinTickerAppBar.exe",
  ],
  // Executables cannot be spawned from inside app.asar.
  asarUnpack: ["native/bin/**"],
  npmRebuild: false,
  win: {
    target: [{ target: "appx", arch: ["x64"] }],
    icon: "native/bin/WinTicker.ico",
  },
  appx: {
    ...store,
    applicationId: "WinTicker",
    displayName: "WinTicker",
    backgroundColor: "transparent",
    languages: ["en-US"],
    minVersion: "10.0.17763.0",
    maxVersionTested: "10.0.26100.0",
    customManifestPath: "AppxManifest.xml",
    artifactName: "${productName}-${version}-${arch}.${ext}",
  },
};
