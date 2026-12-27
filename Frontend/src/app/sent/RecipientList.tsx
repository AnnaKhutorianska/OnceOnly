import { Group, Stack, Text, Tooltip } from "@mantine/core";

import type { SentSecret } from "@/api/secrets";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime } from "@/lib/format-date";

type RecipientListProps = {
  recipients: SentSecret["recipients"];
};

export const RecipientList = ({ recipients }: RecipientListProps) => {
  return (
    <Stack gap={6} component="ul" m={0} p={0} style={{ listStyle: "none" }}>
      {recipients.map((recipient) => (
        <Group
          key={recipient.id}
          component="li"
          justify="space-between"
          wrap="nowrap"
          gap="sm"
        >
          <Tooltip label={recipient.email} withArrow openDelay={300}>
            <Text size="sm" truncate>
              {recipient.displayName}
            </Text>
          </Tooltip>
          <Tooltip
            label={`Read ${formatDateTime(recipient.readAt ?? 0)}`}
            disabled={!recipient.readAt}
            withArrow
          >
            <span style={{ flexShrink: 0 }}>
              <StatusBadge status={recipient.status} />
            </span>
          </Tooltip>
        </Group>
      ))}
    </Stack>
  );
};
