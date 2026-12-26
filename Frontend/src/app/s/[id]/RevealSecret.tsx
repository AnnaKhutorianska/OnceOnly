"use client";

import { Alert, Button, Center, Loader, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  getSecret,
  type InboxSecret,
  type RevealedSecret,
} from "@/api/secrets";
import { PageCard } from "@/components/PageCard";
import { isApiError } from "@/lib/api";
import { formErrorMessage } from "@/lib/form-error";

import { RevealedSecretView } from "./RevealedSecretView";
import { RevealPrompt } from "./RevealPrompt";
import { SecretUnavailable, type UnavailableReason } from "./SecretUnavailable";

type RevealState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "unavailable"; reason: UnavailableReason }
  | { status: "ready"; secret: InboxSecret }
  | { status: "revealed"; secret: InboxSecret; result: RevealedSecret };

export const RevealSecret = () => {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<RevealState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getSecret(id).then(
      (secret) => {
        if (active) setState({ status: "ready", secret });
      },
      (error: unknown) => {
        if (!active) return;
        setState(
          isApiError(error) && error.status === 404
            ? { status: "unavailable", reason: "not-found" }
            : { status: "error", message: formErrorMessage(error) },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  };

  switch (state.status) {
    case "loading":
      return (
        <Center py="xl">
          <Loader aria-label="Loading secret" />
        </Center>
      );
    case "error":
      return (
        <Alert
          color="red"
          variant="light"
          icon={<IconAlertTriangle size={18} />}
          title="Couldn't load this secret"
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
    case "unavailable":
      return <SecretUnavailable reason={state.reason} />;
    case "ready":
      return (
        <PageCard
          title="Someone shared a secret with you"
          description="You can open it once. After that it's gone for you."
        >
          <RevealPrompt
            secret={state.secret}
            onRevealed={(result) =>
              setState({ status: "revealed", secret: state.secret, result })
            }
            onUnavailable={(reason) =>
              setState({ status: "unavailable", reason })
            }
          />
        </PageCard>
      );
    case "revealed":
      return (
        <PageCard title="Your secret">
          <RevealedSecretView result={state.result} />
        </PageCard>
      );
  }
};
