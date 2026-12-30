import useSWR from "swr";
import type { OverviewMachine, SubscriptionOverview } from "../../lib/admin/subscriptionOverview";

const load = async (url: string): Promise<SubscriptionOverview> => {
  const response = await fetch(url, { cache: "no-store" });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(payload?.clients)) throw new Error(payload?.message || "Subscriptions could not be loaded.");
  return payload;
};

export function useSubscriptionOverview() {
  const { data, error, mutate } = useSWR("/api/admin/subscriptions/overview", load, { refreshInterval: 60_000 });
  const replaceMachine = (machine: OverviewMachine) => void mutate((current) => current && {
    ...current, clients: current.clients.map((client) => ({ ...client, machines: client.machines.map((item) => item.id === machine.id ? machine : item) })),
  }, { revalidate: true });
  return { overview: data, error: data ? null : (error as Error | undefined), replaceMachine, retry: () => void mutate() };
}
