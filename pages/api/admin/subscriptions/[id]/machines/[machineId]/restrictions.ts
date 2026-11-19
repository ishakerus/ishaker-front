import type { NextApiRequest, NextApiResponse } from "next";
import { withAdminApi } from "../../../../../../../lib/admin/access";
import { requireAdminApiSession } from "../../../../../../../lib/admin/auth";
import { requestStrapiRestAsService } from "../../../../../../../services/server/strapiClient";

export async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireAdminApiSession(req, res)) return;
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "PUT") {
    res.setHeader("Allow", ["PUT"]);
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const clientId =
    typeof req.query.id === "string" && /^[1-9]\d*$/.test(req.query.id)
      ? req.query.id
      : "";
  const machineId =
    typeof req.query.machineId === "string" &&
    /^[1-9]\d*$/.test(req.query.machineId)
      ? req.query.machineId
      : "";
  if (
    !clientId ||
    !machineId ||
    !req.body ||
    Array.isArray(req.body) ||
    Object.keys(req.body).length !== 1 ||
    typeof req.body.enabled !== "boolean"
  ) {
    return res
      .status(400)
      .json({
        error: "invalid_machine_restrictions",
        message:
          "Choose a machine and whether subscription restrictions apply.",
      });
  }
  try {
    const existing = await requestStrapiRestAsService<{
      id: number;
      client?: { id: number };
      subscription_restrictions_enabled?: boolean | null;
    }>(`/api/machines/${machineId}?populate[client][fields][0]=id`);
    if (String(existing.client?.id) !== clientId) {
      return res
        .status(403)
        .json({
          error: "machine_client_mismatch",
          message: "This machine does not belong to the selected client.",
        });
    }
    if (
      !Object.prototype.hasOwnProperty.call(
        existing,
        "subscription_restrictions_enabled",
      )
    ) {
      return res
        .status(503)
        .json({
          error: "machine_restrictions_unavailable",
          message:
            "The machine access setting must be deployed in Strapi before changing exemptions.",
        });
    }
    const machine = await requestStrapiRestAsService<{
      id: number;
      subscription_restrictions_enabled?: boolean;
    }>(`/api/machines/${machineId}`, {
      method: "PUT",
      body: JSON.stringify({
        data: { subscription_restrictions_enabled: req.body.enabled },
      }),
    });
    if (machine.subscription_restrictions_enabled !== req.body.enabled) {
      return res
        .status(502)
        .json({
          error: "machine_restrictions_not_saved",
          message:
            "The machine access setting was not saved. Refresh and try again.",
        });
    }
    return res
      .status(200)
      .json({
        machine: {
          id: machine.id,
          subscription_restrictions_enabled:
            machine.subscription_restrictions_enabled,
        },
      });
  } catch (error) {
    const caught = error as {
      status?: number;
      response?: { error?: { message?: string } };
    };
    return res
      .status(
        caught.status && caught.status >= 400 && caught.status < 500
          ? caught.status
          : 502,
      )
      .json({
        error: "machine_restrictions_save_failed",
        message:
          caught.response?.error?.message ||
          "The machine access setting could not be saved.",
      });
  }
}

export default withAdminApi(handler);
