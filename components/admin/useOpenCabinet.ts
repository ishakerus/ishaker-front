import { useToast } from "@chakra-ui/react";
import { useState } from "react";

/** Opens the portal of the machine's client as that client, on the machine page. */
export function useOpenCabinet() {
  const toast = useToast();
  const [opening, setOpening] = useState<string | null>(null);
  const openCabinet = async (machineId: string | number) => {
    setOpening(String(machineId));
    try {
      const response = await fetch(`/api/admin/machines/${machineId}/cabinet`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to open the client cabinet.");
      window.location.href = payload.redirect;
    } catch (error) {
      toast({ title: (error as Error).message, status: "error", duration: 6000, isClosable: true });
      setOpening(null);
    }
  };
  return { opening, openCabinet };
}
