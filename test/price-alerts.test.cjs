const test = require("node:test");
const assert = require("node:assert/strict");
const {
  conditionMet, evaluateAlerts, normalizeAlerts, updateAlertStatus,
} = require("../lib/price-alerts.cjs");

const base = {
  id: "alert-12345678", symbol: "AAPL", type: "price-above", threshold: 200,
  status: "armed", createdAt: "2026-11-21T10:00:00.000Z", updatedAt: "2026-11-21T10:00:00.000Z",
};

test("normalizes valid alerts and rejects malformed persisted entries", () => {
  assert.deepEqual(normalizeAlerts({ alerts: [base, { id: "bad", symbol: "AAPL", type: "wat", threshold: 0 }] }).map((alert) => alert.id), [base.id]);
});

test("evaluates inclusive price and daily percentage thresholds", () => {
  assert.equal(conditionMet(base, { price: 200 }), true);
  assert.equal(conditionMet({ ...base, type: "price-below", threshold: 190 }, { price: 190 }), true);
  assert.equal(conditionMet({ ...base, type: "percent-above", threshold: 2 }, { changePercent: 2 }), true);
  assert.equal(conditionMet({ ...base, type: "percent-below", threshold: 2 }, { changePercent: -2 }), true);
});

test("fires once, stays active while met, and resolves when the condition clears", () => {
  const fired = evaluateAlerts([base], { symbol: "AAPL", price: 201 }, new Date("2026-11-21T11:00:00.000Z"));
  assert.equal(fired.alerts[0].status, "triggered");
  assert.deepEqual(fired.events.map((event) => event.type), ["triggered"]);
  const stillActive = evaluateAlerts(fired.alerts, { symbol: "AAPL", price: 202 });
  assert.equal(stillActive.alerts[0].status, "triggered");
  assert.equal(stillActive.events.length, 0);
  const resolved = evaluateAlerts(stillActive.alerts, { symbol: "AAPL", price: 199 }, new Date("2026-11-21T12:00:00.000Z"));
  assert.equal(resolved.alerts[0].status, "resolved");
  assert.deepEqual(resolved.events.map((event) => event.type), ["resolved"]);
});

test("acknowledges and manually rearms an alert without losing its configuration", () => {
  const triggered = { ...base, status: "triggered", triggeredAt: "2026-11-21T11:00:00.000Z" };
  const acknowledged = updateAlertStatus([triggered], base.id, "acknowledged", new Date("2026-11-21T11:05:00.000Z"));
  assert.equal(acknowledged.alert.status, "acknowledged");
  assert.equal(acknowledged.alert.acknowledgedAt, "2026-11-21T11:05:00.000Z");
  const rearmed = updateAlertStatus(acknowledged.alerts, base.id, "armed", new Date("2026-11-21T11:06:00.000Z"));
  assert.equal(rearmed.alert.status, "armed");
  assert.equal(rearmed.alert.triggeredAt, null);
  assert.equal(rearmed.alert.acknowledgedAt, null);
});
