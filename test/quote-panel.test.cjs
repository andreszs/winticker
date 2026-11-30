const test = require("node:test");
const assert = require("node:assert/strict");
const { buildQuotePanel, quotePanelColumns } = require("../lib/winticker-renderer.cjs");

const up = { price: "$350.42", percent: "+0.35%", quote: { changePercent: 0.35, marketState: "REGULAR" } };
const down = { price: "$107,234.56", percent: "-1.94%", quote: { changePercent: -1.94, marketState: "POST" } };

const colorsIn = (panel, fromColumn, toColumn) => new Set(panel.cells.filter(([column]) => column >= fromColumn && column < toColumn).map(([, , color]) => color));
const rowsUsed = (panel) => new Set(panel.cells.map(([, row]) => row));

test("quote panels share one width wide enough for the longest price", () => {
  const columns = quotePanelColumns([up, down]);
  assert.ok(columns > quotePanelColumns([up]));
  for (const item of [up, down]) {
    const panel = buildQuotePanel(item, columns);
    assert.equal(panel.columns, columns);
    assert.equal(panel.rows, 18);
    assert.ok(panel.cells.every(([column, row]) => column >= 0 && column < columns && row >= 0 && row < 18));
  }
});

test("quote panels color the change by direction and draw the market pictogram", () => {
  const columns = quotePanelColumns([up, down]);
  const rising = buildQuotePanel(up, columns);
  const falling = buildQuotePanel(down, columns);
  assert.ok(colorsIn(rising, 12, columns).has("#42d986"));
  assert.ok(colorsIn(falling, 12, columns).has("#ff5f72"));
  assert.ok(colorsIn(rising, 0, 11).has("#78e4c7"), "regular-session pictogram in the icon area");
  assert.ok(rowsUsed(rising).has(1) && rowsUsed(rising).has(16), "price and change on two lines");
});

test("error, hidden and waiting panels show one centered line", () => {
  const error = buildQuotePanel({ errorActive: true, errorStatus: 403, quote: null });
  assert.ok(colorsIn(error, 0, 11).has("#FFD23F"), "warning pictogram");
  assert.ok(!rowsUsed(error).has(1) && rowsUsed(error).has(5));

  const hidden = buildQuotePanel({ hidden: true, quote: { marketState: "REGULAR" } });
  assert.equal(colorsIn(hidden, 0, 11).size, 0, "hidden symbols show no pictogram");
  assert.ok(hidden.cells.length > 0);

  const waiting = buildQuotePanel({ quote: null });
  assert.ok(waiting.cells.length > 0);
});

test("a triggered alert replaces the market pictogram with the bell", () => {
  const panel = buildQuotePanel({ ...up, alertActive: true });
  assert.ok(colorsIn(panel, 0, 11).has("#ffd54a"));
  assert.ok(!colorsIn(panel, 0, 11).has("#78e4c7"));
});
