import { api, apiDownload, isApiError, type DownloadedFile } from "@/lib/api";

import type { User } from "./auth";

export type UserSummary = Pick<User, "id" | "email" | "displayName">;

export type SecretKind = "text" | "file";

export type SecretSummary = {
  id: string;
  kind: SecretKind;
  fileName: string | null;
  sizeBytes: number;
  sentAt: string;
  expiresAt: string;
  requiresPassphrase: boolean;
};

export type InboxSecret = SecretSummary & { sender: UserSummary };

export type RecipientStatus = "pending" | "read" | "expired";

export type SentSecret = SecretSummary & {
  recipients: Array<
    UserSummary & { status: RecipientStatus; readAt: string | null }
  >;
};

export type CreateSecretInput = {
  recipientIds: string[];
  ttlMinutes?: number;
  passphrase?: string;
  maxAttempts?: number;
} & ({ text: string; file?: never } | { file: File; text?: never });

export type CreatedSecret = { id: string; expiresAt: string };

export type RevealedSecret =
  { kind: "text"; text: string } | ({ kind: "file" } & DownloadedFile);

const secretPath = (id: string) => `/secrets/${encodeURIComponent(id)}`;

const toFormData = (
  file: File,
  { recipientIds, ttlMinutes, passphrase, maxAttempts }: CreateSecretInput,
) => {
  const form = new FormData();
  for (const id of recipientIds) form.append("recipientIds[]", id);
  if (ttlMinutes !== undefined) form.append("ttlMinutes", String(ttlMinutes));
  if (passphrase) form.append("passphrase", passphrase);
  if (maxAttempts !== undefined) {
    form.append("maxAttempts", String(maxAttempts));
  }
  form.append("file", file, file.name);
  return form;
};

// Text goes as JSON: multipart encoding turns every \n into \r\n, which would change the secret.
export const createSecret = (input: CreateSecretInput) =>
  api.post<CreatedSecret>(
    "/secrets",
    input.file ? toFormData(input.file, input) : input,
  );

export const getInbox = () => api.get<InboxSecret[]>("/secrets/inbox");

export const getSent = () => api.get<SentSecret[]>("/secrets/sent");

export const getSecret = (id: string) => api.get<InboxSecret>(secretPath(id));

// The kind comes from getSecret: a file secret may itself be JSON, so the response can't tell.
export const revealSecret = async (
  secret: Pick<SecretSummary, "id" | "kind">,
  passphrase?: string,
): Promise<RevealedSecret> => {
  const url = `${secretPath(secret.id)}/reveal`;
  const body = passphrase === undefined ? {} : { passphrase };
  if (secret.kind === "text") {
    const { text } = await api.post<{ text: string }>(url, body);
    return { kind: "text", text };
  }
  const file = await apiDownload(url, { method: "POST", data: body });
  return { kind: "file", ...file };
};

export const revokeSecret = (id: string) => api.delete<void>(secretPath(id));

export const lookupUser = async (
  email: string,
): Promise<UserSummary | null> => {
  try {
    return await api.get<UserSummary>("/users/lookup", { params: { email } });
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
};

/** Attempts left after a wrong or missing passphrase, or `null` if the error isn't one. */
export const passphraseAttemptsLeft = (error: unknown): number | null => {
  if (!isApiError(error) || error.status !== 403) return null;
  const attemptsLeft = error.body?.attemptsLeft;
  return typeof attemptsLeft === "number" ? attemptsLeft : null;
};
