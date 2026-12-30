import type { NextApiRequest, NextApiResponse } from "next";
import { withAdminApi } from "../../../../../../lib/admin/access";
import { requireAdminApiSession } from "../../../../../../lib/admin/auth";
import type { OverviewMachine } from "../../../../../../lib/admin/subscriptionOverview";
import { requestStrapiRestAsService } from "../../../../../../services/server/strapiClient";

export async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireAdminApiSession(req, res)) return;
  if (req.method !== "PUT") { res.setHeader("Allow", ["PUT"]); return res.status(405).json({ error: "method_not_allowed" }); }
  const id = typeof req.query.machineId === "string" && /^[1-9]\d*$/.test(req.query.machineId) ? req.query.machineId : "";
  if (!id) return res.status(400).json({ error: "invalid_machine", message: "Choose a machine." });
  const { mode, days, note } = req.body || {};
  try {
    const machine = await requestStrapiRestAsService<OverviewMachine>(`/api/subscription-admin/machines/${id}/access`, { method: "PUT", body: JSON.stringify({ mode, days, note }) });
    return res.status(200).json({ machine });
  } catch (error) {
    const caught = error as { status?: number; response?: { error?: { message?: string } } };
    const status = caught.status && caught.status >= 400 && caught.status < 500 ? caught.status : 502;
    return res.status(status).json({ error: "machine_access_save_failed", message: (status < 500 && caught.response?.error?.message) || "Access could not be changed. Please try again." });
  }
}

export default withAdminApi(handler);
