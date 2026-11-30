const test = require("node:test");
const assert = require("node:assert/strict");
const { matrixAssets } = require("../lib/winticker-renderer.cjs");

test("matrix card assets use the deskband grid", () => {
  const { grid } = matrixAssets();
  assert.deepEqual(grid, { pitch: 2, dotSize: 1, background: 0.16, halo: 0.18 });
});

test("matrix card assets carry 7-row glyphs for the card text", () => {
  const { glyphs, tabularDigits } = matrixAssets();
  for (const character of "AZaz09$%.,·…-+é") {
    assert.ok(glyphs[character], `glyph for ${character}`);
    const [advance, cells] = glyphs[character];
    assert.ok(advance >= 1);
    for (let index = 1; index < cells.length; index += 2) assert.ok(cells[index] >= 0 && cells[index] < 7);
  }
  assert.deepEqual(glyphs[" "][1], []);
  const advances = new Set(Object.values(tabularDigits).map(([advance]) => advance));
  assert.equal(advances.size, 1, "tabular digits share one advance");
});

test("matrix card assets include the card pictograms and market patterns", () => {
  const { icons, marketPatterns, marketColors } = matrixAssets();
  for (const name of ["grip", "eye", "eyeClosed", "trash", "bell", "warning", "up", "down", "neutral"]) {
    assert.ok(Array.isArray(icons[name]) && icons[name].length, name);
  }
  for (const state of ["REGULAR", "PRE", "POST", "CLOSED"]) {
    for (const row of marketPatterns[state]) for (const cell of row) assert.ok(cell === "." || marketColors[cell], `${state} color ${cell}`);
  }
});
