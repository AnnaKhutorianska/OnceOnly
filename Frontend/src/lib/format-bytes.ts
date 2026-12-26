const UNITS = ["B", "KB", "MB", "GB"];

export const formatBytes = (bytes: number) => {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded =
    unit === 0 || value >= 10 ? Math.round(value) : value.toFixed(1);
  return `${rounded} ${UNITS[unit]}`;
};
