"use client";

import {
  Alert,
  Button,
  Input,
  PasswordInput,
  SegmentedControl,
  Stack,
  Tabs,
  Textarea,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconFile,
  IconLetterCase,
  IconSend,
} from "@tabler/icons-react";
import { useFormik } from "formik";
import { useRouter } from "next/navigation";
import { useId } from "react";
import * as Yup from "yup";

import { createSecret, type SecretKind, type UserSummary } from "@/api/secrets";
import { formErrorMessage } from "@/lib/form-error";
import { notify } from "@/lib/notify";

import { FileDrop } from "./FileDrop";
import {
  FILE_MAX_BYTES,
  FILE_MAX_MB,
  isAllowedFileType,
  PASSPHRASE_MAX_LENGTH,
  PASSPHRASE_MIN_LENGTH,
  TEXT_MAX_BYTES,
} from "./limits";
import { RecipientsPicker } from "./RecipientsPicker";

const TTL_OPTIONS = [
  { label: "1 hour", value: "60" },
  { label: "24 hours", value: "1440" },
  { label: "7 days", value: "10080" },
];

type NewSecretValues = {
  recipients: UserSummary[];
  kind: SecretKind;
  text: string;
  file: File | null;
  ttlMinutes: string;
  passphrase: string;
};

const schema = Yup.object({
  recipients: Yup.array().min(1, "Add at least one recipient"),
  kind: Yup.string().oneOf(["text", "file"]),
  text: Yup.string().when("kind", {
    is: "text",
    then: (text) =>
      text
        .test("not-blank", "Enter the secret text", (value = "") =>
          Boolean(value.trim()),
        )
        .test(
          "max-bytes",
          `The secret text can be at most ${TEXT_MAX_BYTES / 1024} KB`,
          (value = "") =>
            new TextEncoder().encode(value).length <= TEXT_MAX_BYTES,
        ),
  }),
  file: Yup.mixed<File>()
    .nullable()
    .when("kind", {
      is: "file",
      then: (file) =>
        file
          .test("required", "Choose a file", (value) => value instanceof File)
          .test(
            "not-empty",
            "The file is empty",
            (value) => !(value instanceof File) || value.size > 0,
          )
          .test(
            "max-size",
            `The file can be at most ${FILE_MAX_MB} MB`,
            (value) => !(value instanceof File) || value.size <= FILE_MAX_BYTES,
          )
          .test(
            "type",
            "This file type can't be shared",
            (value) => !(value instanceof File) || isAllowedFileType(value),
          ),
    }),
  passphrase: Yup.string()
    .min(
      PASSPHRASE_MIN_LENGTH,
      `The passphrase needs at least ${PASSPHRASE_MIN_LENGTH} characters`,
    )
    .max(
      PASSPHRASE_MAX_LENGTH,
      `The passphrase can be at most ${PASSPHRASE_MAX_LENGTH} characters`,
    ),
});

export const NewSecretForm = () => {
  const router = useRouter();
  const ttlLabelId = useId();

  const form = useFormik<NewSecretValues>({
    initialValues: {
      recipients: [],
      kind: "text",
      text: "",
      file: null,
      ttlMinutes: "1440",
      passphrase: "",
    },
    validationSchema: schema,
    onSubmit: async (
      { recipients, kind, text, file, ttlMinutes, passphrase },
      { setStatus },
    ) => {
      setStatus(undefined);
      try {
        const options = {
          recipientIds: recipients.map(({ id }) => id),
          ttlMinutes: Number(ttlMinutes),
          passphrase: passphrase || undefined,
        };
        // Text is sent exactly as typed: whitespace can be part of a secret.
        await createSecret(
          kind === "file" && file ? { ...options, file } : { ...options, text },
        );
        notify.success(
          recipients.length === 1
            ? `Secret sent to ${recipients[0]!.displayName}.`
            : `Secret sent to ${recipients.length} people.`,
        );
        router.push("/sent");
      } catch (error) {
        setStatus(formErrorMessage(error));
      }
    },
  });

  const recipientsError =
    form.submitCount > 0 && typeof form.errors.recipients === "string"
      ? form.errors.recipients
      : undefined;

  return (
    <form onSubmit={form.handleSubmit} noValidate>
      <Stack>
        {typeof form.status === "string" && (
          <Alert
            color="red"
            variant="light"
            icon={<IconAlertTriangle size={18} />}
            role="alert"
          >
            {form.status}
          </Alert>
        )}
        <RecipientsPicker
          value={form.values.recipients}
          onChange={(recipients) =>
            form.setFieldValue("recipients", recipients)
          }
          error={recipientsError}
        />
        <Tabs
          styles={{
            tab: { justifyContent: "center" },
            tabLabel: { flex: "none" },
          }}
          value={form.values.kind}
          onChange={(kind) =>
            form.setFieldValue("kind", kind === "file" ? "file" : "text")
          }
        >
          <Tabs.List grow>
            <Tabs.Tab value="text" leftSection={<IconLetterCase size={18} />}>
              Text
            </Tabs.Tab>
            <Tabs.Tab value="file" leftSection={<IconFile size={18} />}>
              File
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="text" pt="md">
            <Textarea
              size="md"
              label="Secret"
              description={`Text up to ${TEXT_MAX_BYTES / 1024} KB. It's encrypted before it's stored.`}
              placeholder="Paste a password, API key or note"
              autosize
              minRows={5}
              maxRows={15}
              spellCheck={false}
              autoComplete="off"
              styles={{
                input: { fontFamily: "var(--mantine-font-family-monospace)" },
              }}
              {...form.getFieldProps("text")}
              error={form.touched.text ? form.errors.text : undefined}
            />
          </Tabs.Panel>
          <Tabs.Panel value="file" pt="md">
            <FileDrop
              value={form.values.file}
              onChange={(file) => {
                void form.setFieldTouched("file", true, false);
                void form.setFieldValue("file", file);
              }}
              error={form.touched.file ? form.errors.file : undefined}
            />
          </Tabs.Panel>
        </Tabs>
        <Input.Wrapper
          size="md"
          label="Expires after"
          labelElement="div"
          labelProps={{ id: ttlLabelId }}
          description="Unopened copies are deleted when it expires."
        >
          <SegmentedControl
            mt={5}
            fullWidth
            size="md"
            role="radiogroup"
            aria-labelledby={ttlLabelId}
            data={TTL_OPTIONS}
            value={form.values.ttlMinutes}
            onChange={(ttlMinutes) =>
              form.setFieldValue("ttlMinutes", ttlMinutes)
            }
          />
        </Input.Wrapper>
        <PasswordInput
          label="Passphrase (optional)"
          description="Recipients must enter it to open the secret. Share it another way, not in the same chat."
          autoComplete="new-password"
          {...form.getFieldProps("passphrase")}
          error={form.touched.passphrase ? form.errors.passphrase : undefined}
        />
        <Button
          type="submit"
          leftSection={<IconSend size={18} />}
          loading={form.isSubmitting}
        >
          Send secret
        </Button>
      </Stack>
    </form>
  );
};
