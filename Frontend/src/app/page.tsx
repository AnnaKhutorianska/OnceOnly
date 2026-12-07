import {
  Button,
  Card,
  Container,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";

import { CopyField } from "@/components/CopyField";
import { PageCard } from "@/components/PageCard";
import { StatusBadge } from "@/components/StatusBadge";

const HomePage = () => {
  return (
    <Container size="sm" px={0} py="md">
      <Title order={1}>OnceOnly</Title>
      <Text c="dimmed">Share a secret that self-destructs after one view.</Text>

      <Stack mt="xl" gap="lg">
        <PageCard title="Sign in" description="Use your OnceOnly account.">
          <TextInput label="Email" placeholder="you@example.com" />
          <PasswordInput label="Password" placeholder="••••••••" />
          <Button fullWidth>Sign in</Button>
        </PageCard>
        <Card>
          <Stack>
            <Group gap="xs">
              <StatusBadge status="pending" />
              <StatusBadge status="read" />
              <StatusBadge status="expired" />
            </Group>
            <CopyField label="Secret" value="correct-horse-battery-staple" />
          </Stack>
        </Card>
      </Stack>
    </Container>
  );
};

export default HomePage;
