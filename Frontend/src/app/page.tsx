import { Container, Group, Text, Title } from "@mantine/core";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function HomePage() {
  return (
    <Container size="sm" py="xl">
      {/* Temporary: ThemeToggle moves into the AppShell header in step 0.5. */}
      <Group justify="space-between">
        <Title order={1}>OnceOnly</Title>
        <ThemeToggle />
      </Group>
      <Text c="dimmed">Share a secret that self-destructs after one view.</Text>
    </Container>
  );
}
