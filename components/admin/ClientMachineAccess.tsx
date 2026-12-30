import { Alert, AlertIcon, Box, Skeleton, Text } from "@chakra-ui/react";
import { MachineAccessRow } from "./MachineAccessRow";
import { useSubscriptionOverview } from "./useSubscriptionOverview";

/** Access status and Auto/Manual switch for all machines of one client, or for one machine. */
export function ClientMachineAccess({ clientId, machineId }: { clientId?: string | number; machineId?: string | number }) {
  const { overview, error, replaceMachine } = useSubscriptionOverview();
  if (error) return <Alert status="error" borderRadius="lg"><AlertIcon />{error.message}</Alert>;
  if (!overview) return <Skeleton h="60px" borderRadius="lg" />;
  const machines = overview.clients
    .filter((client) => clientId === undefined || String(client.id) === String(clientId))
    .flatMap((client) => client.machines)
    .filter((machine) => machineId === undefined || String(machine.id) === String(machineId));
  return <Box px="5" pb="2" pt="1" bg="bg.900" border="1px solid" borderColor="whiteAlpha.200" borderRadius="xl">
    {machines.length ? machines.map((machine) => <MachineAccessRow key={machine.id} machine={machine} onSaved={replaceMachine} />)
      : <Text py="4" color="bg.300">Assign this machine to a client to manage its access.</Text>}
  </Box>;
}
