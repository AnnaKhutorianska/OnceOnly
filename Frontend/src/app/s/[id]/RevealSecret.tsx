"use client";

import { Alert, Center, Loader } from "@mantine/core";
import { IconCircleCheck } from "@tabler/icons-react";
import { useParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";

import {
  getSecret,
  type InboxSecret,
  type RevealedSecret,
} from "@/api/secrets";
import { LoadError } from "@/components/LoadError";
import { PageCard } from "@/components/PageCard";
import { isApiError } from "@/lib/api";
import { formErrorMessage } from "@/lib/form-error";
import { saveFile } from "@/lib/save-file";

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
        setState((current) => {
          if (!isApiError(error) || error.status !== 404) {
            return { status: "error", message: formErrorMessage(error) };
          }
          return current.status === "unavailable"
            ? current
            : { status: "unavailable", reason: "not-found" };
        });
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  // Next keeps a page mounted but hidden after navigation, so Back would show the secret again.
  useLayoutEffect(
    () => () =>
      setState((current) =>
        current.status === "revealed"
          ? { status: "unavailable", reason: "gone" }
          : current,
      ),
    [],
  );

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
        <LoadError
          title="Couldn't load this secret"
          message={state.message}
          onRetry={retry}
        />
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
            onRevealed={(result) => {
              if (result.kind === "file") saveFile(result);
              setState({ status: "revealed", secret: state.secret, result });
            }}
            onUnavailable={(reason) =>
              setState({ status: "unavailable", reason })
            }
          />
        </PageCard>
      );
    case "revealed":
      return (
        <PageCard title="Your secret">
          <Alert
            color="teal"
            variant="light"
            icon={<IconCircleCheck size={18} />}
            title="Removed from your inbox"
          >
            This was your only view. Copy or save it now: once you leave this
            page, it&apos;s gone.
          </Alert>
          <RevealedSecretView result={state.result} />
        </PageCard>
      );
  }
};
