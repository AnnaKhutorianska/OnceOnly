import type { CookieOptions } from 'express';

export const AUTH_COOKIE = 'access_token';

// SameSite=Lax only works while the frontend and API share a site (same registrable domain).
export const authCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
};
