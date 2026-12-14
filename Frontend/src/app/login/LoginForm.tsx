"use client";

import { Alert, Button, PasswordInput, Stack, TextInput } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useFormik } from "formik";
import { useRouter } from "next/navigation";
import * as Yup from "yup";

import type { LoginInput } from "@/api/auth";
import { useAuth } from "@/auth/AuthProvider";
import { formErrorMessage } from "@/lib/form-error";
import { safeRedirectPath } from "@/lib/safe-redirect";

const schema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Enter a valid email")
    .required("Enter your email"),
  password: Yup.string().required("Enter your password"),
});

export const LoginForm = () => {
  const router = useRouter();
  const { login } = useAuth();

  const form = useFormik<LoginInput>({
    initialValues: { email: "", password: "" },
    validationSchema: schema,
    onSubmit: async (values, { setStatus }) => {
      setStatus(undefined);
      try {
        await login({ ...values, email: values.email.trim() });
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(safeRedirectPath(next));
      } catch (error) {
        setStatus(formErrorMessage(error));
      }
    },
  });

  const fieldError = (field: keyof LoginInput) =>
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
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          {...form.getFieldProps("email")}
          error={fieldError("email")}
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="••••••••"
          {...form.getFieldProps("password")}
          error={fieldError("password")}
        />
        <Button type="submit" fullWidth loading={form.isSubmitting}>
          Sign in
        </Button>
      </Stack>
    </form>
  );
};
