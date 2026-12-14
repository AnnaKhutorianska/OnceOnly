import { Container, Text } from "@mantine/core";
import type { Metadata } from "next";

import { PageCard } from "@/components/PageCard";
import { TextLink } from "@/components/TextLink";

import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in — OnceOnly",
};

const LoginPage = () => {
  return (
    <Container size="xs" px={0} py="md">
      <PageCard title="Sign in" description="Use your OnceOnly account.">
        <LoginForm />
        <Text size="sm" c="dimmed" ta="center">
          No account yet? <TextLink href="/register">Create one</TextLink>
        </Text>
      </PageCard>
    </Container>
  );
};

export default LoginPage;
