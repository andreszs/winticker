function hideToTray(window) {
  if (!window || window.isDestroyed?.()) return;
  window.setSkipTaskbar(true);
  window.hide();
}

function showFromTray(window) {
  if (!window || window.isDestroyed?.()) return;
  window.setSkipTaskbar(false);
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

module.exports = { hideToTray, showFromTray };
