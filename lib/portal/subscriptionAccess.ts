import type { NextApiRequest, NextApiResponse } from "next";
import { billingMachineName, restrictedLibrary, restrictedMachines } from "./subscriptionPolicy";
import { restrictionMessage } from "./machineAccess";
import type { ClientBilling } from "../../types/billing";
import { requestStrapiRestAsService } from "../../services/server/strapiClient";
import { getMachineCells } from "../../services/server/machineCells";
import { getPortalSessionFromApiRequest, readPortalJwt } from "./auth";
import { isSharedAdminPortalToken } from "./adminAccess";

type Target = { kind: "machine" | "line" | "product"; id: string } | { kind: "library" };

// A restriction covers the assortment only: products, product lines, tastes,
// brands and the product in a container. Everything else stays available.
export function subscriptionWriteTarget(method: string, rawPath: string): Target | null {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return null;
  let path = rawPath;
  // Next decodes route parameters, so an encoded id must not slip past this check.
  try { path = decodeURIComponent(rawPath); } catch { /* Next rejects malformed paths itself. */ }
  const cells = path.match(/^\/api\/portal\/machines\/(\d+)\/cells$/);
  if (cells) return { kind: "machine", id: cells[1] };
  const line = path.match(/^\/api\/portal\/product-lines\/(\d+)(?:\/|$)/);
  if (line) return { kind: "line", id: line[1] };
  const product = path.match(/^\/api\/portal\/products\/(\d+)$/);
  if (product) return { kind: "product", id: product[1] };
  return /^\/api\/portal\/(?:product-lines|tastes|brands)(?:\/|$)/.test(path) ? { kind: "library" } : null;
}

type SavedCell = { id: string | number; position: number; isActive?: boolean | null; product?: { id: string | number } | null };

// Containers are saved together with their remaining amounts. A refill stays
// available: only a different product or an on/off switch changes the assortment.
export function isRefillOnly(assignments: unknown, cells: SavedCell[]) {
  if (!Array.isArray(assignments)) return false;
  const saved = new Map(cells.map((cell) => [Number(cell.id), cell]));
  return assignments.every((row) => {
    if (!row || typeof row !== "object") return false;
    if (row.cellId === null || row.cellId === undefined) return row.productId === null;
    const cell = saved.get(Number(row.cellId));
    return Boolean(cell) && Number(row.productId || 0) === Number(cell!.product?.id || 0) && row.isActive === Boolean(cell!.isActive);
  }) && cells.every((cell) => assignments.some((row) => Number(row.position) === cell.position));
}

export async function guardSubscriptionWrite(req: NextApiRequest, res: NextApiResponse) {
  const target = subscriptionWriteTarget(req.method || "", (req.url || "").split("?")[0]);
  if (!target) return false;
  const session = await getPortalSessionFromApiRequest(req);
  if (!session || session.access !== "client" || !session.client.id || session.support || isSharedAdminPortalToken(readPortalJwt(req.headers.cookie))) return false;
  try {
    const billing = await requestStrapiRestAsService<ClientBilling>(`/api/client-billing/${session.client.id}`);
    const restricted = restrictedMachines(billing);
    if (!restricted.length) return false;
    let cause = restrictedLibrary(billing);
    if (target.kind === "machine") cause = restricted.find((sub) => String(sub.machine_id) === target.id) || null;
    if (!cause && (target.kind === "line" || target.kind === "product")) {
      const line = target.kind === "line" ? await requestStrapiRestAsService<any>(`/api/product-lines/${target.id}?populate[0]=machines`) :
        (await requestStrapiRestAsService<any>(`/api/products/${target.id}?populate[product_line][populate][0]=machines`)).product_line;
      const ids = new Set((line?.machines || []).map((machine: { id: string | number }) => String(machine.id)));
      cause = restricted.find((sub) => ids.has(String(sub.machine_id))) || null;
    }
    if (!cause) return false;
    if (target.kind === "machine" && req.method === "PUT" && isRefillOnly(req.body?.assignments, await getMachineCells(target.id))) return false;
    res.status(402).json({
      error: "subscription_required", billing_url: "/billing", payable: cause.access!.status === "restricted" && cause.access!.reason === "invoice",
      message: restrictionMessage(billingMachineName(cause), cause.access!),
    });
    return true;
  } catch (error) {
    // Accounts without client status have no billing and nothing to restrict.
    if ((error as { status?: number }).status === 403) return false;
    res.status(503).json({ error: "subscription_check_unavailable", message: "Subscription status could not be checked. Please try again." });
    return true;
  }
}
