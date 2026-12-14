export const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  "/login",
  "/register",
]);

export const loginPathFor = (pathname: string, search = "") =>
  `/login?next=${encodeURIComponent(pathname + search)}`;
