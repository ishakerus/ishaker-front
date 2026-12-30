import type { BadgeProps } from "@chakra-ui/react";
import { ACCESS_STATUSES, accessLabel } from "../../lib/portal/machineAccess";
import type { MachineAccess } from "../../types/billing";
import { SubscriptionBadge } from "./SubscriptionBadge";

export function AccessBadge({ access, ...props }: { access: MachineAccess } & Omit<BadgeProps, "children">) {
  const { color, tooltip } = ACCESS_STATUSES[access.status];
  return <SubscriptionBadge {...props} colorScheme={color} variant={access.status === "blocked" ? "solid" : "subtle"} textTransform="none" borderRadius="full" px="3" py="0.5" description={tooltip}>{accessLabel(access)}</SubscriptionBadge>;
}
