import { Alert, AlertIcon, Box, Button, Collapse, Flex, Heading, HStack, Icon, Input, Skeleton, Text, Tooltip, VStack } from "@chakra-ui/react";
import dynamic from "next/dynamic";
import NextLink from "next/link";
import { useMemo, useState } from "react";
import { FiChevronDown, FiFileText, FiLock, FiLogIn } from "react-icons/fi";
import { capitalizeName } from "../../lib/formatName";
import { countMachines, monthlyRevenue, visibleClients, type OverviewClient, type OverviewFilter, type OverviewMachine } from "../../lib/admin/subscriptionOverview";
import { subscriptionClientHref } from "../../lib/admin/subscriptions";
import { ACCESS_ORDER, ACCESS_STATUSES, accessLabel, usd } from "../../lib/portal/machineAccess";
import { AdminShell } from "./AdminShell";
import { MachineAccessRow } from "./MachineAccessRow";
import { MachineTypeIcon } from "./MachineTypeIcon";
import { useOpenCabinet } from "./useOpenCabinet";
import { useSubscriptionOverview } from "./useSubscriptionOverview";

// @ts-expect-error -- Next resolves the extensionless TSX source import.
const RevenueChart = dynamic<{ rows: Array<{ label: string; dollars: number }> }>(() => import("./RevenueChart"), { ssr: false, loading: () => <Skeleton h="240px" borderRadius="lg" /> });
const FILTERS: Array<{ key: OverviewFilter; label: string; tone?: string; tooltip: string }> = [
  { key: "all", label: "All", tooltip: "Every machine that belongs to a client." },
  { key: "attention", label: "Needs attention", tooltip: "Payment due and Restricted machines." },
  ...ACCESS_ORDER.map((key) => ({ key, label: ACCESS_STATUSES[key].label, tone: ACCESS_STATUSES[key].tone, tooltip: ACCESS_STATUSES[key].tooltip })),
];

function Money({ paid, owed, big = false }: { paid: number; owed: number; big?: boolean }) {
  return <HStack spacing="0" flexShrink={0} textAlign="right" fontWeight="700" fontSize={big ? "2xl" : "md"} sx={{ fontVariantNumeric: "tabular-nums" }}>
    <Text w={big ? "130px" : "84px"} color={paid ? "green.300" : "bg.500"}>{usd(paid)}</Text>
    <Text w={big ? "130px" : "84px"} color={owed ? "red.300" : "bg.500"}>{usd(owed)}</Text>
  </HStack>;
}

function ClientRow({ client, onSaved }: { client: OverviewClient; onSaved: (machine: OverviewMachine) => void }) {
  const [open, setOpen] = useState(false);
  const { opening, openCabinet } = useOpenCabinet();
  const panel = `subscription-client-${client.id}`;
  return <Box as="li" bg="bg.900" border="1px solid" borderColor="whiteAlpha.100" borderRadius="lg" listStyleType="none">
    <Flex as="button" type="button" w="full" textAlign="left" align="center" gap="3" px="4" py="3" flexWrap={{ base: "wrap", md: "nowrap" }} aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} borderRadius="lg" _hover={{ bg: "whiteAlpha.50" }}>
      <Icon as={FiChevronDown} color="bg.300" transform={open ? undefined : "rotate(-90deg)"} transition="transform .15s" flexShrink={0} />
      <Text fontWeight="700" color="bg.50" w={{ base: "auto", md: "210px" }} flex={{ base: "1", md: "none" }} noOfLines={1}>{client.company}</Text>
      <Flex order={{ base: 3, md: 0 }} flex={{ base: "1 0 100%", md: "1" }} columnGap="4" rowGap="1" flexWrap="wrap">
        {client.machines.map((machine) => <Tooltip key={machine.id} hasArrow placement="top" openDelay={150} label={`${accessLabel(machine.access)}. ${ACCESS_STATUSES[machine.access.status].tooltip}`}>
            <HStack as="span" spacing="1.5" color={ACCESS_STATUSES[machine.access.status].tone} fontWeight="600">
              <Box as="span" fontSize="lg" aria-hidden><MachineTypeIcon type={machine.type} /></Box>
              <Text as="span">{capitalizeName(machine.name)}</Text>
              {machine.access.status === "blocked" ? <Icon as={FiLock} aria-hidden /> : null}
              <Text as="span" srOnly>{accessLabel(machine.access)}</Text>
            </HStack>
          </Tooltip>)}
      </Flex>
      <Money paid={client.paid_cents} owed={client.owed_cents} />
    </Flex>
    <Collapse in={open} animateOpacity unmountOnExit>
      <Flex id={panel} px="4" pb={{ base: 4, lg: 1 }} columnGap="3" direction={{ base: "column", lg: "row" }}>
        <Box flex="1" minW="0">{client.machines.map((machine) => <MachineAccessRow key={machine.id} machine={machine} onSaved={onSaved} />)}</Box>
        <HStack spacing="2" h={{ lg: "78px" }} pt={{ base: 3, lg: 0 }} alignSelf="flex-start" flexShrink={0}>
          {client.machines.length ? <Button size="sm" variant="outline" leftIcon={<FiLogIn />} isLoading={opening !== null} loadingText="Opening" onClick={() => void openCabinet(client.machines[0].id)}>Client portal</Button> : null}
          <Button as={NextLink} href={subscriptionClientHref(client.id)} size="sm" variant="outline" leftIcon={<FiFileText />}>Plans and invoices</Button>
        </HStack>
      </Flex>
    </Collapse>
  </Box>;
}

