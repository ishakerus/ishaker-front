import test from "node:test";
import assert from "node:assert/strict";
import { isRefillOnly, subscriptionWriteTarget } from "./subscriptionAccess";

test("every way to change the assortment is a restricted write", () => {
  for (const [method, path, target] of [
    ["PUT", "/api/portal/machines/118/cells", { kind: "machine", id: "118" }],
    ["DELETE", "/api/portal/machines/118/cells", { kind: "machine", id: "118" }],
    ["PATCH", "/api/portal/product-lines/3", { kind: "line", id: "3" }],
    ["DELETE", "/api/portal/product-lines/3/products/9", { kind: "line", id: "3" }],
    ["POST", "/api/portal/product-lines/3/products", { kind: "line", id: "3" }],
    ["PATCH", "/api/portal/products/9", { kind: "product", id: "9" }],
    ["POST", "/api/portal/product-lines", { kind: "library" }],
    ["POST", "/api/portal/product-lines/editor", { kind: "library" }],
    ["POST", "/api/portal/tastes", { kind: "library" }], ["POST", "/api/portal/tastes/generate", { kind: "library" }],
    ["DELETE", "/api/portal/tastes/4", { kind: "library" }], ["POST", "/api/portal/brands", { kind: "library" }],
  ] as const) assert.deepEqual(subscriptionWriteTarget(method, path), target, `${method} ${path}`);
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

test("a refill is allowed on a restricted machine, a product change is not", () => {
  const cells = [{ id: 1, position: 1, isActive: true, product: { id: 10 } }, { id: 2, position: 2, isActive: false, product: null }];
  const row = (cellId: number | null, position: number, productId: number | null, isActive: boolean) => ({ cellId, position, productId, isActive, amountKg: 1.5 });
  const same = [row(1, 1, 10, true), row(2, 2, null, false)];
  assert.equal(isRefillOnly(same, cells), true);
  assert.equal(isRefillOnly([...same, row(null, 3, null, true)], cells), true);
  assert.equal(isRefillOnly([row(1, 1, 11, true), same[1]], cells), false);
  assert.equal(isRefillOnly([row(1, 1, null, true), same[1]], cells), false);
  assert.equal(isRefillOnly([row(1, 1, 10, false), same[1]], cells), false);
  assert.equal(isRefillOnly([same[0], row(2, 2, 11, false)], cells), false);
  assert.equal(isRefillOnly([...same, row(null, 3, 11, true)], cells), false);
  assert.equal(isRefillOnly([row(9, 1, 10, true), same[1]], cells), false);
  assert.equal(isRefillOnly([same[0]], cells), false);
  assert.equal(isRefillOnly(undefined, cells), false);
});
