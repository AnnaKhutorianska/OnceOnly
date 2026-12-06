import { Badge, type MantineColor } from "@mantine/core";

export type RecipientStatus = "pending" | "read" | "expired";

const statusStyles: Record<
  RecipientStatus,
  { label: string; color: MantineColor }
> = {
  pending: { label: "Pending", color: "yellow" },
  read: { label: "Read", color: "teal" },
  expired: { label: "Expired", color: "gray" },
};

export const StatusBadge = ({ status }: { status: RecipientStatus }) => {
  const { label, color } = statusStyles[status];
  return (
    <Badge color={color} variant="light">
      {label}
    </Badge>
  );
};
