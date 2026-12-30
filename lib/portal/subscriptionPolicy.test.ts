import assert from "node:assert/strict";
import test from "node:test";
import { restrictedLibrary, restrictedMachines, upcomingRestrictions } from "./subscriptionPolicy";
import type { AccessStatus, ClientBilling } from "../../types/billing";

const billing = (...statuses: Array<AccessStatus | undefined>) => ({
  subscriptions: statuses.map((status, index) => ({ machine_id: index + 1, access: status && { status } })),
}) as unknown as ClientBilling;

test("only Restricted and Blocked machines refuse new products", () => {
  const data = billing("active", "payment_due", "restricted", "unlimited", "extended", "blocked", undefined);
  assert.deepEqual(restrictedMachines(data).map((sub) => sub.machine_id), [3, 6]);
});

test("the shared library closes only when no machine may use a new product", () => {
  assert.equal(restrictedLibrary(billing("restricted", "active")), null);
  assert.equal(restrictedLibrary(billing("restricted", "extended")), null);
  assert.equal(restrictedLibrary(billing("restricted", "blocked"))?.machine_id, 1);
  assert.equal(restrictedLibrary(billing()), null);
});

test("the portal warns about every machine that is about to be restricted", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const sub = (machine_nickname: string, access: object) => ({ machine_id: 1, machine_nickname, access: { owed_cents: 0, ...access } });
  const data = { subscriptions: [
    sub("koala", { status: "extended", auto_status: "restricted", until: "2027-01-06T12:00:00Z", owed_cents: 10000 }),
    sub("panda", { status: "extended", auto_status: "restricted", until: "2027-01-06T12:00:00Z" }),
    sub("owl", { status: "payment_due", auto_status: "payment_due", restrict_at: "2027-01-01T12:00:00Z", owed_cents: 8000 }),
    sub("dog", { status: "extended", auto_status: "payment_due", until: "2027-01-01T12:00:00Z", owed_cents: 8000 }),
    sub("cat", { status: "extended", auto_status: "active", until: "2027-01-06T12:00:00Z" }),
    sub("swan", { status: "unlimited", auto_status: "restricted", owed_cents: 8000 }), sub("F1", { status: "blocked", auto_status: "restricted" }), { machine_id: 9 },
  ] } as unknown as ClientBilling;
  assert.deepEqual(upcomingRestrictions(data, now), [
    "koala: adding products turns off in 7 days, on Jan 6. Pay $100 in Billing to keep it on.",
    "panda: adding products turns off in 7 days, on Jan 6. Contact iShaker to renew the subscription.",
    "owl: adding products turns off in 2 days, on Jan 1. Pay $80 in Billing to keep it on.",
    "dog: adding products may turn off after Jan 1. Pay $80 in Billing to keep it on.",
  ]);
});
