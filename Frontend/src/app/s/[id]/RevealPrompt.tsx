"use client";

import {
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  useMantineTheme,
} from "@mantine/core";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import { IconAlertTriangle, IconEye, IconLock } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";

import {
  revealSecret,
  type InboxSecret,
  type RevealedSecret,
} from "@/api/secrets";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";
import { SecretTitle } from "@/components/SecretTitle";
import { isApiError } from "@/lib/api";
import { formErrorMessage } from "@/lib/form-error";
import { formatDateTime } from "@/lib/format-date";

import type { UnavailableReason } from "./SecretUnavailable";

const unavailableReasonFor = (error: unknown): UnavailableReason | null => {
  if (!isApiError(error)) return null;
  if (error.status === 404) return "not-found";
  if (error.status === 410) return "gone";
  return null;
};

const Detail = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <Stack gap={2} miw={0}>
    <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
      {label}
    </Text>
    {children}
  </Stack>
);

type RevealPromptProps = {
  secret: InboxSecret;
  onRevealed: (result: RevealedSecret) => void;
  onUnavailable: (reason: UnavailableReason) => void;
};

export const RevealPrompt = ({
  secret,
  onRevealed,
  onUnavailable,
}: RevealPromptProps) => {
  const theme = useMantineTheme();
  const isMobile = useMediaQuery(`(max-width: ${theme.breakpoints.sm})`);
  const [confirmOpened, confirm] = useDisclosure(false);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);

  const reveal = async () => {
    setRevealing(true);
    setRevealError(null);
    try {
      onRevealed(await revealSecret(secret));
    } catch (error) {
      const reason = unavailableReasonFor(error);
      if (reason) {
        onUnavailable(reason);
      } else {
        setRevealError(formErrorMessage(error));
      }
    } finally {
      setRevealing(false);
    }
  };

  const closeConfirm = () => {
    if (revealing) return;
    setRevealError(null);
    confirm.close();
  };

  return (
    <Stack gap="lg">
      <Paper withBorder shadow="none" p="md">
        <Stack gap="md">
          <SecretTitle {...secret} />
          <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="md">
            <Detail label="From">
              <Text truncate>{secret.sender.displayName}</Text>
              <Text size="sm" c="dimmed" truncate>
                {secret.sender.email}
              </Text>
            </Detail>
            <Detail label="Sent">
              <Text size="sm">{formatDateTime(secret.sentAt)}</Text>
            </Detail>
            <Detail label="Expires">
              <ExpiryCountdown
                expiresAt={secret.expiresAt}
                onExpire={() => onUnavailable("expired")}
              />
            </Detail>
          </SimpleGrid>
        </Stack>
      </Paper>

      {secret.requiresPassphrase && (
        <Alert variant="light" icon={<IconLock size={18} />}>
          The sender protected this secret with a passphrase.
        </Alert>
      )}

      <Button
        leftSection={<IconEye size={18} />}
        onClick={confirm.open}
        w={{ base: "100%", sm: "auto" }}
        style={{ alignSelf: "flex-start" }}
      >
        Reveal — this is your only view
      </Button>

      <Modal
        opened={confirmOpened}
        onClose={closeConfirm}
        title="Reveal this secret?"
        fullScreen={isMobile}
        centered
        closeOnClickOutside={!revealing}
        closeOnEscape={!revealing}
        withCloseButton={!revealing}
      >
        <Stack>
          <Text>
            You can see it only once. When you reveal it, it&apos;s removed from
            your inbox and can&apos;t be opened again.
          </Text>
          <Text c="dimmed" size="sm">
            Make sure you&apos;re ready to copy or save it.
          </Text>
          {revealError && (
            <Alert
              color="red"
              variant="light"
              icon={<IconAlertTriangle size={18} />}
              role="alert"
            >
              {revealError}
            </Alert>
          )}
          <Group justify="flex-end" gap="sm" grow={isMobile}>
            <Button
              variant="default"
              onClick={closeConfirm}
              disabled={revealing}
              data-autofocus
            >
              Cancel
            </Button>
            <Button
              leftSection={<IconEye size={18} />}
              onClick={() => void reveal()}
              loading={revealing}
            >
              Reveal now
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
};
