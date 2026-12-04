"use client";

import { Anchor, AppShell, Box, Container, Group } from "@mantine/core";
import Link from "next/link";

import { ThemeToggle } from "@/components/ThemeToggle";

import { NavLinks } from "./NavLinks";

export const AppLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <AppShell header={{ height: 60 }} padding="md">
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
              >
                OnceOnly
              </Anchor>
              <Box visibleFrom="sm">
                <NavLinks />
              </Box>
            </Group>

            <Group gap="sm" wrap="nowrap">
              <Box data-slot="user-menu" />
              <ThemeToggle />
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="md">{children}</Container>
      </AppShell.Main>
    </AppShell>
  );
};
