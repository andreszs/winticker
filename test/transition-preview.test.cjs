const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  PREVIEW_SETTLE_MS,
  consumeTransitionPreviewTick,
  requestTransitionPreview,
  settleTransitionPreview,
} = require("../lib/transition-preview.cjs");

test("waits for a short settling pause before previewing a selected transition", () => {
  const state = {};
  requestTransitionPreview(state, "wipe");
  assert.equal(state.previewDelayMs, PREVIEW_SETTLE_MS);
  assert.equal(consumeTransitionPreviewTick(state, 600), null);
  assert.equal(consumeTransitionPreviewTick(state, 50), "wipe");
  assert.equal(state.previewPending, false);
});

test("keeps only the latest selection while another animation finishes", () => {
  const state = {};
  requestTransitionPreview(state, "wipe");
  requestTransitionPreview(state, "dissolve");
  settleTransitionPreview(state);
  assert.equal(consumeTransitionPreviewTick(state, PREVIEW_SETTLE_MS), "dissolve");
});

test("settings save queues a preview without resetting an active animation", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");
  assert.match(source, /transitionChanged && settings\.displayMode === "rotate"/);
  assert.match(source, /requestTransitionPreview\(animation, settings\.transition\)/);
  assert.match(source, /if \(resetRequired\) \{\s*startTimers\(\);\s*\} else/s);
});
