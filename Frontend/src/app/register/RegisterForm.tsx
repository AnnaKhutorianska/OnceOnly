"use client";

import { Alert, Button, PasswordInput, Stack, TextInput } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useFormik } from "formik";
import { useRouter } from "next/navigation";
import * as Yup from "yup";

import { register } from "@/api/auth";
import { useAuth } from "@/auth/AuthProvider";
import { isApiError } from "@/lib/api";
import { formErrorMessage } from "@/lib/form-error";
import { notify } from "@/lib/notify";
import { safeRedirectPath } from "@/lib/safe-redirect";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const DISPLAY_NAME_MAX_LENGTH = 50;

type RegisterValues = {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

const schema = Yup.object({
  displayName: Yup.string()
    .trim()
    .max(
      DISPLAY_NAME_MAX_LENGTH,
      `Use at most ${DISPLAY_NAME_MAX_LENGTH} characters`,
    )
    .required("Enter your name"),
  email: Yup.string()
    .trim()
    .email("Enter a valid email")
    .required("Enter your email"),
  password: Yup.string()
    .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters`)
    .required("Choose a password"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords don't match")
    .required("Repeat the password"),
});

export const RegisterForm = () => {
  const router = useRouter();
  const { login } = useAuth();

  const form = useFormik<RegisterValues>({
    initialValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    validationSchema: schema,
    onSubmit: async (values, { setStatus, setFieldError }) => {
      setStatus(undefined);
      const email = values.email.trim();
      const next = safeRedirectPath(
        new URLSearchParams(window.location.search).get("next"),
      );
      try {
        await register({
          email,
          password: values.password,
          displayName: values.displayName.trim(),
        });
      } catch (error) {
        if (isApiError(error) && error.status === 409) {
          setFieldError("email", error.message);
        } else {
          setStatus(formErrorMessage(error));
        }
        return;
      }
      try {
        await login({ email, password: values.password });
        router.replace(next);
      } catch {
        notify.success("Your account is ready. Please sign in.", {
          title: "Account created",
        });
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    },
  });

  const fieldError = (field: keyof RegisterValues) =>
    form.touched[field] ? form.errors[field] : undefined;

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
        <TextInput
          label="Name"
          description="Shown to people you share secrets with"
          autoComplete="name"
          {...form.getFieldProps("displayName")}
          error={fieldError("displayName")}
        />
        <TextInput
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          {...form.getFieldProps("email")}
          error={fieldError("email")}
        />
        <PasswordInput
          label="Password"
          description={`At least ${PASSWORD_MIN_LENGTH} characters`}
          autoComplete="new-password"
          {...form.getFieldProps("password")}
          error={fieldError("password")}
        />
        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          {...form.getFieldProps("confirmPassword")}
          error={fieldError("confirmPassword")}
        />
        <Button type="submit" fullWidth loading={form.isSubmitting}>
          Create account
        </Button>
      </Stack>
    </form>
  );
};
