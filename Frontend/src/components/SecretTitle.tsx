import { Group, Stack, Text, ThemeIcon, Tooltip } from "@mantine/core";
import { IconFile, IconLetterCase, IconLock } from "@tabler/icons-react";

import type { SecretSummary } from "@/api/secrets";
import { formatBytes } from "@/lib/format-bytes";

type SecretTitleProps = Pick<
  SecretSummary,
  "kind" | "fileName" | "sizeBytes" | "requiresPassphrase"
>;

export const SecretTitle = ({
  kind,
  fileName,
  sizeBytes,
  requiresPassphrase,
}: SecretTitleProps) => {
  const KindIcon = kind === "file" ? IconFile : IconLetterCase;
  return (
    <Group gap="sm" wrap="nowrap" miw={0}>
      <ThemeIcon variant="light" size="lg">
        <KindIcon size={20} stroke={1.5} />
      </ThemeIcon>
      <Stack gap={0} miw={0}>
        <Group gap={6} wrap="nowrap" miw={0}>
          <Text fw={500} truncate>
            {kind === "file" ? (fileName ?? "File") : "Text"}
          </Text>
          {requiresPassphrase && (
            <Tooltip label="Needs a passphrase" withArrow>
              <IconLock
                size={16}
                role="img"
                aria-label="Needs a passphrase"
                style={{ flexShrink: 0 }}
              />
            </Tooltip>
          )}
        </Group>
        <Text size="sm" c="dimmed">
          {formatBytes(sizeBytes)}
        </Text>
      </Stack>
    </Group>
  );
};
