import { Container, Text } from "@mantine/core";
import type { Metadata } from "next";

import { PageCard } from "@/components/PageCard";
import { TextLink } from "@/components/TextLink";

import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Create account — OnceOnly",
};

const RegisterPage = () => {
  return (
    <Container size="xs" px={0} py="md">
      <PageCard
        title="Create account"
        description="Only people with an account can receive secrets."
      >
        <RegisterForm />
        <Text size="sm" c="dimmed" ta="center">
          Already have an account? <TextLink href="/login">Sign in</TextLink>
        </Text>
      </PageCard>
    </Container>
  );
};

export default RegisterPage;
