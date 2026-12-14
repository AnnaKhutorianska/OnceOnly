"use client";

import {
  Avatar,
  Button,
  Group,
  Menu,
  Skeleton,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { IconChevronDown, IconLogout } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/auth/AuthProvider";
import { notify } from "@/lib/notify";

const AVATAR_SIZE = 34;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");

export const UserMenu = () => {
  const router = useRouter();
  const { user, status, logout } = useAuth();

  if (status === "loading") {
    return <Skeleton circle height={AVATAR_SIZE} />;
  }

  if (!user) {
    return (
      <Button component={Link} href="/login" variant="light" size="sm">
        Sign in
      </Button>
    );
  }

  const handleLogout = async () => {
    try {
      await logout();
      router.replace("/login");
    } catch {
      notify.error("Could not log out. Please try again.");
    }
  };

  return (
    <Menu position="bottom-end" width={240} withinPortal>
      <Menu.Target>
        <UnstyledButton
          aria-label={`Account menu for ${user.displayName}`}
          mih={44}
          px={4}
        >
          <Group gap="xs" wrap="nowrap">
            <Avatar size={AVATAR_SIZE} radius="xl" color="brand">
              {initials(user.displayName)}
            </Avatar>
            <Text fw={500} size="sm" maw={160} truncate visibleFrom="sm">
              {user.displayName}
            </Text>
            <IconChevronDown size={14} aria-hidden />
          </Group>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Signed in as</Menu.Label>
        <Text size="sm" px="sm" pb="xs" truncate>
          {user.email}
        </Text>
        <Menu.Divider />
        <Menu.Item
          leftSection={<IconLogout size={16} aria-hidden />}
          onClick={() => void handleLogout()}
        >
          Log out
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
