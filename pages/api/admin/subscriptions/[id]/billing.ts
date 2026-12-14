import type { NextApiRequest, NextApiResponse } from "next";
import { withAdminApi } from "../../../../../lib/admin/access";
import { requireAdminApiSession } from "../../../../../lib/admin/auth";
import { requestStrapiRestAsService } from "../../../../../services/server/strapiClient";

export const config = { maxDuration: 60 };

// Read-only client billing snapshot (machine plans + their Stripe invoices) for the admin subscriptions page.
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireAdminApiSession(req, res)) return;
  if (req.method !== "GET") { res.setHeader("Allow", ["GET"]); return res.status(405).json({ error: "method_not_allowed" }); }
  const id = typeof req.query.id === "string" && /^\d+$/.test(req.query.id) ? req.query.id : "";
  if (!id) return res.status(400).json({ message: "Choose a client." });
  try {
    const billing = await requestStrapiRestAsService(`/api/client-billing/${id}`);
    return res.status(200).json({ billing });
  } catch (error) {
    const caught = error as { status?: number; response?: { error?: { message?: string } } };
    const status = caught.status && caught.status >= 400 && caught.status < 500 ? caught.status : 502;
    return res.status(status).json({ message: status < 500 ? caught.response?.error?.message || "Billing could not be loaded." : "Billing is temporarily unavailable." });
  }
}

export default withAdminApi(handler);
