export const ALLOWED_MIME_TYPES: ReadonlySet<string> = new Set([
  'text/plain',
  'text/csv',
  'application/json',
  'application/pdf',
  'application/zip',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/x-pem-file',
  'application/x-x509-ca-cert',
  'application/pkcs12',
  // Browsers send this for files without a known type, such as .env, .key or kubeconfig.
  'application/octet-stream',
]);

const FILE_NAME_MAX_LENGTH = 255;

// The name is shown to recipients and sent back in Content-Disposition, so drop any path and control characters.
export const sanitizeFileName = (name: string) => {
  const baseName = name.split(/[/\\]/).pop() ?? '';
  const cleaned = baseName
    .replace(/\p{Cc}/gu, '')
    .trim()
    .slice(0, FILE_NAME_MAX_LENGTH);
  return cleaned || 'file';
};
