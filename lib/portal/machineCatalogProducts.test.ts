import assert from "node:assert/strict";
import test from "node:test";
import { supportContext } from "../admin/context";
import { getMachineCatalogProducts } from "../../services/server/machineCells";

test("machine catalog includes owned products and existing assignments scoped to this client", async (t) => {
  const calls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push(url);
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer operator-token");
    assert.equal(init?.method || "GET", "GET");
    if (url.pathname === "/api/machine-cells") {
      assert.equal(url.searchParams.get("filters[machine][client][id][$eq]"), "95");
      return Response.json({ data: [{ product: { id: 1493 } }, { product: { id: 968 } }] });
    }
    assert.equal(url.pathname, "/api/products");
    assert.equal(url.searchParams.get("filters[$or][0][author][client][id][$eq]"), "95");
    assert.equal(url.searchParams.get("filters[$or][1][product_line][client][id][$eq]"), "95");
    assert.deepEqual(Array.from(url.searchParams).filter(([key]) => key.startsWith("filters[$or][2]")).map(([, value]) => value), ["1493", "968"]);
    return Response.json({ data: [{ id: 1617, name: "New product" }, { id: 1493, name: "Already loaded" }, { id: 968, name: "Shared template" }] });
  });
  const products = await supportContext.run({ id: 1, username: "operator", jwt: "operator-token", sid: "session", expiresAt: Date.now() + 60000, updatedAt: "v1" }, () => getMachineCatalogProducts(159, 95));
  assert.deepEqual(products.map((product) => product.id), [1617, 1493, 968]);
  assert.equal(calls.length, 2);
});

test("machine catalog reads every page of assignments and products", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    const page = Number(url.searchParams.get("pagination[page]"));
    assert.equal(url.searchParams.get("pagination[pageSize]"), "100");
    if (url.pathname === "/api/machine-cells") {
      return Response.json({ data: page === 1 ? Array.from({ length: 100 }, () => ({ product: { id: 9 } })) : [{ product: { id: 10 } }] });
    }
    assert.equal(url.searchParams.get("filters[$or][2][id][$in][1]"), "10");
    return Response.json({ data: page === 1 ? Array.from({ length: 100 }, (_, index) => ({ id: index + 1 })) : [{ id: 101 }] });
  });
  const products = await supportContext.run({ id: 1, username: "operator", jwt: "operator-token", sid: "session", expiresAt: Date.now() + 60000, updatedAt: "v1" }, () => getMachineCatalogProducts(159, 95));
  assert.equal(products.length, 101);
  assert.equal(products[100].id, 101);
});
