import type { AccessStatus, MachineAccess } from "../../types/billing";

const DAY = 86_400_000;

// `color` is a Chakra scheme for badges, `tone` the text colour of a machine name on the dark theme.
export const ACCESS_STATUSES: Record<AccessStatus, { label: string; color: string; tone: string; tooltip: string }> = {
  active: { label: "Active", color: "green", tone: "green.300", tooltip: "Nothing is overdue. Products can be added and changed. Switches to Payment due when an invoice is issued or the subscription expires." },
  payment_due: { label: "Payment due", color: "orange", tone: "orange.300", tooltip: "An invoice is unpaid or the subscription has expired. Everything still works. Adding products turns off 7 days after that date unless it is paid." },
  restricted: { label: "Restricted", color: "red", tone: "red.300", tooltip: "Unpaid or expired for more than 7 days. New products can not be added. Existing ones can be edited and switched on or off, and the machine keeps selling. Lifts by itself after payment." },
  unlimited: { label: "Unlimited", color: "teal", tone: "teal.200", tooltip: "Set by iShaker with no end date. Unpaid invoices and expiry do not restrict this machine." },
  extended: { label: "Extended", color: "yellow", tone: "yellow.200", tooltip: "Set by iShaker for a number of days. Then the machine returns to Auto, and is restricted at once if payment has been missing for more than 7 days." },
  blocked: { label: "Blocked", color: "red", tone: "red.300", tooltip: "Set by iShaker with no end date. New products can not be added even after payment. Existing ones can be edited and switched on or off. Only iShaker can lift it." },
};
export const ACCESS_ORDER = Object.keys(ACCESS_STATUSES) as AccessStatus[];

export const needsAttention = (access?: MachineAccess | null) => access?.status === "payment_due" || access?.status === "restricted";
export const isRestricted = (access?: MachineAccess | null) => access?.status === "restricted" || access?.status === "blocked";

const days = (ms: number) => { const count = Math.max(1, Math.ceil(ms / DAY)); return `${count} ${count === 1 ? "day" : "days"}`; };
export const accessDate = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

export function accessLabel(access: MachineAccess, now = Date.now()) {
  const { label } = ACCESS_STATUSES[access.status];
  const end = access.status === "payment_due" ? access.restrict_at : access.status === "extended" ? access.until : null;
  return end ? `${label}, ${days(Date.parse(end) - now)} left` : label;
}

// Why a product change was refused, in words the client can act on.
export function restrictionMessage(name: string, access: MachineAccess, now = Date.now()) {
  if (access.status === "blocked") return `iShaker has turned off adding products for ${name}. Contact support to restore it.`;
  if (access.reason === "expired") return `${name} is restricted: the subscription expired on ${accessDate(access.since!)}. Contact iShaker to renew it.`;
  return `${name} is restricted: ${usd(access.owed_cents)} is ${days(now - Date.parse(access.restrict_at!))} overdue. Pay the full amount in Billing to add or replace products again.`;
}

// A machine that still has full access but is about to lose it, and how to keep it.
export function upcomingRestriction(name: string, access?: MachineAccess | null, now = Date.now()) {
  if (!access) return null;
  const extended = access.status === "extended" && access.auto_status !== "active";
  const end = access.status === "payment_due" ? access.restrict_at : extended ? access.until : null;
  if (!end) return null;
  const remedy = access.owed_cents ? `Pay ${usd(access.owed_cents)} in Billing to keep it on.` : "Contact iShaker to renew the subscription.";
  // After an extension a recent invoice may still have a few days of its own.
  if (extended && access.auto_status === "payment_due") return `${name}: adding products may turn off after ${accessDate(end)}. ${remedy}`;
  return `${name}: adding products turns off in ${days(Date.parse(end) - now)}, on ${accessDate(end)}. ${remedy}`;
}
