import assert from "node:assert/strict";
import test from "node:test";
import type { NextApiRequest, NextApiResponse } from "next";
import cellsHandler from "../../pages/api/portal/machines/[id]/cells";
import { getMachineCatalogProducts } from "../../services/server/machineCells";
import type { PortalCatalogProduct, PortalMachineCell } from "../../types/portal";
import { supportContext } from "../admin/context";

test("repeated owner changes preserve container products and allow the new owner to save them", async (t) => {
  let owner: number | null = 30;
  const product = (id: number, authorClient: number | null) => ({
    id, authorClient, name: `Product ${id}`, product_type: "powder" as const,
    brand: { id: 1, name: "Brand" }, product_line: { id: 2, name: "Line" },
    taste: { id: 3, name: "Taste", main: { id: 4, name: "taste.png", url: "/uploads/taste.png" } },
    dosage: { product: 30, water: 270, full_drink_volume: 300, full_drink_price: 5 },
  });
  const products = [product(1493, 30), product(968, null), product(1617, 95), product(1700, 106), product(1800, 77)];
  const cells: PortalMachineCell[] = [
    { id: 383, position: 1, isActive: true, cell_category: "powder", amount_kg: 2, product: products[0] },
    { id: 387, position: 2, isActive: false, cell_category: "powder", amount_kg: 3, product: products[1] },
  ];
  const originalAssignments = cells.map((cell) => ({ ...cell }));
  const writes: number[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer operator-token");
    if (url.pathname.startsWith("/api/client-billing/")) return Response.json({ subscriptions: [] });
    if (url.pathname === "/api/machines/159") {
      return Response.json({ data: { id: 159, client: owner === null ? null : { id: owner } } });
    }
    if (url.pathname === "/api/machine-cells" && (!init?.method || init.method === "GET")) {
      const client = url.searchParams.get("filters[machine][client][id][$eq]");
      return Response.json({ data: client && client !== String(owner) ? [] : cells });
    }
    if (url.pathname === "/api/products") {
      const client = Number(url.searchParams.get("filters[$or][0][author][client][id][$eq]"));
      assert.equal(url.searchParams.get("filters[$or][1][product_line][client][id][$eq]"), String(client));
      const assigned = new Set(Array.from(url.searchParams).filter(([key]) => key.startsWith("filters[$or][2][id][$in]")).map(([, id]) => Number(id)));
      return Response.json({ data: products.filter((item) => item.authorClient === client || assigned.has(item.id)) });
    }
    const match = url.pathname.match(/^\/api\/machine-cells\/(\d+)$/);
    assert.ok(match, `Unexpected request: ${url.pathname}`);
    assert.equal(init?.method, "PUT");
    const cell = cells.find((item) => item.id === Number(match[1]));
    assert.ok(cell);
    const { data } = JSON.parse(String(init.body));
    assert.equal(data.product, cell.product?.id);
    assert.equal(data.position, cell.position);
    writes.push(cell.id);
    return Response.json({ data: cell });
  });
  const runAs = <T,>(clientId: number, work: () => Promise<T>) => supportContext.run({
    id: 1, username: "operator", jwt: "operator-token", sid: "session", expiresAt: Date.now() + 60000, updatedAt: "v1",
    portalSession: {
      user: { id: clientId, email: "client@example.test" }, access: "client",
      client: { id: clientId, company: `Client ${clientId}` },
      machines: owner === clientId ? [{ id: 159, serial_number: "26030130", machine_type: { id: 1, name: "Touch", container_count: 8, syrup_container_count: 0 } }] : [],
    },
  }, work);
  const save = (clientId: number) => runAs(clientId, async () => {
    const req = { method: "PUT", url: "/api/portal/machines/159/cells", headers: {}, query: { id: "159" }, body: { assignments: cells.map((cell) => ({
      cellId: cell.id, position: cell.position, productId: cell.product?.id, isActive: cell.isActive, amountKg: cell.amount_kg,
    })) } } as unknown as NextApiRequest;
    let status = 200;
    let payload: unknown;
    const res = { status(code: number) { status = code; return this; }, json(value: unknown) { payload = value; return this; } } as unknown as NextApiResponse;
    await cellsHandler(req, res);
    return { status, payload };
  });

  for (const clientId of [30, 95, 106, 95]) {
    owner = clientId;
    const catalog: PortalCatalogProduct[] = await runAs(clientId, () => getMachineCatalogProducts(159, clientId));
    const ids = new Set(catalog.map((item) => item.id));
    for (const cell of cells) assert.ok(ids.has(cell.product!.id), `Owner ${clientId} must retain container ${cell.position}'s product`);
    assert.equal(ids.has(1800), false, "Unrelated clients' products must stay private");
    assert.equal(ids.has(1617), clientId === 95, "Unassigned products follow the current owner's catalog");
    assert.equal(ids.has(1700), clientId === 106);
    assert.equal((await save(clientId)).status, 200, "The new owner must be able to save existing assignments");
  }
  owner = null;
  assert.equal((await save(95)).status, 403, "Unassignment removes the former owner's access");
  owner = 106;
  assert.equal((await save(95)).status, 403, "The former owner cannot save a transferred machine");
  const reassigned = await runAs(106, () => getMachineCatalogProducts(159, 106));
  assert.ok(reassigned.some((item) => item.id === 1493));
  assert.equal((await save(106)).status, 200);
  assert.deepEqual(cells, originalAssignments, "Ownership changes must not rewrite container assignments");
  assert.equal(writes.length, 10);
});
