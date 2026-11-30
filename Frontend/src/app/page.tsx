import { Container, Text, Title } from "@mantine/core";

// Create Secret page — form lives in src/features/create-secret (TODO)
export default function HomePage() {
  return (
    <Container size="sm" py="xl">
      <Title order={1}>OnceOnly</Title>
      <Text c="dimmed">Share a secret that self-destructs after one view.</Text>
    </Container>
  );
}
