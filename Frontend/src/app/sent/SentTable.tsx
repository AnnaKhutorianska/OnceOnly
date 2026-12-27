"use client";

import { Table, Text } from "@mantine/core";

import type { SentSecret } from "@/api/secrets";
import { SecretTitle } from "@/components/SecretTitle";
import { formatDateTime } from "@/lib/format-date";

import { RecipientList } from "./RecipientList";
import { SentExpiry } from "./SentExpiry";

type SentViewProps = {
  secrets: SentSecret[];
  onExpire: (id: string) => void;
};

export const SentTable = ({ secrets, onExpire }: SentViewProps) => {
  return (
    <Table layout="fixed" verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Secret</Table.Th>
          <Table.Th w="34%">Recipients</Table.Th>
          <Table.Th w={150}>Sent</Table.Th>
          <Table.Th w={120}>Time left</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {secrets.map((secret) => (
          <Table.Tr key={secret.id} style={{ verticalAlign: "top" }}>
            <Table.Td>
              <SecretTitle {...secret} />
            </Table.Td>
            <Table.Td>
              <RecipientList recipients={secret.recipients} />
            </Table.Td>
            <Table.Td>
              <Text size="sm">{formatDateTime(secret.sentAt)}</Text>
            </Table.Td>
            <Table.Td>
              <SentExpiry
                secret={secret}
                onExpire={() => onExpire(secret.id)}
              />
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
