import {
  Button,
  Card,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";

const HomePage = () => {
  return (
    <Container size="sm" px={0} py="md">
      <Title order={1}>OnceOnly</Title>
      <Text c="dimmed">Share a secret that self-destructs after one view.</Text>

      <Stack mt="xl" gap="lg">
        <Paper>
          <Stack>
            <TextInput label="Email" placeholder="you@example.com" />
            <PasswordInput label="Password" placeholder="••••••••" />
            <Button>Sign in</Button>
          </Stack>
        </Paper>
        <Card>
          <Text fw={600}>Card</Text>
          <Text c="dimmed" size="sm">
            Uses the default padding, shadow and border from the theme.
          </Text>
        </Card>
      </Stack>
    </Container>
  );
};

export default HomePage;
