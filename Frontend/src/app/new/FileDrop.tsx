"use client";

import { ActionIcon, Group, Input, Paper, Stack, Text } from "@mantine/core";
import { Dropzone, type FileRejection } from "@mantine/dropzone";
import { useMediaQuery } from "@mantine/hooks";
import { IconFile, IconUpload, IconX } from "@tabler/icons-react";
import { useId, useState } from "react";

import { formatBytes } from "@/lib/format-bytes";

import { FILE_MAX_BYTES, FILE_MAX_MB, isAllowedFileType } from "./limits";

const FILE_TYPES_HINT =
  "PDF, images, Office documents, text, keys and certificates";

const rejectionMessage = ([rejection]: FileRejection[]) => {
  switch (rejection?.errors[0]?.code) {
    case "file-too-large":
      return `The file can be at most ${FILE_MAX_MB} MB`;
    case "file-invalid-type":
      return "This file type can't be shared";
    case "too-many-files":
      return "Choose one file";
    default:
      return "This file can't be used";
  }
};

type FileDropProps = {
  value: File | null;
  onChange: (file: File | null) => void;
  error?: string;
};

export const FileDrop = ({ value, onChange, error }: FileDropProps) => {
  const [rejectError, setRejectError] = useState<string | null>(null);
  const isTouch = useMediaQuery("(pointer: coarse)");
  const wrapperId = useId();
  const hintId = `${wrapperId}-hint`;
  const shownError = rejectError ?? error;

  return (
    <Input.Wrapper
      id={wrapperId}
      size="md"
      label="File"
      labelElement="div"
      description={`${FILE_TYPES_HINT}, up to ${FILE_MAX_MB} MB.`}
      error={shownError}
    >
      {value ? (
        <Paper withBorder shadow="none" p="sm" mt={5}>
          <Group wrap="nowrap" gap="sm">
            <IconFile size={24} stroke={1.5} />
            <Stack gap={0} flex={1} miw={0}>
              <Text fw={500} truncate>
                {value.name}
              </Text>
              <Text size="sm" c="dimmed">
                {formatBytes(value.size)}
              </Text>
            </Stack>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Remove ${value.name}`}
              onClick={() => onChange(null)}
            >
              <IconX size={18} />
            </ActionIcon>
          </Group>
        </Paper>
      ) : (
        <Dropzone
          mt={5}
          multiple={false}
          maxSize={FILE_MAX_BYTES}
          validator={(file) =>
            isAllowedFileType(file)
              ? null
              : { code: "file-invalid-type", message: "Not allowed" }
          }
          onDrop={([file]) => {
            setRejectError(null);
            if (file) onChange(file);
          }}
          onReject={(rejections) =>
            setRejectError(rejectionMessage(rejections))
          }
          // react-dropzone marks its focusable root as presentation; screen readers need a button.
          role="button"
          aria-labelledby={hintId}
          aria-describedby={`${wrapperId}-description${shownError ? ` ${wrapperId}-error` : ""}`}
          style={
            shownError
              ? { borderColor: "var(--mantine-color-error)" }
              : undefined
          }
        >
          <Stack
            align="center"
            gap={4}
            py="lg"
            style={{ pointerEvents: "none" }}
          >
            <Dropzone.Accept>
              <IconUpload size={36} stroke={1.5} />
            </Dropzone.Accept>
            <Dropzone.Reject>
              <IconX size={36} stroke={1.5} />
            </Dropzone.Reject>
            <Dropzone.Idle>
              <IconFile size={36} stroke={1.5} />
            </Dropzone.Idle>
            <Text id={hintId} fw={500} ta="center">
              {isTouch
                ? "Tap to choose a file"
                : "Drag a file here or click to choose"}
            </Text>
          </Stack>
        </Dropzone>
      )}
    </Input.Wrapper>
  );
};
