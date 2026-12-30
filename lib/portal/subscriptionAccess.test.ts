import test from "node:test";
import assert from "node:assert/strict";
import type { NextApiRequest, NextApiResponse } from "next";
import { supportContext } from "../admin/context";
import { guardSubscriptionWrite, keepsProducts, subscriptionWriteTarget } from "./subscriptionAccess";

test("adding, deleting and replacing products are restricted writes", () => {
  for (const [method, path, target] of [
    ["PUT", "/api/portal/machines/118/cells", { kind: "machine", id: "118" }], ["POST", "/api/portal/machines/118/cells", { kind: "machine", id: "118" }],
    ["DELETE", "/api/portal/machines/118/cells", { kind: "machine", id: "118" }],
    ["DELETE", "/api/portal/product-lines/3", { kind: "line", id: "3" }], ["DELETE", "/api/portal/product-lines/3/products/9", { kind: "line", id: "3" }],
    ["POST", "/api/portal/product-lines/3/products", { kind: "line", id: "3" }], ["DELETE", "/api/portal/products/9", { kind: "product", id: "9" }],
    ["POST", "/api/portal/product-lines", { kind: "library" }],
    ["POST", "/api/portal/tastes", { kind: "library" }], ["POST", "/api/portal/tastes/generate", { kind: "library" }],
    ["DELETE", "/api/portal/tastes/4", { kind: "library" }], ["POST", "/api/portal/brands", { kind: "library" }],
  ] as const) assert.deepEqual(subscriptionWriteTarget(method, path), target, `${method} ${path}`);
});

test("editing an existing product and switching it on or off stay available", () => {
  for (const [method, path] of [
    ["PATCH", "/api/portal/product-lines/3"], ["PATCH", "/api/portal/product-lines/3/products/9"], ["PUT", "/api/portal/product-lines/3/products/9"],
    ["PUT", "/api/portal/product-lines/3/products"], ["PATCH", "/api/portal/products/9"],
  ] as const) assert.equal(subscriptionWriteTarget(method, path), null, `${method} ${path}`);
});

test("an encoded machine id cannot slip past the check", () => {
  assert.deepEqual(subscriptionWriteTarget("PUT", "/api/portal/machines/%31%31%38/cells"), { kind: "machine", id: "118" });
  assert.deepEqual(subscriptionWriteTarget("PUT", "/api/portal/machines/118/%63ells"), { kind: "machine", id: "118" });
  assert.equal(subscriptionWriteTarget("PUT", "/api/portal/machines/%/cells"), null);
});

test("reading and everything outside the assortment stays available", () => {
  for (const [method, path] of [
    ["GET", "/api/portal/machines/118/cells"], ["GET", "/api/portal/product-lines/3"], ["POST", "/api/portal/billing"],
    ["POST", "/api/portal/machines/118/door-key"], ["PUT", "/api/portal/machines/118/inventory"],
    ["PUT", "/api/portal/machines/118/free-mode"], ["PUT", "/api/portal/machines/118"], ["PUT", "/api/portal/machines/118/kiosk-texts"],
    ["POST", "/api/portal/promos"], ["PUT", "/api/portal/promos/5"], ["PUT", "/api/portal/nayax-settings"], ["PUT", "/api/portal/register-machine"],
  ] as const) assert.equal(subscriptionWriteTarget(method, path), null, `${method} ${path}`);
});

test("a restricted machine keeps refills and on/off, but not a different product", () => {
  const cells = [{ id: 1, position: 1, isActive: true, product: { id: 10 } }, { id: 2, position: 2, isActive: false, product: null }];
  const row = (cellId: number | null, position: number, productId: number | null, isActive: boolean) => ({ cellId, position, productId, isActive, amountKg: 1.5 });
  const same = [row(1, 1, 10, true), row(2, 2, null, false)];
  assert.equal(keepsProducts(same, cells), true);
  assert.equal(keepsProducts([...same, row(null, 3, null, true)], cells), true);
  assert.equal(keepsProducts([row(1, 1, 11, true), same[1]], cells), false);
  assert.equal(keepsProducts([row(1, 1, null, true), same[1]], cells), false);
  assert.equal(keepsProducts([row(1, 1, 10, false), same[1]], cells), true);
  assert.equal(keepsProducts([same[0], row(2, 2, 11, false)], cells), false);
  assert.equal(keepsProducts([...same, row(null, 3, 11, true)], cells), false);
  assert.equal(keepsProducts([row(9, 1, 10, true), same[1]], cells), false);
  assert.equal(keepsProducts([same[0]], cells), false);
  assert.equal(keepsProducts(undefined, cells), false);
});

test("an admin inside the client portal is refused like the client", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    const data = url.includes("/api/client-billing/99") ? { subscriptions: [{ machine_id: 173, machine_nickname: "f1", access: { status: "blocked" } }] }
      : url.includes("/api/machine-cells") ? [{ id: 1, position: 1, isActive: true, product: { id: 10 } }] : null;
    assert.ok(data, `unexpected request ${url}`);
    return new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
  });
  const write = async (productId: number, isActive: boolean) => {
    const res = { statusCode: 200, body: null as any, status(code: number) { this.statusCode = code; return this; }, json(body: unknown) { this.body = body; return this; } };
    const req = { method: "PUT", url: "/api/portal/machines/173/cells", headers: {}, body: { assignments: [{ cellId: 1, position: 1, productId, isActive, amountKg: 1 }] } };
    const portalSession = { access: "client", client: { id: 99 }, user: { id: 81 }, machines: [], support: { username: "admin" } };
    const refused = await supportContext.run({ id: 46, username: "admin", jwt: "test", sid: "s", portalSession } as any, () => guardSubscriptionWrite(req as unknown as NextApiRequest, res as unknown as NextApiResponse));
    return { refused, status: res.statusCode, error: res.body?.error };
  };
  assert.deepEqual(await write(11, true), { refused: true, status: 402, error: "subscription_required" });
  assert.deepEqual(await write(10, false), { refused: false, status: 200, error: undefined });
});
