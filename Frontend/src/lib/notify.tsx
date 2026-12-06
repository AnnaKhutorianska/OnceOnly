import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";

type NotifyOptions = { title?: string };

export const notify = {
  success: (message: string, { title }: NotifyOptions = {}) =>
    notifications.show({
      title,
      message,
      color: "teal",
      icon: <IconCheck size={18} />,
    }),
  error: (
    message: string,
    { title = "Something went wrong" }: NotifyOptions = {},
  ) =>
    notifications.show({
      title,
      message,
      color: "red",
      icon: <IconAlertTriangle size={18} />,
      autoClose: 6000,
    }),
};
