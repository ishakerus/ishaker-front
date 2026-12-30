import { Box, Button, Text, useToast } from "@chakra-ui/react";
import Link from "next/link";
import { useCallback, useMemo } from "react";
import { billingMachineName, restrictedLibrary, restrictedMachines } from "../../lib/portal/subscriptionPolicy";
import { restrictionMessage } from "../../lib/portal/machineAccess";
import type { BillingSubscription, ClientBilling } from "../../types/billing";

// PortalShell refreshes this every minute. The server still decides every write;
// the copy only lets a button explain itself before a long form is filled in.
let latest: ClientBilling | null = null;
export const rememberBilling = (billing: ClientBilling | null) => { latest = billing; };

const TOAST_ID = "subscription-restriction";

export function useRestrictionToast() {
  const toast = useToast();
  const show = useCallback((message: string, payable: boolean) => {
    toast.close(TOAST_ID);
    toast({
      id: TOAST_ID, position: "bottom", duration: 9000,
      render: ({ onClose }) => <Box role="alert" bg="red.300" color="gray.900" borderRadius="lg" boxShadow="dark-lg" px="5" py="4" display="flex" flexWrap="wrap" gap="3" alignItems="center">
        <Box flex="1 1 260px"><Text fontWeight="700">Change not saved</Text><Text fontSize="sm">{message}</Text></Box>
        {payable ? <Button as={Link} href="/billing" size="sm" colorScheme="blackAlpha" bg="gray.900" color="white" _hover={{ bg: "gray.700" }} onClick={onClose}>Open billing</Button> : null}
        <Button size="sm" variant="outline" borderColor="blackAlpha.500" color="gray.900" _hover={{ bg: "blackAlpha.200" }} onClick={onClose}>Close</Button>
      </Box>,
    });
  }, [toast]);
  return useMemo(() => {
    const explain = (sub: BillingSubscription | null | undefined) => {
      if (!sub?.access) return false;
      show(restrictionMessage(billingMachineName(sub), sub.access), sub.access.status === "restricted" && sub.access.reason === "invoice");
      return true;
    };
    return {
      /** True when nothing new can be added to the product library. Shows the reason. */
      libraryRestricted: () => Boolean(latest && explain(restrictedLibrary(latest))),
      /** True when a product line is used by a restricted machine. Shows the reason. */
      lineRestricted: (machines: Array<{ id: string | number }> = []) => Boolean(latest && explain(restrictedLibrary(latest)
        || restrictedMachines(latest).find((sub) => machines.some((machine) => String(machine.id) === String(sub.machine_id))))),
      /** True when this machine cannot get a different product. Shows the reason. */
      machineRestricted: (id: string | number) => Boolean(latest && explain(restrictedMachines(latest).find((sub) => String(sub.machine_id) === String(id)))),
      /** True when the server refused a write because of the subscription. Shows the reason. */
      refused: (payload: { error?: string; message?: string; payable?: boolean } | null | undefined) => {
        if (payload?.error !== "subscription_required") return false;
        show(payload.message || "New products can not be added for this machine.", Boolean(payload.payable));
        return true;
      },
    };
  }, [show]);
}
