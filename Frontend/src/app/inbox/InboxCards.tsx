"use client";

import { Button, Group, Paper, Stack, Text } from "@mantine/core";
import Link from "next/link";

import type { InboxSecret } from "@/api/secrets";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";
import { SecretTitle } from "@/components/SecretTitle";

type InboxViewProps = {
  secrets: InboxSecret[];
  onExpire: (id: string) => void;
};

export const InboxCards = ({ secrets, onExpire }: InboxViewProps) => {
  return (
    <Stack gap="sm">
      {secrets.map((secret) => (
        <Paper key={secret.id} withBorder shadow="none" p="md">
          <Stack gap="sm">
            <SecretTitle {...secret} />
            <Group justify="space-between" wrap="nowrap" gap="sm">
              <Text size="sm" truncate>
                From{" "}
                <Text span fw={500} inherit>
                  {secret.sender.displayName}
                </Text>
              </Text>
              <ExpiryCountdown
                expiresAt={secret.expiresAt}
                onExpire={() => onExpire(secret.id)}
              />
            </Group>
            <Button
              component={Link}
              href={`/s/${encodeURIComponent(secret.id)}`}
              variant="light"
              fullWidth
            >
              Open
            </Button>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
};
