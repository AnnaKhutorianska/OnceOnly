"use client";

import {
  Alert,
  Box,
  Button,
  Center,
  Loader,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconAlertTriangle, IconInbox } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { getInbox, type InboxSecret } from "@/api/secrets";
import { formErrorMessage } from "@/lib/form-error";

import { InboxCards } from "./InboxCards";
import { InboxTable } from "./InboxTable";

type InboxState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; secrets: InboxSecret[] };

const EmptyInbox = () => (
  <Stack align="center" gap="xs" py="xl" ta="center">
    <ThemeIcon variant="light" size={56} radius="xl">
      <IconInbox size={28} stroke={1.5} />
    </ThemeIcon>
    <Title order={4}>Your inbox is empty</Title>
    <Text c="dimmed" maw={360}>
      When someone shares a secret with you, it shows up here.
    </Text>
  </Stack>
);

export const InboxList = () => {
  const [state, setState] = useState<InboxState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getInbox().then(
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

  const removeExpired = (id: string) =>
    setState((current) =>
      current.status === "ready"
        ? {
            ...current,
            secrets: current.secrets.filter((secret) => secret.id !== id),
          }
        : current,
    );

  if (state.status === "loading") {
    return (
      <Center py="xl">
        <Loader aria-label="Loading inbox" />
      </Center>
    );
  }

  if (state.status === "error") {
    return (
      <Alert
        color="red"
        variant="light"
        icon={<IconAlertTriangle size={18} />}
        title="Couldn't load your inbox"
        role="alert"
      >
        <Stack gap="sm" align="flex-start">
          <Text size="sm">{state.message}</Text>
          <Button size="xs" variant="light" color="red" onClick={retry}>
            Try again
          </Button>
        </Stack>
      </Alert>
    );
  }

  if (state.secrets.length === 0) return <EmptyInbox />;

  return (
    <>
      <Box visibleFrom="sm">
        <InboxTable secrets={state.secrets} onExpire={removeExpired} />
      </Box>
      <Box hiddenFrom="sm">
        <InboxCards secrets={state.secrets} onExpire={removeExpired} />
      </Box>
    </>
  );
};
