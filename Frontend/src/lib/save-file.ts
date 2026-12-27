import type { DownloadedFile } from "@/lib/api";

// Safari can cancel the download if the object URL is revoked in the same tick as the click.
const REVOKE_DELAY_MS = 1000;

export const saveFile = ({ blob, fileName }: DownloadedFile) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
};
