import {
  Box,
  Badge,
  Button,
  Flex,
  Heading,
  HStack,
  IconButton,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Text,
} from "@chakra-ui/react";
import { FiMenu, FiPower } from "react-icons/fi";
import Link from "next/link";
import { useEffect, useState } from "react";

const adminLinks = [
  ["/admin/dashboard", "Clients"],
  ["/admin/subscriptions", "Subscriptions"],
  ["/admin/tickets", "Tickets"],
  ["/admin/patches", "Patches"],
  ["/admin/currencies", "Currencies"],
  ["/admin/presets", "Presets"],
  ["/admin/languages", "Languages"],
  ["/admin/translations", "Translations"],
  ["/admin/translation-sets", "Text packs"],
  ["/admin/voice-clips", "Voice clips"],
];

export function AdminHeader({ title = "Client machines" }: { title?: string }) {
  const [unresolvedTickets, setUnresolvedTickets] = useState(0);
  const [subscriptionAlerts, setSubscriptionAlerts] = useState(0);
  const badges: Record<string, number> = { "/admin/tickets": unresolvedTickets, "/admin/subscriptions": subscriptionAlerts };

  useEffect(() => {
    const loadTicketCount = async () => {
      const response = await fetch("/api/admin/tickets/count", {
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (response.ok) setUnresolvedTickets(Number(payload?.count || 0));
    };
    const refresh = () => void loadTicketCount();

    void loadTicketCount();
    window.addEventListener("focus", refresh);
    window.addEventListener("tickets-updated", refresh);
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("tickets-updated", refresh);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const refresh = async () => {
      const response = await fetch("/api/admin/subscriptions/overview?count=1", { cache: "no-store" }).catch(() => null);
      const payload = await response?.json().catch(() => null);
      if (response?.ok) setSubscriptionAlerts(Number(payload?.count || 0));
    };
    void refresh();
    window.addEventListener("subscriptions-updated", refresh);
    const interval = window.setInterval(refresh, 300_000);
    return () => { window.removeEventListener("subscriptions-updated", refresh); window.clearInterval(interval); };
  }, []);

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/login";
  };

  return (
    <Box
      borderBottom="1px solid"
      borderColor="whiteAlpha.100"
      bg="rgba(20,19,19,0.86)"
      position="sticky"
      top={0}
      zIndex={2}
    >
      <Flex
        maxW="1600px"
        mx="auto"
        px={{ base: 3, md: 6 }}
        py={{ base: 3, md: 4 }}
        align="center"
        justify="space-between"
        gap={4}
      >
        <Box minW="0" maxW={{ lg: "40%" }} flexShrink={{ lg: 0 }}>
          <Text
            fontSize={{ base: "xs", md: "sm" }}
            color="acid.300"
            fontWeight="700"
          >
            iShaker Admin
          </Text>
          <Heading
            as="h1"
            color="bg.50"
            fontSize={{ base: "20px", md: "34px" }}
            lineHeight="1.1"
            my={0}
            noOfLines={1}
          >
            {title}
          </Heading>
        </Box>

        <HStack
          display={{ base: "none", lg: "flex" }}
          flexWrap="wrap"
          justify="flex-end"
        >
          {adminLinks.map(([href, label]) => (
            <Button key={href} as={Link} href={href} size="sm" variant="ghost">
              {label}
              {badges[href] > 0 ? (
                <Badge
                  ml="2"
                  colorScheme="red"
                  borderRadius="full"
                  minW="5"
                  textAlign="center"
                >
                  {badges[href]}
                </Badge>
              ) : null}
            </Button>
          ))}
          <Button
            leftIcon={<FiPower />}
            onClick={logout}
            variant="outline"
            borderColor="whiteAlpha.200"
            color="bg.100"
            borderRadius="8px"
            _hover={{ bg: "whiteAlpha.100" }}
          >
            Logout
          </Button>
        </HStack>

        <Menu placement="bottom-end">
          <MenuButton
            display={{ base: "inline-flex", lg: "none" }}
            as={IconButton}
            aria-label="Open admin navigation"
            icon={<FiMenu />}
            variant="outline"
            borderColor="whiteAlpha.300"
            color="bg.100"
            borderRadius="10px"
          />
          <MenuList
            bg="bg.800"
            borderColor="whiteAlpha.200"
            boxShadow="xl"
            py="2"
          >
            {adminLinks.map(([href, label]) => (
              <MenuItem
                key={href}
                as={Link}
                href={href}
                bg="bg.800"
                color="bg.100"
                minH="44px"
                _hover={{ bg: "whiteAlpha.100" }}
                _focus={{ bg: "whiteAlpha.100" }}
              >
                {label}
                {badges[href] > 0 ? (
                  <Badge ml="auto" colorScheme="red" borderRadius="full">
                    {badges[href]}
                  </Badge>
                ) : null}
              </MenuItem>
            ))}
            <MenuDivider borderColor="whiteAlpha.200" />
            <MenuItem
              icon={<FiPower />}
              onClick={logout}
              bg="bg.800"
              color="red.200"
              minH="44px"
              _hover={{ bg: "whiteAlpha.100" }}
              _focus={{ bg: "whiteAlpha.100" }}
            >
              Logout
            </MenuItem>
          </MenuList>
        </Menu>
      </Flex>
    </Box>
  );
}
