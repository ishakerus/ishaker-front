import type { AccessStatus, MachineAccess } from "../../types/billing";
import { needsAttention } from "../portal/machineAccess";

export type OverviewMachine = {
  id: number; name: string; serial_number: string | null; type: string | null;
  has_plan: boolean; paid_until: string | null; note: string | null; access: MachineAccess;
};
export type OverviewClient = { id: number; company: string; paid_cents: number; owed_cents: number; machines: OverviewMachine[] };
export type SubscriptionOverview = { as_of: string; clients: OverviewClient[]; payments: Array<{ at: string; cents: number }> };
export type OverviewFilter = "all" | "attention" | AccessStatus;

const URGENCY: Record<AccessStatus, number> = { restricted: 0, payment_due: 1, blocked: 2, extended: 3, active: 4, unlimited: 4 };
const matches = (machine: OverviewMachine, filter: OverviewFilter) =>
  filter === "all" || (filter === "attention" ? needsAttention(machine.access) : machine.access.status === filter);

export const countMachines = (clients: OverviewClient[], filter: OverviewFilter) =>
  clients.reduce((sum, client) => sum + client.machines.filter((machine) => matches(machine, filter)).length, 0);

export function visibleClients(clients: OverviewClient[], filter: OverviewFilter, query: string) {
  const search = query.trim().toLowerCase();
  const urgency = (client: OverviewClient) => Math.min(5, ...client.machines.map((machine) => URGENCY[machine.access.status]));
  return clients
    .filter((client) => filter === "all" || client.machines.some((machine) => matches(machine, filter)))
    .filter((client) => !search || [client.company, ...client.machines.flatMap((machine) => [machine.name, machine.serial_number])].some((value) => value?.toLowerCase().includes(search)))
    .sort((a, b) => urgency(a) - urgency(b) || b.owed_cents - a.owed_cents || a.company.localeCompare(b.company));
}

/** Payments per calendar month, oldest first, with empty months kept as zero. */
export function monthlyRevenue(payments: SubscriptionOverview["payments"], now = new Date(), months = 12) {
  const totals = new Map<string, number>();
  const key = (date: Date) => `${date.getFullYear()}-${date.getMonth()}`;
  for (const payment of payments) { const date = new Date(payment.at); totals.set(key(date), (totals.get(key(date)) || 0) + payment.cents); }
  const rows = Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1);
    return { label: date.toLocaleDateString("en-US", { month: "short", year: "numeric" }), dollars: (totals.get(key(date)) || 0) / 100 };
  });
  const first = rows.findIndex((row) => row.dollars > 0);
  return first < 0 ? [] : rows.slice(first);
}
