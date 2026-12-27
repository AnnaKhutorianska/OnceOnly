import { Button, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import {
  IconClockX,
  IconFlame,
  IconLockX,
  IconShieldX,
} from "@tabler/icons-react";
import Link from "next/link";

import { PageCard } from "@/components/PageCard";

export type UnavailableReason = "not-found" | "gone" | "expired" | "locked";

const content = {
  "not-found": {
    Icon: IconLockX,
    title: "This secret isn't available",
    text: "It may have been opened already, expired, or been sent to someone else.",
  },
  gone: {
    Icon: IconFlame,
    title: "This secret is gone",
    text: "You've already opened it, or it expired. Each secret opens only once.",
  },
  expired: {
    Icon: IconClockX,
    title: "This secret has expired",
    text: "It expired before you opened it. Ask the sender to share it again.",
  },
  locked: {
    Icon: IconShieldX,
    title: "This secret is locked",
    text: "Too many wrong passphrases. It's no longer available to you. Ask the sender to share it again.",
  },
} satisfies Record<UnavailableReason, object>;

export const SecretUnavailable = ({
  reason,
}: {
  reason: UnavailableReason;
}) => {
  const { Icon, title, text } = content[reason];
  return (
    <PageCard title="Secret">
      <Stack align="center" gap="xs" py="lg" ta="center">
        <ThemeIcon variant="light" color="gray" size={56} radius="xl">
          <Icon size={28} stroke={1.5} />
        </ThemeIcon>
        <Title order={4}>{title}</Title>
        <Text c="dimmed" maw={380}>
          {text}
        </Text>
        <Button
          component={Link}
          href="/inbox"
          variant="light"
          mt="sm"
          w={{ base: "100%", sm: "auto" }}
        >
          Back to inbox
        </Button>
      </Stack>
    </PageCard>
  );
};
