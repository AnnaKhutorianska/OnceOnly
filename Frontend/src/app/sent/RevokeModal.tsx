"use client";

import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  useMantineTheme,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { useState } from "react";

import { revokeSecret, type SentSecret } from "@/api/secrets";
import { formErrorMessage } from "@/lib/form-error";
import { notify } from "@/lib/notify";

type RevokeModalProps = {
  secret: SentSecret | null;
  onClose: () => void;
  onRevoked: () => void;
};

export const RevokeModal = ({
  secret,
  onClose,
  onRevoked,
}: RevokeModalProps) => {
  const theme = useMantineTheme();
  const isMobile = useMediaQuery(`(max-width: ${theme.breakpoints.sm})`);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The modal animates out after secret becomes null: keep showing the last one meanwhile.
  const [shown, setShown] = useState(secret);
  if (secret && secret !== shown) setShown(secret);

  const pendingCount =
    shown?.recipients.filter(({ status }) => status === "pending").length ?? 0;

  const close = () => {
    if (revoking) return;
    setError(null);
    onClose();
  };

  const revoke = async () => {
    if (!secret) return;
    setRevoking(true);
    setError(null);
    try {
      await revokeSecret(secret.id);
      notify.success("Secret revoked. Nobody can open it now.");
      onRevoked();
    } catch (revokeError) {
      setError(formErrorMessage(revokeError));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <Modal
      opened={secret !== null}
      onClose={close}
      title="Revoke this secret?"
      fullScreen={isMobile}
      centered
      closeOnClickOutside={!revoking}
      closeOnEscape={!revoking}
      withCloseButton={!revoking}
    >
      <Stack>
        <Text>
          {pendingCount === 1
            ? "1 recipient hasn't opened it yet and won't be able to."
            : `${pendingCount} recipients haven't opened it yet and won't be able to.`}{" "}
          The encrypted content is deleted right away. This can&apos;t be
          undone.
        </Text>
        {error && (
          <Alert
            color="red"
            variant="light"
            icon={<IconAlertTriangle size={18} />}
            role="alert"
          >
            {error}
          </Alert>
        )}
        <Group justify="flex-end" gap="sm" grow={isMobile}>
          <Button
            variant="default"
            onClick={close}
            disabled={revoking}
            data-autofocus
          >
            Cancel
          </Button>
          <Button
            color="red"
            leftSection={<IconTrash size={18} />}
            onClick={() => void revoke()}
            loading={revoking}
          >
            Revoke
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
