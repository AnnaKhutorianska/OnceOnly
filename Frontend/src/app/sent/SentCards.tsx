"use client";

import {
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { useId, useState } from "react";

import type { RecipientStatus, SentSecret } from "@/api/secrets";
import { SecretTitle } from "@/components/SecretTitle";
import { formatDateTime } from "@/lib/format-date";

import { RecipientList } from "./RecipientList";
import { hasPendingRecipients } from "./sent-status";
import { SentExpiry } from "./SentExpiry";

const STATUS_ORDER: RecipientStatus[] = ["pending", "read", "expired"];

const statusSummary = (recipients: SentSecret["recipients"]) =>
  STATUS_ORDER.map((status) => ({
    status,
    count: recipients.filter((recipient) => recipient.status === status).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }) => `${count} ${status}`)
    .join(" · ");

type SentCardProps = {
  secret: SentSecret;
  onExpire: () => void;
  onRevoke: () => void;
};

const SentCard = ({ secret, onExpire, onRevoke }: SentCardProps) => {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const count = secret.recipients.length;

  return (
    <Paper withBorder shadow="none" p="md">
      <Stack gap="sm">
        <SecretTitle {...secret} />
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Text size="sm" c="dimmed" truncate>
            Sent {formatDateTime(secret.sentAt)}
          </Text>
          <SentExpiry secret={secret} onExpire={onExpire} />
        </Group>
        <UnstyledButton
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls={listId}
          mih={44}
        >
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Stack gap={0} miw={0}>
              <Text size="sm" fw={500}>
                {count} {count === 1 ? "recipient" : "recipients"}
              </Text>
              <Text size="xs" c="dimmed" truncate>
                {statusSummary(secret.recipients)}
              </Text>
            </Stack>
            <IconChevronDown
              size={18}
              style={{
                flexShrink: 0,
                transform: expanded ? "rotate(180deg)" : undefined,
                transition: "transform 150ms ease",
              }}
            />
          </Group>
        </UnstyledButton>
        <Collapse expanded={expanded} id={listId}>
          <RecipientList recipients={secret.recipients} />
        </Collapse>
        {hasPendingRecipients(secret) && (
          <Button variant="light" color="red" fullWidth onClick={onRevoke}>
            Revoke
          </Button>
        )}
      </Stack>
    </Paper>
  );
};

type SentViewProps = {
  secrets: SentSecret[];
  onExpire: (id: string) => void;
  onRevoke: (secret: SentSecret) => void;
};

export const SentCards = ({ secrets, onExpire, onRevoke }: SentViewProps) => {
  return (
    <Stack gap="sm">
      {secrets.map((secret) => (
        <SentCard
          key={secret.id}
          secret={secret}
          onExpire={() => onExpire(secret.id)}
          onRevoke={() => onRevoke(secret)}
        />
      ))}
    </Stack>
  );
};