export default function SubscriptionsList() {
  const { overview, error, replaceMachine, retry } = useSubscriptionOverview();
  const [filter, setFilter] = useState<OverviewFilter>("all");
  const [query, setQuery] = useState("");
  const [showEmpty, setShowEmpty] = useState(false);
  const clients = overview?.clients || [];
  const visible = useMemo(() => visibleClients(overview?.clients || [], filter, query), [overview, filter, query]);
  // Accounts without a machine or any billing only add noise to this list.
  const isEmpty = (client: OverviewClient) => !client.machines.length && !client.paid_cents && !client.owed_cents;
  const empty = query.trim() ? 0 : visible.filter(isEmpty).length;
  const rows = empty && !showEmpty ? visible.filter((client) => !isEmpty(client)) : visible;
  const revenue = useMemo(() => monthlyRevenue(overview?.payments || []), [overview]);
  const paid = clients.reduce((sum, client) => sum + client.paid_cents, 0);
  const owed = clients.reduce((sum, client) => sum + client.owed_cents, 0);

  return <AdminShell title="Subscriptions">
    {error ? <Alert status="error" mb="5" borderRadius="lg"><AlertIcon /><Box flex="1">{error.message}</Box><Button size="sm" onClick={retry}>Try again</Button></Alert> : null}
    <Flex gap="2" mb="5" flexWrap="wrap" role="group" aria-label="Filter by status">
      {FILTERS.map(({ key, label, tone, tooltip }) => <Tooltip key={key} label={tooltip} hasArrow placement="top" openDelay={300}>
        <Button size="sm" variant="outline" aria-pressed={filter === key} onClick={() => setFilter(key)} borderColor={filter === key ? tone || "acid.300" : "whiteAlpha.200"} bg={filter === key ? "whiteAlpha.200" : "transparent"} color={tone || "bg.50"} _hover={{ bg: "whiteAlpha.200" }}>
          {label}<Text as="span" ml="2" color="bg.200">{countMachines(clients, key)}</Text>
        </Button>
      </Tooltip>)}
      <Input aria-label="Search client or machine" placeholder="Search client or machine" size="sm" borderRadius="md" w={{ base: "full", md: "240px" }} ml={{ md: "auto" }} value={query} onChange={(event) => setQuery(event.target.value)} />
    </Flex>
    {!overview && !error ? <VStack align="stretch">{[1, 2, 3, 4, 5].map((key) => <Skeleton key={key} h="50px" borderRadius="lg" />)}</VStack> : null}
    {overview ? <>
      <Flex px="4" mb="2" color="bg.300" fontSize="sm" justify="flex-end" textAlign="right" aria-hidden><Text w="84px">Paid</Text><Text w="84px">Owes</Text></Flex>
      <VStack as="ul" align="stretch" spacing="2" m="0" p="0">{rows.map((client) => <ClientRow key={client.id} client={client} onSaved={replaceMachine} />)}</VStack>
      {!rows.length ? <Text py="8" color="bg.300">No clients match.</Text> : null}
      {empty ? <Button mt="3" size="sm" variant="ghost" color="bg.300" onClick={() => setShowEmpty(!showEmpty)}>{showEmpty ? "Hide" : "Show"} {empty} {empty === 1 ? "client" : "clients"} without machines</Button> : null}
      <Box as="section" aria-label="All machines" mt="8" p={{ base: 4, md: 6 }} bg="bg.900" border="1px solid" borderColor="whiteAlpha.100" borderRadius="xl">
        <Flex justify="space-between" align="center" flexWrap="wrap" gap="4" mb="6">
          <Heading size="md">All machines</Heading>
          <HStack spacing="8">
            {[["Earned", paid, "green.300"], ["Owed", owed, "red.300"]].map(([label, cents, color]) => <Box key={label as string}><Text color="bg.300" fontSize="sm">{label}</Text><Text fontSize="3xl" fontWeight="800" lineHeight="1.1" color={color as string}>{usd(cents as number)}</Text></Box>)}
          </HStack>
        </Flex>
        <Text fontWeight="700" mb="3">Revenue by month</Text>
        {revenue.length ? <RevenueChart rows={revenue} /> : <Text color="bg.300">No payments yet.</Text>}
      </Box>
    </> : null}
  </AdminShell>;
}
