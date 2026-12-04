// NEXT_PUBLIC_* vars must be referenced literally so Next.js can inline them at build time.
const apiUrl = process.env.NEXT_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_URL is not set. Copy .env.example to .env.local.",
  );
}

export const env = {
  apiUrl: apiUrl.replace(/\/+$/, ""),
} as const;
