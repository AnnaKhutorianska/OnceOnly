"use client";

import { Button, Code, Group, Text } from "@mantine/core";
import { IconDownload, IconFile } from "@tabler/icons-react";

import type { RevealedSecret } from "@/api/secrets";

const saveFile = ({ blob, fileName }: { blob: Blob; fileName: string }) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

export const RevealedSecretView = ({ result }: { result: RevealedSecret }) => {
  if (result.kind === "text") {
    return (
      <Code block style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {result.text}
      </Code>
    );
  }

  return (
    <Group justify="space-between" wrap="nowrap" gap="sm">
      <Group gap="sm" wrap="nowrap" miw={0}>
        <IconFile size={24} stroke={1.5} />
        <Text fw={500} truncate>
          {result.fileName}
        </Text>
      </Group>
      <Button
        leftSection={<IconDownload size={18} />}
        onClick={() => saveFile(result)}
      >
        Save file
      </Button>
    </Group>
  );
};
