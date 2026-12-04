import { Container, Text, Title } from "@mantine/core";
import type { Metadata } from "next";

// Static, generic metadata so link-preview bots learn nothing about the secret.
export const metadata: Metadata = {
  title: "Someone shared a secret with you",
  robots: { index: false, follow: false },
};

// View & Burn page — reveal flow lives in src/features/reveal-secret (TODO)
const SecretPage = () => {
  return (
    <Container size="sm" py="xl">
      <Title order={2}>Someone shared a secret with you</Title>
      <Text c="dimmed">It can be viewed only once.</Text>
    </Container>
  );
};

export default SecretPage;
