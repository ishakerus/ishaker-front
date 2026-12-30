import { AdminAccountInvoices } from "../billing/AccountInvoices";
import {
  Alert, AlertIcon, Box, Button, FormControl, FormHelperText, FormLabel, Heading, HStack, Input, Skeleton,
  Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, VStack, useToast,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, ModalFooter,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { AdminShell } from "../../components/admin";
import { localDateTimeValue, subscriptionStartShortcut, type SubscriptionStartShortcut, type AdminSubscriptionClient } from "../../lib/admin/subscriptions";
import { SubscriptionBadge, SubscriptionPaymentBadge, subscriptionStatusDescription } from "./SubscriptionBadge";
import { useCustomDialog } from "../../components/shared/CustomDialog";
import { ClientMachineAccess } from "./ClientMachineAccess";

const formatDate = (value: string | null | undefined) => value ? new Date(value).toLocaleString() : "Not set";
type PlanAction = "start" | "cancel" | "resume" | "sync" | "void_invoice";
type PlanInvoice = { id: string; number?: string | null; subscription_id?: string | null; machine_id?: number | null; status: string; payment_status?: string | null; remaining_cents: number; total_cents: number; created_at?: string | null; due_at?: string | null; payment_url?: string | null };
type ClientBillingSnapshot = { stripe?: { invoices?: PlanInvoice[] }; account_charges?: Array<{ invoices?: Array<{ id: string }> }>; subscriptions?: Array<{ machine_id: number; invoices?: PlanInvoice[] }> };
const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
type Machine = NonNullable<AdminSubscriptionClient["machines"]>[number];

function MachinePlanRow({ machine, enabled, busy, action }: { machine: Machine; enabled: boolean; busy: boolean; action: (action: PlanAction, machineId?: number, priceCents?: number, startsAt?: string | null) => Promise<boolean> }) {
  const { showConfirm } = useCustomDialog();
  const currentPrice = machine.subscription?.stripe_resume_price_cents ?? machine.subscription?.monthly_price_cents ?? machine.machine_type?.subscription_monthly_price_cents ?? 0;
  const [price, setPrice] = useState((currentPrice / 100).toFixed(2));
  useEffect(() => setPrice((currentPrice / 100).toFixed(2)), [currentPrice]);
  const cents = Math.round(Number(price) * 100);
  const validPrice = /^\d+(\.\d{1,2})?$/.test(price) && Number.isSafeInteger(cents) && cents >= 50;
  const [startDate, setStartDate] = useState("");
  const [startOpen, setStartOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState<"start" | "resume">("start");
  const [shortcut, setShortcut] = useState<SubscriptionStartShortcut | null>("now");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const sub = machine.subscription;
  const scheduled = sub?.stripe_status === "scheduled";
  const resumeScheduled = Boolean(sub?.stripe_resume_at);
  const validStart = !startDate || (Number.isFinite(new Date(startDate).getTime()) && new Date(startDate).getTime() > now);
  const exists = resumeScheduled || Boolean(sub?.stripe_status && !["canceled", "incomplete_expired"].includes(sub.stripe_status));
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
  const shortcuts: Array<{ key: SubscriptionStartShortcut; label: string }> = [
    { key: "now", label: "Now" }, { key: "tomorrow", label: "Tomorrow 12am" },
    { key: "in_three_days", label: "In 3 days" }, { key: "next_week", label: "Next week" }, { key: "next_month", label: "Next month" },
  ];
  const createPlan = async () => {
    if (!validStart || !validPrice || busy || !enabled) return;
    if (await action(dialogAction, Number(machine.id), cents, startDate ? new Date(startDate).toISOString() : null)) setStartOpen(false);
  };
  const openPlanDialog = (kind: "start" | "resume") => { setDialogAction(kind); setStartDate(""); setShortcut("now"); setStartOpen(true); };
  const cancelPlan = async () => {
    const message = resumeScheduled ? "Cancel the scheduled renewal? Billing will remain canceled."
      : scheduled ? "Cancel this scheduled plan before it starts? No invoice will be created."
      : "Cancel renewal at the end of the current billing period? Existing paid access and access overrides are preserved.";
    if (!await showConfirm({ title: resumeScheduled ? "Cancel scheduled renewal?" : "Cancel plan renewal?", message, confirmLabel: resumeScheduled ? "Cancel scheduled renewal" : "Cancel renewal", tone: "danger" })) return;
    await action("cancel", Number(machine.id));
  };
  return <Tr>
    <Td>{machine.nickname || machine.title || machine.serial_number || `Machine #${machine.id}`}<Text fontSize="xs" color="bg.300">{machine.machine_type?.name || ""}</Text></Td>
    <Td><Input aria-label={`Plan price for machine ${machine.id}`} type="number" min="0.50" step="0.01" w="110px" value={price} onChange={(event) => setPrice(event.target.value)} isDisabled={!enabled || busy} /><Text fontSize="xs" color="bg.300" mt="1">USD / 30 days</Text>{exists && !scheduled && cents !== currentPrice ? <Text fontSize="xs" color="bg.300" mt="1" maxW="160px" whiteSpace="normal">New price applies after canceling and resuming renewal.</Text> : null}</Td>
    <Td><SubscriptionBadge colorScheme={sub?.stripe_cancel_at_period_end ? "orange" : exists ? "green" : "gray"} description={resumeScheduled ? `Renewal will automatically resume ${formatDate(sub?.stripe_resume_at)} at the selected price.` : sub?.stripe_cancel_at_period_end ? `Automatic renewal is canceled. Any already-paid access keeps its original end date${sub?.ends_at ? `: ${formatDate(sub.ends_at)}` : ""}.` : subscriptionStatusDescription(sub?.stripe_status)}>{resumeScheduled ? "Renewal scheduled" : sub?.stripe_cancel_at_period_end ? "Renewal canceled" : sub?.stripe_status || "Not started"}</SubscriptionBadge><Box mt="2"><SubscriptionPaymentBadge subscription={sub} now={now} /></Box>{resumeScheduled ? <Text fontSize="xs" mt="2">Resumes: {formatDate(sub?.stripe_resume_at)}</Text> : null}{scheduled ? <Text fontSize="xs" mt="2">Starts: {formatDate(sub?.starts_at)}</Text> : null}</Td>
    <Td>{formatDate(sub?.ends_at)}</Td>
    <Td>{formatDate(sub?.stripe_current_period_end)}</Td>
    <Td><VStack align="stretch" spacing="2">
      {!exists ? <Button size="sm" isDisabled={!enabled || busy || !validPrice} onClick={() => openPlanDialog("start")}>Start plan</Button> : <>
        <Button size="sm" variant="outline" colorScheme={sub?.stripe_cancel_at_period_end && !resumeScheduled ? "green" : "red"} isDisabled={!enabled || busy || (!resumeScheduled && sub?.stripe_cancel_at_period_end && !validPrice)} onClick={() => { if (!resumeScheduled && sub?.stripe_cancel_at_period_end) openPlanDialog("resume"); else void cancelPlan(); }}>{resumeScheduled ? "Cancel scheduled renewal" : scheduled ? "Cancel scheduled plan" : sub?.stripe_cancel_at_period_end ? "Resume renewal" : "Cancel renewal"}</Button>
      </>}
    </VStack>
      <Modal isOpen={startOpen} onClose={() => { if (!busy) setStartOpen(false); }} isCentered closeOnOverlayClick={!busy} closeOnEsc={!busy}>
        <ModalOverlay />
        <ModalContent bg="bg.900" color="bg.100" mx="4">
          <ModalHeader>{dialogAction === "resume" ? "Resume renewal" : "Start subscription plan"}</ModalHeader><ModalCloseButton isDisabled={busy} />
          <ModalBody>
            <Text fontWeight="semibold" mb="1">{machine.nickname || machine.title || machine.serial_number || `Machine #${machine.id}`}</Text>
            <Text fontSize="sm" color="bg.300" mb="5">{amount} every 30 days</Text>
            <FormControl isInvalid={!validStart}>
              <FormLabel htmlFor={`plan-start-${machine.id}`}>{dialogAction === "resume" ? "Resume date and time" : "Start date and time"}</FormLabel>
              <Input id={`plan-start-${machine.id}`} type="datetime-local" min={localDateTimeValue(new Date(now))} value={startDate} onChange={(event) => { setStartDate(event.target.value); setShortcut(event.target.value ? null : "now"); }} isDisabled={busy} />
              <FormHelperText color="bg.300">{startDate ? formatDate(new Date(startDate).toISOString()) : "Now"} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</FormHelperText>
            </FormControl>
            <HStack flexWrap="wrap" gap="2" mt="4" mb="3" role="group" aria-label="Start date shortcuts">
              {shortcuts.map((option) => <Button key={option.key} size="sm" variant={shortcut === option.key ? "solid" : "outline"} colorScheme={shortcut === option.key ? "green" : "gray"} aria-pressed={shortcut === option.key} isDisabled={busy} onClick={() => { setStartDate(subscriptionStartShortcut(option.key)); setShortcut(option.key); }}>{option.label}</Button>)}
            </HStack>
            <Text fontSize="xs" color="bg.300" mb="4">Next week: Monday at 12am. Next month: the 1st at 12am.</Text>
            {!validStart ? <Text fontSize="sm" color="red.300" mb="3">Choose a future date or Now.</Text> : null}
            <Text fontSize="sm">{dialogAction === "resume" ? "Renewal resumes at the selected time and price. Existing invoices and paid-through dates stay unchanged. Scheduled renewals are processed automatically within a minute of the selected time." : "The first invoice is created on the selected date. No saved card will be charged automatically."}</Text>
          </ModalBody>
          <ModalFooter gap="3"><Button variant="ghost" isDisabled={busy} onClick={() => setStartOpen(false)}>Cancel</Button><Button colorScheme="green" isLoading={busy} isDisabled={!enabled || !validPrice || !validStart} onClick={() => void createPlan()}>{dialogAction === "resume" ? startDate ? "Schedule renewal" : "Resume renewal" : "Create plan"}</Button></ModalFooter>
        </ModalContent>
      </Modal>
    </Td>
  </Tr>;
}

// Unpaid Stripe invoices of machine plans (current or previous). Voiding one forgives that debt.
function MachinePlanInvoices({ client, refreshKey, busy, enabled, action }: { client: AdminSubscriptionClient; refreshKey: number; busy: boolean; enabled: boolean; action: (action: PlanAction, machineId?: number, priceCents?: number, startsAt?: string | null, invoiceId?: string) => Promise<boolean> }) {
  const { showConfirm } = useCustomDialog();
  const [invoices, setInvoices] = useState<PlanInvoice[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [machineBySub, setMachineBySub] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(`/api/admin/subscriptions/${client.id}/billing`, { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Invoices could not be loaded.");
        const billing: ClientBillingSnapshot = payload.billing || {};
        const accountIds = new Set((billing.account_charges || []).flatMap((charge) => (charge.invoices || []).map((invoice) => invoice.id)));
        const bySub: Record<string, number> = {};
        for (const sub of billing.subscriptions || []) for (const invoice of sub.invoices || []) if (invoice.subscription_id) bySub[invoice.subscription_id] = Number(sub.machine_id);
        if (!alive) return;
        setMachineBySub(bySub);
        setInvoices((billing.stripe?.invoices || []).filter((invoice) => invoice.subscription_id && !accountIds.has(invoice.id) && ["open", "uncollectible"].includes(invoice.status) && invoice.remaining_cents > 0));
        setLoadError("");
      } catch (caught) { if (alive) setLoadError(caught instanceof Error ? caught.message : "Invoices could not be loaded."); }
    })();
    return () => { alive = false; };
  }, [client.id, refreshKey]);
  const machineName = (invoice: PlanInvoice) => {
    const id = invoice.machine_id ?? (invoice.subscription_id ? machineBySub[invoice.subscription_id] : undefined);
    const machine = client.machines?.find((m) => Number(m.id) === Number(id));
    return machine ? machine.nickname || machine.title || machine.serial_number || `Machine #${machine.id}` : id ? `Machine #${id}` : "Previous plan";
  };
  const voidInvoice = async (invoice: PlanInvoice) => {
    if (!await showConfirm({ title: "Void this invoice?", message: `Void invoice ${invoice.number || invoice.id} for ${machineName(invoice)} (${usd(invoice.remaining_cents)})? The client will no longer owe it and its payment link stops working. This cannot be undone.`, confirmLabel: "Void invoice", tone: "danger" })) return;
    await action("void_invoice", undefined, undefined, undefined, invoice.id);
  };
  if (loadError) return <Alert status="warning" mt="6" borderRadius="lg"><AlertIcon />{loadError}</Alert>;
  if (!invoices?.length) return null;
  return <Box mt="6" p="6" bg="bg.900" borderRadius="xl">
    <Heading size="md" mb="2">Unpaid machine plan invoices</Heading>
    <Text color="bg.300" fontSize="sm" mb="4">Open invoices of current and previous machine plans. They do not block starting a new plan. Void an invoice to cancel that debt in Stripe.</Text>
    <TableContainer><Table size="sm"><Thead><Tr><Th>Invoice</Th><Th>Machine</Th><Th isNumeric>Amount due</Th><Th>Due</Th><Th>Status</Th><Th /></Tr></Thead><Tbody>
      {invoices.map((invoice) => <Tr key={invoice.id}>
        <Td>{invoice.payment_url ? <a href={invoice.payment_url} target="_blank" rel="noreferrer"><Text as="span" textDecoration="underline">{invoice.number || invoice.id}</Text></a> : invoice.number || invoice.id}<Text fontSize="xs" color="bg.300">{formatDate(invoice.created_at)}</Text></Td>
        <Td>{machineName(invoice)}</Td>
        <Td isNumeric>{usd(invoice.remaining_cents)}</Td>
        <Td>{formatDate(invoice.due_at)}</Td>
        <Td><SubscriptionBadge colorScheme={invoice.payment_status === "past_due" ? "red" : "orange"} description={invoice.payment_status === "past_due" ? "The due date has passed." : "Awaiting payment."}>{invoice.payment_status === "past_due" ? "Overdue" : "Unpaid"}</SubscriptionBadge></Td>
        <Td><Button size="sm" variant="outline" colorScheme="red" isDisabled={!enabled || busy} onClick={() => void voidInvoice(invoice)}>Void</Button></Td>
      </Tr>)}
    </Tbody></Table></TableContainer>
  </Box>;
}

