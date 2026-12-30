import assert from "node:assert/strict";
import test from "node:test";
import { restrictedLibrary, restrictedMachines, subscriptionBillingWarning } from "./subscriptionPolicy";
import type { AccessStatus, ClientBilling } from "../../types/billing";

const billing = (...statuses: Array<AccessStatus | undefined>) => ({
  subscriptions: statuses.map((status, index) => ({ machine_id: index + 1, access: status && { status } })),
}) as unknown as ClientBilling;

test("only Restricted and Blocked machines refuse product changes", () => {
  const data = billing("active", "payment_due", "restricted", "unlimited", "extended", "blocked", undefined);
  assert.deepEqual(restrictedMachines(data).map((sub) => sub.machine_id), [3, 6]);
});

test("the shared library closes only when no machine may use a new product", () => {
  assert.equal(restrictedLibrary(billing("restricted", "active")), null);
  assert.equal(restrictedLibrary(billing("restricted", "extended")), null);
  assert.equal(restrictedLibrary(billing("restricted", "blocked"))?.machine_id, 1);
  assert.equal(restrictedLibrary(billing()), null);
});

test("the portal warning is red for restricted machines and orange while payment is due", () => {
  assert.equal(subscriptionBillingWarning(billing("payment_due", "blocked")), "red");
  assert.equal(subscriptionBillingWarning(billing("payment_due", "active")), "orange");
  assert.equal(subscriptionBillingWarning(billing("active", "unlimited", "extended", undefined)), null);
});
