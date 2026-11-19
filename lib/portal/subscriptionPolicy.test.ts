import assert from "node:assert/strict";
import test from "node:test";
import {
  applyBillingRestrictionSettings,
  canManageProductLibrary,
  blockedSubscriptionMachines,
  subscriptionBillingWarning,
} from "./subscriptionPolicy";
import type { ClientBilling } from "../../types/billing";

const billing = (data: Partial<ClientBilling> = {}) =>
  ({
    restrictions_enabled: true,
    subscriptions: [
      {
        machine_id: 1,
        status: "expired",
        notification_color: "red",
        restrictions_enabled: false,
        payment_status: "past_due",
        paid_until: "2026-01-01T00:00:00Z",
      },
      { machine_id: 2, status: "active", notification_color: null },
      {
        machine_id: 3,
        status: "unpaid",
        notification_color: "red",
        restrictions_enabled: true,
      },
    ],
    ...data,
  }) as ClientBilling;

test("exempt machines cannot block writes or trigger a subscription warning", () => {
  const data = billing();
  assert.deepEqual(blockedSubscriptionMachines(data), ["3"]);
  assert.equal(subscriptionBillingWarning(data), "red");
  data.subscriptions[2].restrictions_enabled = false;
  assert.deepEqual(blockedSubscriptionMachines(data), []);
  assert.equal(subscriptionBillingWarning(data), null);
});

test("an account exemption overrides machine settings, including legacy responses", () => {
  const data = billing({ restrictions_enabled: false });
  assert.deepEqual(blockedSubscriptionMachines(data), []);
  assert.equal(subscriptionBillingWarning(data), null);
  const normalized = applyBillingRestrictionSettings(data);
  assert.ok(
    normalized.subscriptions.every(
      (sub) =>
        sub.restrictions_enabled === false && sub.notification_color === null,
    ),
  );
  assert.equal(normalized.subscriptions[0].payment_status, "past_due");
  assert.equal(normalized.subscriptions[0].paid_until, "2026-01-01T00:00:00Z");
  assert.equal(data.subscriptions[0].notification_color, "red");
});

test("restoring machine restrictions restores blocking and warning colours", () => {
  const data = billing();
  data.subscriptions[0].restrictions_enabled = true;
  assert.deepEqual(blockedSubscriptionMachines(data), ["1", "3"]);
  data.subscriptions[0].notification_color = "orange";
  data.subscriptions[2].restrictions_enabled = false;
  assert.equal(subscriptionBillingWarning(data), "orange");
});

test("an exempt machine can use the product library while other machines remain unpaid", () => {
  const data = billing();
  data.subscriptions = data.subscriptions.filter(sub => sub.machine_id !== 2);
  assert.equal(canManageProductLibrary(data), true);
  data.subscriptions[0].restrictions_enabled = true;
  assert.equal(canManageProductLibrary(data), false);
});
