"use client";

import { Anchor, AppShell, Box, Burger, Container, Group } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import Link from "next/link";

import { ThemeToggle } from "@/components/ThemeToggle";

import { MobileNavLinks, NavLinks, OnRouteChange } from "./NavLinks";
import { UserMenu } from "./UserMenu";

export const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const [navOpened, { toggle: toggleNav, close: closeNav }] = useDisclosure();

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: 300,
        breakpoint: "sm",
        collapsed: { mobile: !navOpened, desktop: true },
      }}
      padding="md"
    >
      <OnRouteChange onChange={closeNav} />

      <AppShell.Header>
        <Container size="md" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="xl" wrap="nowrap">
              <Anchor
                component={Link}
                href="/"
                underline="never"
                c="inherit"
                fw={700}
                fz="lg"
                onClick={closeNav}
              >
                OnceOnly
              </Anchor>
              <Box visibleFrom="sm">
                <NavLinks />
              </Box>
            </Group>

            <Group gap="sm" wrap="nowrap">
              <UserMenu />
              <ThemeToggle />
              <Burger
                opened={navOpened}
                onClick={toggleNav}
                hiddenFrom="sm"
                size="sm"
                aria-label={navOpened ? "Close navigation" : "Open navigation"}
              />
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Navbar p="md" hiddenFrom="sm">
        <MobileNavLinks onNavigate={closeNav} />
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="md">{children}</Container>
      </AppShell.Main>
    </AppShell>
  );
};
