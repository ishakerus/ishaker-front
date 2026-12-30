import {
  Box, Button, ButtonGroup, FormControl, FormLabel, HStack, Input, Modal, ModalBody, ModalCloseButton, ModalContent,
  ModalFooter, ModalHeader, ModalOverlay, Radio, RadioGroup, Text, useDisclosure, useToast, VStack,
} from "@chakra-ui/react";
import { useRef, useState } from "react";
import { capitalizeName } from "../../lib/formatName";
import type { OverviewMachine } from "../../lib/admin/subscriptionOverview";
import { ACCESS_STATUSES, accessDate, accessLabel } from "../../lib/portal/machineAccess";
import { useCustomDialog } from "../shared/CustomDialog";

type Manual = "unlimited" | "extended" | "blocked";
const OPTIONS: Array<{ value: Manual; text: string }> = [
  { value: "unlimited", text: "No restrictions, no end date." },
  { value: "extended", text: "No restrictions for a set number of days." },
  { value: "blocked", text: "New products can not be added, no end date. Payment does not lift it." },
];

export function MachineAccessControl({ machine, onSaved }: { machine: OverviewMachine; onSaved: (machine: OverviewMachine) => void }) {
  const dialog = useDisclosure();
  const { showConfirm } = useCustomDialog();
  const toast = useToast();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<Manual>("extended");
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const name = capitalizeName(machine.name);
  const manual = machine.access.mode === "manual";
  const count = /^\d+$/.test(days) ? Number(days) : 0;
  const validDays = count >= 1 && count <= 365;
  const later = ACCESS_STATUSES[machine.access.auto_status].label;

  const save = async (body: { mode: "auto" | Manual; days?: number; note?: string }) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/subscriptions/machines/${machine.id}/access`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.machine?.access) throw new Error(payload?.message || "Access could not be changed.");
      onSaved(payload.machine);
      window.dispatchEvent(new Event("subscriptions-updated"));
      toast({ title: `${name}: ${accessLabel(payload.machine.access)}`, status: "success" });
      dialog.onClose();
    } catch (error) {
      toast({ title: `${name} was not changed`, description: error instanceof Error ? error.message : "Please try again.", status: "error" });
    } finally { setBusy(false); }
  };
  const open = () => {
    const status = machine.access.status;
    setChoice(status === "unlimited" || status === "blocked" ? status : "extended");
    setDays("7");
    setNote(machine.note || "");
    dialog.onOpen();
  };
  const backToAuto = async () => {
    if (!manual) return;
    if (machine.access.auto_status === "restricted" && !await showConfirm({ title: `Return ${name} to Auto?`, message: "Payment has been missing for more than 7 days, so adding products will turn off right away.", confirmLabel: "Return to Auto", tone: "danger" })) return;
    await save({ mode: "auto" });
  };

  return <>
    <ButtonGroup isAttached size="sm" variant="outline" role="group" aria-label={`Access mode for ${name}`}>
      {([["Auto", !manual, () => void backToAuto()], ["Manual", manual, open]] as const).map(([label, active, onClick]) =>
        <Button key={label} aria-pressed={active} isDisabled={busy} onClick={onClick} borderColor="whiteAlpha.300" bg={active ? "bg.100" : "transparent"} color={active ? "bg.1000" : "bg.200"} _hover={{ bg: active ? "white" : "whiteAlpha.200" }}>{label}</Button>)}
    </ButtonGroup>
    <Modal isOpen={dialog.isOpen} onClose={() => { if (!busy) dialog.onClose(); }} isCentered size="lg" initialFocusRef={cancelRef}>
      <ModalOverlay />
      <ModalContent bg="bg.900" color="bg.100" mx="4">
        <ModalHeader>{name}: manual access</ModalHeader><ModalCloseButton isDisabled={busy} />
        <ModalBody>
          <RadioGroup value={choice} onChange={(value) => setChoice(value as Manual)}>
            <VStack align="stretch" spacing="3">
              {OPTIONS.map(({ value, text }) => <Box key={value} p="4" border="1px solid" borderColor={choice === value ? ACCESS_STATUSES[value].tone : "whiteAlpha.200"} borderRadius="lg">
                <Radio value={value} colorScheme="green"><Text as="span" fontWeight="700" color={ACCESS_STATUSES[value].tone}>{ACCESS_STATUSES[value].label}</Text></Radio>
                <Text fontSize="sm" color="bg.200" mt="1" ml="6">{text}</Text>
                {value === "extended" && choice === "extended" ? <HStack mt="3" ml="6">
                  <Input aria-label="Number of days" type="number" min={1} max={365} w="90px" value={days} isInvalid={!validDays} onChange={(event) => setDays(event.target.value)} />
                  <Text>{validDays ? `days, until ${accessDate(new Date(Date.now() + count * 86_400_000).toISOString())}` : "Enter 1 to 365 days"}</Text>
                </HStack> : null}
              </Box>)}
            </VStack>
          </RadioGroup>
          <FormControl mt="5"><FormLabel>Note (the client does not see it)</FormLabel><Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} /></FormControl>
          {choice === "extended" ? <Text fontSize="sm" color="bg.200" mt="4">Then {name} returns to Auto. With today’s payments that would be: {later}.</Text> : null}
        </ModalBody>
        <ModalFooter gap="3"><Button ref={cancelRef} variant="ghost" isDisabled={busy} onClick={dialog.onClose}>Cancel</Button><Button colorScheme="green" isLoading={busy} isDisabled={choice === "extended" && !validDays} onClick={() => void save({ mode: choice, ...(choice === "extended" ? { days: count } : {}), note })}>Save</Button></ModalFooter>
      </ModalContent>
    </Modal>
  </>;
}
