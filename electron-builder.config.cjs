// electron-builder configuration for the Microsoft Store (MSIX/AppX) build.
//
// The Store identity comes from Partner Center → Product management → Product
// identity. WINTICKER_STORE_* environment variables can override it.
const store = {
  identityName: process.env.WINTICKER_STORE_IDENTITY_NAME || "54658Argim.net.WinTicker",
  publisher: process.env.WINTICKER_STORE_PUBLISHER || "CN=58D9E03E-1268-4BEF-AD21-E1176E96955F",
  publisherDisplayName: process.env.WINTICKER_STORE_PUBLISHER_DISPLAY_NAME || "Argim.net",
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
