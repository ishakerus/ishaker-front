import assert from "node:assert/strict";
import test from "node:test";
import { countMachines, monthlyRevenue, visibleClients, type OverviewClient } from "./subscriptionOverview";
import type { AccessStatus } from "../../types/billing";
import { handler } from "../../pages/api/admin/subscriptions/machines/[machineId]/access";
import { supportContext } from "./context";
import { canSupportUseRoute, canSupportWriteStrapi } from "./permissions";

const client = (id: number, company: string, owed_cents: number, ...statuses: AccessStatus[]) => ({
  id, company, owed_cents, paid_cents: 0, machines: statuses.map((status, index) => ({ id: id * 10 + index, name: `${company}-${index}`, serial_number: `S${id}${index}`, access: { status } })),
}) as unknown as OverviewClient;
const clients = [client(1, "paid", 0, "active"), client(2, "late", 100, "payment_due", "active"), client(3, "debt", 500, "restricted"), client(4, "bigger", 900, "restricted", "blocked"), client(5, "empty", 0)];

test("the list puts problems first and filters by machine status", () => {
  assert.deepEqual(visibleClients(clients, "all", "").map((row) => row.company), ["bigger", "debt", "late", "paid", "empty"]);
  assert.deepEqual(visibleClients(clients, "attention", "").map((row) => row.company), ["bigger", "debt", "late"]);
  assert.deepEqual(visibleClients(clients, "blocked", "").map((row) => row.company), ["bigger"]);
  assert.deepEqual(["all", "attention", "active", "restricted"].map((filter) => countMachines(clients, filter as "all")), [6, 3, 2, 2]);
  assert.deepEqual(visibleClients(clients, "all", " LATE-1 ").map((row) => row.company), ["late"]);
  assert.deepEqual(visibleClients(clients, "all", "s30").map((row) => row.company), ["debt"]);
});

test("revenue is grouped by month, starts at the first payment and keeps empty months", () => {
  const now = new Date(2026, 11, 29);
  const payments = [{ at: new Date(2026, 9, 30).toISOString(), cents: 8000 }, { at: new Date(2026, 11, 1).toISOString(), cents: 10000 }, { at: new Date(2026, 11, 28).toISOString(), cents: 2500 }];
  assert.deepEqual(monthlyRevenue(payments, now), [{ label: "Oct 2026", dollars: 80 }, { label: "Nov 2026", dollars: 0 }, { label: "Dec 2026", dollars: 125 }]);
  assert.deepEqual(monthlyRevenue([], now), []);
});

async function change(t: import("node:test").TestContext, { authorized = true, machineId = "125", method = "PUT", status = 200 } = {}) {
  const calls: Array<{ path: string; body: unknown }> = [];
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    calls.push({ path: new URL(input).pathname, body: JSON.parse(String(init?.body)) });
    return Response.json(status === 200 ? { data: { id: 125, access: { status: "blocked" } } } : { error: { status, message: "Choose Auto" } }, { status });
  });
  const res = { statusCode: 200, body: undefined as any, setHeader() {}, status(code: number) { this.statusCode = code; return this; }, json(body: unknown) { this.body = body; return this; } };
  const run = () => handler({ method, query: { machineId }, body: { mode: "blocked", note: "x", client: 7 } } as any, res as any);
  if (authorized) await supportContext.run({ id: 1, username: "operator", jwt: "operator-token", sid: "sid", expiresAt: Date.now() + 60_000, updatedAt: "version" }, run);
  else await run();
  return { ...res, calls };
}

test("only a signed-in admin can change access, and only the known fields are sent", async (t) => {
  await t.test("anonymous", async (sub) => { const result = await change(sub, { authorized: false }); assert.equal(result.statusCode, 401); assert.equal(result.calls.length, 0); });
  await t.test("saved", async (sub) => {
    const result = await change(sub);
    assert.equal(result.statusCode, 200);
    assert.deepEqual(result.calls, [{ path: "/api/subscription-admin/machines/125/access", body: { mode: "blocked", note: "x" } }]);
    assert.equal(result.body.machine.access.status, "blocked");
  });
  await t.test("bad id", async (sub) => { const result = await change(sub, { machineId: "1/../2" }); assert.equal(result.statusCode, 400); assert.equal(result.calls.length, 0); });
  await t.test("refused", async (sub) => { const result = await change(sub, { status: 400 }); assert.equal(result.statusCode, 400); assert.equal(result.body.message, "Choose Auto"); });
});

test("the access route accepts PUT alone", () => {
  for (const [method, allowed] of [["PUT", true], ["POST", false], ["DELETE", false]] as const) {
    assert.equal(canSupportUseRoute("/api/admin/subscriptions/machines/125/access", method, "admin"), allowed);
    assert.equal(canSupportWriteStrapi("/api/subscription-admin/machines/125/access", method), allowed);
  }
  assert.equal(canSupportUseRoute("/api/admin/subscriptions/30", "PUT", "admin"), false);
});
