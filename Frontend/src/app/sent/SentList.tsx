"use client";

import {
  Box,
  Button,
  Center,
  Loader,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconPlus, IconSend } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { getSent, type SentSecret } from "@/api/secrets";
import { LoadError } from "@/components/LoadError";
import { formErrorMessage } from "@/lib/form-error";

import { RevokeModal } from "./RevokeModal";
import { SentCards } from "./SentCards";
import { SentTable } from "./SentTable";

type SentState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; secrets: SentSecret[] };

const expirePending = (secret: SentSecret): SentSecret => ({
  ...secret,
  recipients: secret.recipients.map((recipient) =>
    recipient.status === "pending"
      ? { ...recipient, status: "expired" }
      : recipient,
  ),
});

const EmptySent = () => (
  <Stack align="center" gap="xs" py="xl" ta="center">
    <ThemeIcon variant="light" size={56} radius="xl">
      <IconSend size={28} stroke={1.5} />
    </ThemeIcon>
    <Title order={4}>Nothing sent yet</Title>
    <Text c="dimmed" maw={360}>
      Secrets you share show up here, with who has opened them.
    </Text>
    <Button
      component={Link}
      href="/new"
      leftSection={<IconPlus size={18} />}
      mt="sm"
      w={{ base: "100%", sm: "auto" }}
    >
      New secret
    </Button>
  </Stack>
);

export const SentList = () => {
  const [state, setState] = useState<SentState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [revoking, setRevoking] = useState<SentSecret | null>(null);

  useEffect(() => {
    let active = true;
    getSent().then(
      (secrets) => {
        if (active) setState({ status: "ready", secrets });
      },
      (error: unknown) => {
        if (active) {
          setState({ status: "error", message: formErrorMessage(error) });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  };

  const markExpired = (id: string) =>
    setState((current) =>
      current.status === "ready"
        ? {
            ...current,
            secrets: current.secrets.map((secret) =>
              secret.id === id ? expirePending(secret) : secret,
            ),
          }
        : current,
    );

  const finishRevoke = () => {
    if (revoking) markExpired(revoking.id);
    setRevoking(null);
    setAttempt((count) => count + 1);
  };

  if (state.status === "loading") {
    return (
      <Center py="xl">
        <Loader aria-label="Loading sent secrets" />
      </Center>
    );
  }

  if (state.status === "error") {
    return (
      <LoadError
        title="Couldn't load your sent secrets"
        message={state.message}
        onRetry={retry}
      />
    );
  }

  if (state.secrets.length === 0) return <EmptySent />;

  return (
    <>
      <Box visibleFrom="sm">
        <SentTable
          secrets={state.secrets}
          onExpire={markExpired}
          onRevoke={setRevoking}
        />
      </Box>
      <Box hiddenFrom="sm">
        <SentCards
          secrets={state.secrets}
          onExpire={markExpired}
          onRevoke={setRevoking}
        />
      </Box>
      <RevokeModal
        secret={revoking}
        onClose={() => setRevoking(null)}
        onRevoked={finishRevoke}
      />
    </>
  );
};
