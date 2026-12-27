"use client";

import { Button, Group, Paper, Stack, Text, ThemeIcon } from "@mantine/core";
import { IconDownload, IconFile } from "@tabler/icons-react";

import type { DownloadedFile } from "@/lib/api";
import { formatBytes } from "@/lib/format-bytes";
import { saveFile } from "@/lib/save-file";

export const RevealedFile = ({ file }: { file: DownloadedFile }) => {
  return (
    <Stack gap="md">
      <Paper withBorder shadow="none" p="md">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" size="lg">
            <IconFile size={20} stroke={1.5} />
          </ThemeIcon>
          <Stack gap={0} miw={0}>
            <Text fw={500} truncate>
              {file.fileName}
            </Text>
            <Text size="sm" c="dimmed">
              {formatBytes(file.blob.size)}
            </Text>
          </Stack>
        </Group>
      </Paper>
      <Text size="sm" c="dimmed">
        Your download has started. If it didn&apos;t, or you need another copy,
        download it again before you leave this page.
      </Text>
      <Button
        variant="light"
        leftSection={<IconDownload size={18} />}
        onClick={() => saveFile(file)}
        w={{ base: "100%", sm: "auto" }}
        style={{ alignSelf: "flex-start" }}
      >
        Download again
      </Button>
    </Stack>
  );
};
