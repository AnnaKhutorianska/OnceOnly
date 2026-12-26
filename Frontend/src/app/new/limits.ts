export const TEXT_MAX_BYTES = 64 * 1024;
export const PASSPHRASE_MIN_LENGTH = 4;
export const PASSPHRASE_MAX_LENGTH = 128;

// Mirrors the backend's MAX_FILE_SIZE_MB default; the backend still enforces its own value.
export const FILE_MAX_MB = 10;
export const FILE_MAX_BYTES = FILE_MAX_MB * 1024 * 1024;

const ALLOWED_FILE_TYPES: ReadonlySet<string> = new Set([
  "text/plain",
  "text/csv",
  "application/json",
  "application/pdf",
  "application/zip",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/x-pem-file",
  "application/x-x509-ca-cert",
  "application/pkcs12",
  "application/octet-stream",
]);

// Files the browser has no type for (.env, .key, kubeconfig) are uploaded as application/octet-stream.
export const isAllowedFileType = (file: File) =>
  file.type === "" || ALLOWED_FILE_TYPES.has(file.type);