export default function AdminSubscriptionsPage() {
  const router = useRouter();
  const toast = useToast();
  const [clients, setClients] = useState<AdminSubscriptionClient[]>([]);
  const selectedId = typeof router.query.clientId === "string" ? router.query.clientId : "";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [planBusy, setPlanBusy] = useState(false);
  const [invoiceRefresh, setInvoiceRefresh] = useState(0);
  const [stripeConfig, setStripeConfig] = useState<{ mode: string } | null>(null);
  const selected = clients.find((client) => String(client.id) === selectedId);


  useEffect(() => {
    if (!router.isReady) return;
    let alive = true;
    const load = async () => {
      try {
        const response = await fetch("/api/admin/subscriptions", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Subscription settings could not be loaded.");
        if (!alive) return;
        setClients(payload.clients || []);
        setStripeConfig(payload.stripeConfig || null);
      } catch (caught) { if (alive) setError(caught instanceof Error ? caught.message : "Subscription settings could not be loaded."); }
      finally { if (alive) setLoading(false); }
    };
    void load();
    return () => { alive = false; };
  }, [router.isReady]);

  useEffect(() => setError(""), [selectedId]);

  const managePlan = async (action: PlanAction, machineId?: number, priceCents?: number, startsAt?: string | null, invoiceId?: string) => {
    if (!selected) return false;
    setPlanBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/subscriptions/${selected.id}/plan`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, machineId, priceCents, startsAt, invoiceId }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "The plan action could not be completed.");
      const refreshed = await fetch("/api/admin/subscriptions", { cache: "no-store" });
      const data = await refreshed.json();
      if (!refreshed.ok) throw new Error("Plan updated, but the latest details could not be loaded. Refresh this page.");
      setClients(data.clients || []);
      setInvoiceRefresh((value) => value + 1);
      toast({ title: action === "sync" ? "Plans refreshed" : action === "void_invoice" ? "Invoice voided" : "Plan updated", status: "success" });
      return true;
    } catch (caught) { const message = caught instanceof Error ? caught.message : "The plan action failed."; setError(message); toast({ title: "Plan action failed", description: message, status: "error" }); return false; }
    finally { setPlanBusy(false); }
  };
  const stripeEnabled = Boolean(selected?.status === "client" && stripeConfig);

  return <AdminShell title={selected ? `${selected.company} · Subscriptions` : "Subscriptions"}>
    {error ? <Alert status="error" mb="5" borderRadius="lg"><AlertIcon />{error}</Alert> : null}
    {selectedId ? <Button as={NextLink} href="/admin/subscriptions" variant="ghost" size="sm" mb="4">← All subscriptions</Button> : null}
    {selectedId && !loading && !error && !selected ? <Alert status="warning" borderRadius="lg"><AlertIcon />Client not found. It may have been removed or is not an active client.</Alert> : null}
    {selectedId && loading ? <Skeleton height="280px" borderRadius="xl" /> : null}
    {selected?.machines?.length ? <Box mt="6" mb="6">
      <Heading size="md" mb="4">Product access</Heading>
      <ClientMachineAccess clientId={selected.id} />
    </Box> : null}
    {selected?.machines?.length ? <Box mt="6" p="6" bg="bg.900" borderRadius="xl">
      <HStack justify="space-between" mb="4"><Heading size="md">Existing subscription plans</Heading><Button size="sm" isLoading={planBusy} isDisabled={!stripeEnabled} onClick={() => void managePlan("sync")}>Refresh from Stripe</Button></HStack>
      <Text color="bg.300" fontSize="sm" mb="4">Starting a plan creates an unpaid recurring invoice on its selected start date. Canceling stops renewal at the period end. Edited prices apply when you cancel and resume renewal, or start a new plan.</Text>
      <TableContainer><Table><Thead><Tr><Th>Machine</Th><Th>Plan price</Th><Th>Existing plan</Th><Th>Recorded paid until</Th><Th>Billing period ends</Th><Th>Manage plan</Th></Tr></Thead><Tbody>
        {selected.machines.map((machine) => <MachinePlanRow key={machine.id} machine={machine} enabled={stripeEnabled} busy={planBusy} action={managePlan} />)}
      </Tbody></Table></TableContainer>
    </Box> : null}
    {selected?.machines?.length ? <MachinePlanInvoices key={`plan-invoices-${selected.id}`} client={selected} refreshKey={invoiceRefresh} busy={planBusy} enabled={stripeEnabled} action={managePlan} /> : null}
    {selected ? <AdminAccountInvoices key={String(selected.id)} clientId={selected.id} clientName={selected.company} /> : null}
    {selected && !selected.machines?.length ? <Text color="bg.300">No machines assigned to this client.</Text> : null}
  </AdminShell>;
}
