export const fileNameFromContentDisposition = (
  header: string | null,
): string | null => {
  if (!header) return null;

  const encoded = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      // Malformed percent-encoding: fall back to the plain filename parameter.
    }
  }

  const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/.exec(header);
  if (quoted) return quoted[1].replace(/\\(.)/g, "$1");

  const token = /filename\s*=\s*([^;\s]+)/.exec(header);
  return token ? token[1] : null;
};
