import { Alert, AlertIcon, Box, Button, Heading, HStack, Text, useToast } from "@chakra-ui/react";
import { useRef, useState } from "react";
import { machineRestrictionsEnabled, type AdminSubscriptionClient, type AdminSubscriptionMachine } from "../../lib/admin/subscriptions";
import { SubscriptionBadge } from "./SubscriptionBadge";

type Props = {
  machine: Pick<AdminSubscriptionMachine, "id" | "title" | "nickname" | "serial_number" | "subscription_restrictions_enabled">;
  client?: Pick<AdminSubscriptionClient, "id" | "subscription_billing_enabled" | "subscription_restrictions_enabled"> | null;
  disabled?: boolean;
  onSaved: (enabled: boolean) => void;
};

export function MachineSubscriptionAccessPanel({ machine, client, disabled, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const toast = useToast();
  const exempt = machine.subscription_restrictions_enabled === false;
  const restricted = Boolean(client && machineRestrictionsEnabled(client, machine));
  const available = Object.prototype.hasOwnProperty.call(machine, "subscription_restrictions_enabled");
  const name = machine.nickname || machine.title || machine.serial_number || `Machine #${machine.id}`;

  const update = async () => {
    if (!client || !available || disabled || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/subscriptions/${client.id}/machines/${machine.id}/restrictions`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled: exempt }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Machine access could not be updated.");
      if (String(payload.machine?.id) !== String(machine.id) || payload.machine?.subscription_restrictions_enabled !== exempt) {
        throw new Error("The machine access setting was not saved. Refresh and try again.");
      }
      onSaved(payload.machine.subscription_restrictions_enabled);
      toast({ title: exempt ? "Subscription rules restored" : "Machine granted unrestricted access", status: "success" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Machine access could not be updated.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return <Box as="section" aria-label={`Subscription access for ${name}`} p="5" bg="bg.900" border="1px solid" borderColor="whiteAlpha.200" borderRadius="xl">
    <HStack justify="space-between" align="start" flexWrap="wrap" gap="3" mb="3">
      <Box>
        <Heading size="sm">{name}</Heading>
        <Text color="bg.300" fontSize="xs" mt="1">Serial: {machine.serial_number || "Not set"}</Text>
      </Box>
      <SubscriptionBadge colorScheme={restricted ? "orange" : "green"} description={restricted ? "Subscription payment and expiry rules apply to this machine." : "Subscription payment and expiry do not restrict this machine."}>
        {restricted ? "Subscription rules" : "Unrestricted access"}
      </SubscriptionBadge>
    </HStack>
    <Text fontSize="sm" color="bg.300" mb="4">
      {exempt ? "This machine has full access with no subscription expiry warnings or reminders, including when payment is overdue or renewal is canceled."
        : "Grant this machine full access regardless of overdue payments, canceled renewal, or subscription expiry. This also removes subscription expiry warnings and reminders."}
    </Text>
    {error ? <Alert status="error" mb="4" borderRadius="md"><AlertIcon />{error}</Alert> : null}
    <Button size="sm" colorScheme={exempt ? "gray" : "green"} variant={exempt ? "outline" : "solid"} whiteSpace="normal" height="auto" minH="8" py="2" isLoading={saving} isDisabled={disabled || !available || !client} onClick={() => void update()}>
      {exempt ? "Restore subscription restrictions" : "Remove all subscription restrictions"}
    </Button>
    <Text fontSize="xs" color="bg.300" mt="3">
      {!client ? "Assign a client to manage subscription access."
        : !available ? "Machine access settings need a backend update."
        : exempt && !restricted && (client.subscription_billing_enabled !== true || client.subscription_restrictions_enabled === false) ? "Account restrictions are also off. Restoring this machine's rules will follow the account settings."
        : "Existing Stripe plans, invoices, and balances are preserved. You can restore subscription restrictions at any time."}
    </Text>
  </Box>;
}
