"use client";

import { Button, Group } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { navLinks } from "./nav-config";

const NavLinksList = ({ activePath }: { activePath: string | null }) => {
  return (
    <Group component="nav" aria-label="Main" gap={4}>
      {navLinks.map(({ href, label }) => {
        const active =
          activePath === href || !!activePath?.startsWith(`${href}/`);
        return (
          <Button
            key={href}
            component={Link}
            href={href}
            size="sm"
            variant={active ? "light" : "subtle"}
            color={active ? undefined : "gray"}
            aria-current={active ? "page" : undefined}
          >
            {label}
          </Button>
        );
      })}
    </Group>
  );
};

const ActiveNavLinks = () => {
  return <NavLinksList activePath={usePathname()} />;
};

export const NavLinks = () => {
  return (
    <Suspense fallback={<NavLinksList activePath={null} />}>
      <ActiveNavLinks />
    </Suspense>
  );
};
