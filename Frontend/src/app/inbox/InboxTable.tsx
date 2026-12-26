"use client";

import { Button, Stack, Table, Text, VisuallyHidden } from "@mantine/core";
import Link from "next/link";

import type { InboxSecret } from "@/api/secrets";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";
import { SecretTitle } from "@/components/SecretTitle";

type InboxViewProps = {
  secrets: InboxSecret[];
  onExpire: (id: string) => void;
};

export const InboxTable = ({ secrets, onExpire }: InboxViewProps) => {
  return (
    <Table layout="fixed" verticalSpacing="sm" highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Secret</Table.Th>
          <Table.Th w="32%">From</Table.Th>
          <Table.Th w={130}>Expires</Table.Th>
          <Table.Th w={100}>
            <VisuallyHidden>Actions</VisuallyHidden>
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {secrets.map((secret) => (
          <Table.Tr key={secret.id}>
            <Table.Td>
              <SecretTitle {...secret} />
            </Table.Td>
            <Table.Td>
              <Stack gap={0} miw={0}>
                <Text truncate>{secret.sender.displayName}</Text>
                <Text size="sm" c="dimmed" truncate>
                  {secret.sender.email}
                </Text>
              </Stack>
            </Table.Td>
            <Table.Td>
              <ExpiryCountdown
                expiresAt={secret.expiresAt}
                onExpire={() => onExpire(secret.id)}
              />
            </Table.Td>
            <Table.Td ta="right">
              <Button
                component={Link}
                href={`/s/${encodeURIComponent(secret.id)}`}
                variant="light"
                size="sm"
              >
                Open
              </Button>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
