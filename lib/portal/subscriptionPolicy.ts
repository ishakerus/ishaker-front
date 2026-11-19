import type { ClientBilling } from "../../types/billing";

export function applyBillingRestrictionSettings(
  billing: ClientBilling,
): ClientBilling {
  return {
    ...billing,
    subscriptions: billing.subscriptions.map((sub) => {
      const enabled =
        billing.restrictions_enabled === false
          ? false
          : sub.restrictions_enabled;
      return {
        ...sub,
        restrictions_enabled: enabled,
        notification_color: enabled === false ? null : sub.notification_color,
      };
    }),
  };
}

export function blockedSubscriptionMachines(billing: ClientBilling) {
  if (billing.restrictions_enabled === false) return [];
  return billing.subscriptions
    .filter(
      (sub) =>
        sub.restrictions_enabled !== false &&
        !["active", "orange", "red"].includes(sub.status),
    )
    .map((sub) => String(sub.machine_id));
}

export function canManageProductLibrary(billing: ClientBilling) {
  const blocked = new Set(blockedSubscriptionMachines(billing));
  return billing.restrictions_enabled === false || billing.subscriptions.some((sub) => !blocked.has(String(sub.machine_id)));
}

export function subscriptionBillingWarning(
  billing: Pick<ClientBilling, "subscriptions" | "restrictions_enabled">,
): "orange" | "red" | null {
  if (billing.restrictions_enabled === false) return null;
  const colors = billing.subscriptions
    .filter((sub) => sub.restrictions_enabled !== false)
    .map((sub) => sub.notification_color);
  return colors.includes("red")
    ? "red"
    : colors.includes("orange")
      ? "orange"
      : null;
}
