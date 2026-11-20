const HIDDEN_START_ARG = "--hidden";

function shouldStartHidden(argv = []) {
  return argv.includes(HIDDEN_START_ARG);
}

function buildLoginItemSettings({ launchAtLogin, executablePath, projectPath, isPackaged }) {
  return {
    openAtLogin: Boolean(launchAtLogin),
    path: executablePath,
    args: isPackaged
      ? [HIDDEN_START_ARG]
      : [projectPath, HIDDEN_START_ARG],
  };
}

module.exports = {
  HIDDEN_START_ARG,
  buildLoginItemSettings,
  shouldStartHidden,
};
