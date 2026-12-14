// Only same-site paths: "//evil.com" and "/\evil.com" are treated by browsers as other origins.
export const safeRedirectPath = (value: string | null, fallback = "/") =>
  value && /^\/(?![/\\])/.test(value) ? value : fallback;
