// electron-builder configuration for the desktop (GitHub release) build.
//
// It produces the unpacked app in dist/desktop/win-unpacked; the Inno Setup
// script in installer/WinTicker.iss turns that folder into the installer.
// Unlike the Store package, this edition can host the Windows 10 DeskBand, so
// it also ships the registrar the app uses to show and hide the band.
const storeConfig = require("./electron-builder.config.cjs");

const { appx, ...shared } = storeConfig;

module.exports = {
  ...shared,
  directories: { ...shared.directories, output: "dist/desktop" },
  files: [...shared.files, "native/bin/WinTickerDeskBandInstaller.exe"],
  win: { ...shared.win, target: [{ target: "dir", arch: ["x64"] }] },
};
