import { Box, Flex, HStack, Text } from "@chakra-ui/react";
import { capitalizeName } from "../../lib/formatName";
import type { OverviewMachine } from "../../lib/admin/subscriptionOverview";
import { ACCESS_STATUSES, usd } from "../../lib/portal/machineAccess";
import { AccessBadge } from "./AccessBadge";
import { MachineAccessControl } from "./MachineAccessControl";
import { MachineTypeIcon } from "./MachineTypeIcon";

export function MachineAccessRow({ machine, onSaved }: { machine: OverviewMachine; onSaved: (machine: OverviewMachine) => void }) {
  const detail = [machine.access.owed_cents ? `Owes ${usd(machine.access.owed_cents)}` : machine.has_plan ? "" : "No plan", machine.note].filter(Boolean).join(". ");
  return <Flex align="center" gap="3" py="3" minH={{ lg: "78px" }} flexWrap="wrap" borderTop="1px solid" borderColor="whiteAlpha.100" _first={{ borderTop: 0 }}>
    <HStack flex="1 1 160px" minW="0" color={ACCESS_STATUSES[machine.access.status].tone}><Box fontSize="xl" aria-hidden><MachineTypeIcon type={machine.type} /></Box><Text fontWeight="700" noOfLines={1}>{capitalizeName(machine.name)}</Text></HStack>
    <Box flex="2 1 240px"><AccessBadge access={machine.access} />{detail ? <Text fontSize="sm" color="bg.300" mt="1">{detail}</Text> : null}</Box>
    <MachineAccessControl machine={machine} onSaved={onSaved} />
  </Flex>;
}
