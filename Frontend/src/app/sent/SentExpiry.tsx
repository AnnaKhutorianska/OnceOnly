"use client";

import { Text } from "@mantine/core";

import type { SentSecret } from "@/api/secrets";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";

type SentExpiryProps = {
  secret: SentSecret;
  onExpire: () => void;
};

export const SentExpiry = ({ secret, onExpire }: SentExpiryProps) => {
  const { recipients } = secret;
  if (recipients.some(({ status }) => status === "pending")) {
    return <ExpiryCountdown expiresAt={secret.expiresAt} onExpire={onExpire} />;
  }
  return (
    <Text size="sm" c="dimmed">
      {recipients.every(({ status }) => status === "read")
        ? "All read"
        : "Closed"}
    </Text>
  );
};
