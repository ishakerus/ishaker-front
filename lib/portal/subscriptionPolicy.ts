import type { BillingSubscription, ClientBilling } from "../../types/billing";
import { isRestricted, upcomingRestriction } from "./machineAccess";

export const billingMachineName = (sub: Pick<BillingSubscription, "machine_id" | "machine_nickname" | "machine_title" | "machine_serial_number">) =>
  sub.machine_nickname || sub.machine_title || sub.machine_serial_number || `Machine #${sub.machine_id}`;

export const restrictedMachines = (billing: Pick<ClientBilling, "subscriptions">) =>
  billing.subscriptions.filter((sub) => isRestricted(sub.access));

// The product library is shared by all machines of a client, so adding to it
// stops only when no machine is left that may use the new product.
export function restrictedLibrary(billing: Pick<ClientBilling, "subscriptions">) {
  const restricted = restrictedMachines(billing);
  return restricted.length && restricted.length === billing.subscriptions.length ? restricted[0] : null;
}

export const upcomingRestrictions = (billing: Pick<ClientBilling, "subscriptions">, now = Date.now()) =>
  billing.subscriptions.map((sub) => upcomingRestriction(billingMachineName(sub), sub.access, now)).filter((text): text is string => Boolean(text));
