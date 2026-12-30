export type AdminSubscriptionClient = {
  id: string | number;
  company: string;
  status?: string | null;
  state?: string | null; city?: string | null; country?: string | null;
  portal_email?: string | null;
  subscription_billing_enabled?: boolean;
  users_permissions_users?: Array<{ id: string | number; username?: string; email?: string }>;
  machines?: Array<{
    id: string | number;
    nickname?: string | null;
    title?: string | null;
    serial_number?: string | null;
    machine_type?: { name?: string; subscription_monthly_price_cents?: number | null } | null;
    subscription?: {
      stripe_resume_at?: string | null; stripe_resume_price_cents?: number | null;
      starts_at?: string | null;
      ends_at?: string | null; billing_provider?: string; stripe_payment_status?: string;
      monthly_price_cents?: number; stripe_status?: string | null;
      stripe_cancel_at_period_end?: boolean; stripe_current_period_end?: string | null;
    } | null;
  }>;
};

export function localDateValue(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function localDateTimeValue(date: Date) {
  return `${localDateValue(date.toISOString())}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function tomorrowMidnight(now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  date.setHours(0, 0, 0, 0);
  return localDateTimeValue(date);
}

export function paidDaysRemaining(until: string | null | undefined, now = Date.now()) {
  if (!until || !Number.isFinite(Date.parse(until))) return null;
  const days = (Date.parse(until) - now) / 86400000;
  const color = days >= 5 ? "green" : days >= 2 ? "yellow" : days >= -2 ? "orange" : "red";
  // Display complete days; color always uses the exact duration.
  const count = Math.floor(Math.abs(days));
  const label = days === 0 ? "Expired today" : count === 0 ? days > 0 ? "Less than 1 day left" : "Less than 1 day overdue"
    : `${count} ${count === 1 ? "day" : "days"} ${days > 0 ? "left" : "overdue"}`;
  return { color, label };
}

export function subscriptionClientHref(id: string | number) {
  return `/admin/subscriptions/${encodeURIComponent(String(id))}`;
}

export type AdminSubscriptionMachine = NonNullable<AdminSubscriptionClient["machines"]>[number];

export type SubscriptionStartShortcut = "now" | "tomorrow" | "in_three_days" | "next_week" | "next_month";

export function subscriptionStartShortcut(shortcut: SubscriptionStartShortcut, now = new Date()) {
  if (shortcut === "now") return "";
  if (shortcut === "tomorrow") return tomorrowMidnight(now);
  const date = new Date(now);
  if (shortcut === "in_three_days") date.setDate(date.getDate() + 3);
  if (shortcut === "next_week") date.setDate(date.getDate() + ((8 - date.getDay()) % 7 || 7));
  if (shortcut === "next_month") { date.setDate(1); date.setMonth(date.getMonth() + 1); }
  date.setHours(0, 0, 0, 0);
  return localDateTimeValue(date);
}
