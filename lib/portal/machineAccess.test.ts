import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_ORDER, ACCESS_STATUSES, accessLabel, needsAttention, restrictionMessage } from "./machineAccess";
import type { MachineAccess } from "../../types/billing";

const now = Date.parse("2026-12-29T12:00:00Z");
const at = (days: number) => new Date(now + days * 86_400_000).toISOString();
const access = (data: Partial<MachineAccess>) => ({ mode: "auto", status: "active", auto_status: "active", reason: null, since: null, restrict_at: null, until: null, owed_cents: 0, payment_url: null, ...data }) as MachineAccess;

test("all six statuses have their own label and an explanation", () => {
  assert.equal(ACCESS_ORDER.length, 6);
  assert.equal(new Set(ACCESS_ORDER.map((status) => ACCESS_STATUSES[status].label)).size, 6);
  for (const status of ACCESS_ORDER) assert.ok(ACCESS_STATUSES[status].tooltip.length > 40);
});

test("countdowns show the days left and never reach zero", () => {
  assert.equal(accessLabel(access({ status: "payment_due", restrict_at: at(3.2) }), now), "Payment due, 4 days left");
  assert.equal(accessLabel(access({ status: "payment_due", restrict_at: at(0.01) }), now), "Payment due, 1 day left");
  assert.equal(accessLabel(access({ status: "extended", until: at(12) }), now), "Extended, 12 days left");
  assert.equal(accessLabel(access({ status: "restricted", restrict_at: at(-3) }), now), "Restricted");
});

test("only automatic problems raise an admin alert", () => {
  assert.deepEqual(ACCESS_ORDER.filter((status) => needsAttention(access({ status }))), ["payment_due", "restricted"]);
});

test("a refused change says why and what to do", () => {
  assert.equal(restrictionMessage("falcon", access({ status: "restricted", reason: "invoice", owed_cents: 16000, restrict_at: at(-24) }), now), "falcon is restricted: $160 is 24 days overdue. Pay the full amount in Billing to add or replace products again.");
  assert.match(restrictionMessage("falcon", access({ status: "restricted", reason: "expired", since: at(-30), restrict_at: at(-23) }), now), /expired on Nov 29/);
  assert.match(restrictionMessage("falcon", access({ mode: "manual", status: "blocked", owed_cents: 16000 }), now), /Contact support/);
});
