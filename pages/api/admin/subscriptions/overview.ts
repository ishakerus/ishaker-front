import type { NextApiRequest, NextApiResponse } from "next";
import { withAdminApi } from "../../../../lib/admin/access";
import { requireAdminApiSession } from "../../../../lib/admin/auth";
import { needsAttention } from "../../../../lib/portal/machineAccess";
import type { SubscriptionOverview } from "../../../../lib/admin/subscriptionOverview";
import { requestStrapiRestAsService } from "../../../../services/server/strapiClient";

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireAdminApiSession(req, res)) return;
  if (req.method !== "GET") { res.setHeader("Allow", ["GET"]); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const overview = await requestStrapiRestAsService<SubscriptionOverview>("/api/subscription-admin/overview");
    // The header badge only needs the number of Payment due and Restricted machines.
    if (req.query.count === "1") {
      return res.status(200).json({ count: overview.clients.reduce((sum, client) => sum + client.machines.filter((machine) => needsAttention(machine.access)).length, 0) });
    }
    return res.status(200).json(overview);
  } catch {
    return res.status(502).json({ error: "subscription_load_failed", message: "Subscriptions could not be loaded." });
  }
}

export default withAdminApi(handler);
