"use client";

import { Text } from "@mantine/core";

import type { SentSecret } from "@/api/secrets";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";

import { hasPendingRecipients } from "./sent-status";

type SentExpiryProps = {
  secret: SentSecret;
  onExpire: () => void;
};

export const SentExpiry = ({ secret, onExpire }: SentExpiryProps) => {
  if (hasPendingRecipients(secret)) {
    return <ExpiryCountdown expiresAt={secret.expiresAt} onExpire={onExpire} />;
  }
  return (
    <Text size="sm" c="dimmed">
      {secret.recipients.every(({ status }) => status === "read")
        ? "All read"
        : "Closed"}
    </Text>
  );
};
