"use client";

import { Button, Group, NavLink, Stack } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";

import { navLinks } from "./nav-config";

type ActivePathRender = (activePath: string | null) => ReactNode;

const isActive = (href: string, activePath: string | null) =>
  activePath === href || !!activePath?.startsWith(`${href}/`);

const CurrentPath = ({ render }: { render: ActivePathRender }) => {
  return render(usePathname());
};

// usePathname suspends under cacheComponents on routes with unknown dynamic params (e.g. /s/[token]).
const WithActivePath = ({ render }: { render: ActivePathRender }) => {
  return (
    <Suspense fallback={render(null)}>
      <CurrentPath render={render} />
    </Suspense>
  );
};

export const NavLinks = () => {
  return (
    <WithActivePath
      render={(activePath) => (
        <Group component="nav" aria-label="Main" gap={4}>
          {navLinks.map(({ href, label }) => {
            const active = isActive(href, activePath);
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
      )}
    />
  );
};

export const MobileNavLinks = ({ onNavigate }: { onNavigate: () => void }) => {
  return (
    <WithActivePath
      render={(activePath) => (
        <Stack component="nav" aria-label="Main" gap={4}>
          {navLinks.map(({ href, label }) => {
            const active = isActive(href, activePath);
            return (
              <NavLink
                key={href}
                component={Link}
                href={href}
                label={label}
                active={active}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                mih={44}
                fz="md"
              />
            );
          })}
        </Stack>
      )}
    />
  );
};

const RouteChangeListener = ({ onChange }: { onChange: () => void }) => {
  const pathname = usePathname();
  useEffect(() => {
    onChange();
  }, [pathname, onChange]);
  return null;
};

export const OnRouteChange = ({ onChange }: { onChange: () => void }) => {
  return (
    <Suspense fallback={null}>
      <RouteChangeListener onChange={onChange} />
    </Suspense>
  );
};
