import { Paper, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

type PageCardProps = {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
};

export const PageCard = ({ title, description, children }: PageCardProps) => {
  return (
    <Paper p={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Stack gap={4}>
          <Title order={2}>{title}</Title>
          {description && <Text c="dimmed">{description}</Text>}
        </Stack>
        {children}
      </Stack>
    </Paper>
  );
};
