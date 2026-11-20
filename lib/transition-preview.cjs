const PREVIEW_SETTLE_MS = 650;

function requestTransitionPreview(state, transition) {
  state.previewPending = true;
  state.previewTransition = transition;
  state.previewDelayMs = PREVIEW_SETTLE_MS;
}

function settleTransitionPreview(state) {
  if (state.previewPending) state.previewDelayMs = PREVIEW_SETTLE_MS;
}

function consumeTransitionPreviewTick(state, tickMs) {
  if (!state.previewPending) return null;
  state.previewDelayMs = Math.max(0, state.previewDelayMs - tickMs);
  if (state.previewDelayMs > 0) return null;
  const transition = state.previewTransition;
  state.previewPending = false;
  state.previewTransition = null;
  return transition;
}

module.exports = {
  PREVIEW_SETTLE_MS,
  consumeTransitionPreviewTick,
  requestTransitionPreview,
  settleTransitionPreview,
};
