"use client";

import { Button, Flex, Input, Pill, Stack } from "@mantine/core";
import { IconUserPlus } from "@tabler/icons-react";
import { useId, useState, type KeyboardEvent } from "react";
import * as Yup from "yup";

import { lookupUser, type UserSummary } from "@/api/secrets";
import { useAuth } from "@/auth/AuthProvider";
import { formErrorMessage } from "@/lib/form-error";

const emailSchema = Yup.string().trim().email().required();

type RecipientsPickerProps = {
  value: UserSummary[];
  onChange: (recipients: UserSummary[]) => void;
  error?: string;
};

export const RecipientsPicker = ({
  value,
  onChange,
  error,
}: RecipientsPickerProps) => {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const inputId = useId();
  const shownError = lookupError ?? error;

  const alreadyAdded = (match: (recipient: UserSummary) => boolean) =>
    value.some(match);

  const add = async () => {
    const typed = email.trim().toLowerCase();
    if (!emailSchema.isValidSync(typed)) {
      setLookupError("Enter a valid email");
      return;
    }
    if (typed === user?.email.toLowerCase()) {
      setLookupError("You can't send a secret to yourself");
      return;
    }
    if (alreadyAdded((recipient) => recipient.email.toLowerCase() === typed)) {
      setLookupError("Already added");
      return;
    }

    setLooking(true);
    setLookupError(null);
    try {
      const found = await lookupUser(typed);
      if (!found) {
        setLookupError("No OnceOnly account uses this email");
      } else if (alreadyAdded((recipient) => recipient.id === found.id)) {
        setLookupError("Already added");
      } else {
        onChange([...value, found]);
        setEmail("");
      }
    } catch (lookupFailure) {
      setLookupError(formErrorMessage(lookupFailure));
    } finally {
      setLooking(false);
    }
  };

  // Enter adds the recipient instead of submitting the whole form.
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void add();
  };

  return (
    <Stack gap="xs">
      <Input.Wrapper
        size="md"
        id={inputId}
        label="Recipients"
        description="Add people by the email they signed up with."
        error={shownError}
      >
        {/* The wrapper offsets only the input from its description and error, so the row takes that spacing instead to keep the button aligned. */}
        <Flex
          direction={{ base: "column", xs: "row" }}
          gap="xs"
          my="calc(var(--mantine-spacing-xs) / 2)"
        >
          <Input
            size="md"
            id={inputId}
            flex={1}
            my={0}
            type="email"
            autoComplete="off"
            placeholder="friend@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.currentTarget.value);
              setLookupError(null);
            }}
            onKeyDown={onKeyDown}
            error={Boolean(shownError)}
            aria-invalid={Boolean(shownError)}
            aria-describedby={`${inputId}-description${shownError ? ` ${inputId}-error` : ""}`}
          />
          <Button
            variant="light"
            leftSection={<IconUserPlus size={18} />}
            loading={looking}
            onClick={() => void add()}
          >
            Add
          </Button>
        </Flex>
      </Input.Wrapper>
      {value.length > 0 && (
        <Pill.Group aria-label="Recipients added">
          {value.map((recipient) => (
            <Pill
              key={recipient.id}
              size="md"
              withRemoveButton
              // Pill hides its remove button from keyboards and screen readers by default.
              removeButtonProps={{
                "aria-label": `Remove ${recipient.email}`,
                "aria-hidden": false,
                tabIndex: 0,
              }}
              onRemove={() =>
                onChange(value.filter(({ id }) => id !== recipient.id))
              }
              title={recipient.email}
            >
              {recipient.displayName} ({recipient.email})
            </Pill>
          ))}
        </Pill.Group>
      )}
    </Stack>
  );
};
