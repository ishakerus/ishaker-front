import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionStartShortcut, paidDaysRemaining, tomorrowMidnight, localDateValue } from "./subscriptions";
import { canSupportUseRoute } from "./permissions";

test("admin can update a subscription plan without permission to create or delete clients", () => {
  assert.equal(canSupportUseRoute("/api/admin/subscriptions/30", "DELETE", "admin"), false);
  assert.equal(canSupportUseRoute("/api/admin/subscriptions", "POST", "admin"), false);
  assert.equal(canSupportUseRoute("/api/admin/subscriptions/30/plan", "POST", "admin"), true);
});

test("paid-days colors include exact boundaries and overdue time", () => {
  const now = Date.parse("2026-10-26T12:00:00Z");
  for (const [days, color] of [[6, "green"], [5, "green"], [4.999, "yellow"], [2, "yellow"], [1.999, "orange"], [0, "orange"], [-1, "orange"], [-2, "orange"], [-2.001, "red"]] as const) {
    assert.equal(paidDaysRemaining(new Date(now + days * 86400000).toISOString(), now)?.color, color);
  }
  assert.equal(paidDaysRemaining(new Date(now + 5 * 86400000).toISOString(), now)?.label, "5 days left");
  assert.equal(paidDaysRemaining(new Date(now - 3 * 86400000).toISOString(), now)?.label, "3 days overdue");
  assert.equal(paidDaysRemaining(new Date(now - 3 * 86400000 - 1000).toISOString(), now)?.label, "3 days overdue");
  assert.equal(paidDaysRemaining(new Date(now + 3600000).toISOString(), now)?.label, "Less than 1 day left");
  assert.equal(paidDaysRemaining(null, now), null);
});

test("tomorrow 12am uses the next local calendar day, including DST changes", () => {
  for (const value of ["2026-10-31T23:15:00", "2026-12-31T09:00:00"]) {
    const now = new Date(value);
    const tomorrow = new Date(tomorrowMidnight(now));
    assert.equal(tomorrow.getHours(), 0);
    assert.equal(tomorrow.getMinutes(), 0);
    const expected = new Date(now); expected.setDate(expected.getDate() + 1);
    assert.equal(localDateValue(tomorrow.toISOString()), localDateValue(expected.toISOString()));
  }
});

test("start-date shortcuts use local calendar boundaries for weeks and months", () => {
  const monday = new Date("2026-10-26T15:30:00");
  assert.equal(subscriptionStartShortcut("now", monday), "");
  assert.equal(subscriptionStartShortcut("tomorrow", monday), "2026-10-27T00:00");
  assert.equal(subscriptionStartShortcut("in_three_days", monday), "2026-10-29T00:00");
  assert.equal(subscriptionStartShortcut("next_week", monday), "2026-11-02T00:00");
  assert.equal(subscriptionStartShortcut("next_week", new Date("2026-11-01T15:30:00")), "2026-11-02T00:00");
  assert.equal(subscriptionStartShortcut("next_month", new Date("2026-01-31T15:30:00")), "2026-02-01T00:00");
  assert.equal(subscriptionStartShortcut("next_month", new Date("2026-12-31T15:30:00")), "2027-01-01T00:00");
});

test("support can issue and cancel account invoices through the scoped billing action", () => {
  assert.equal(canSupportUseRoute("/api/admin/subscriptions/47/invoices", "POST", "admin"), true);
  assert.equal(canSupportUseRoute("/api/admin/subscriptions/47/invoices", "DELETE", "admin"), false);
});
