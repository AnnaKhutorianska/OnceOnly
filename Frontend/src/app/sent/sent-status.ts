import type { SentSecret } from "@/api/secrets";

export const hasPendingRecipients = ({ recipients }: SentSecret) =>
  recipients.some(({ status }) => status === "pending");
