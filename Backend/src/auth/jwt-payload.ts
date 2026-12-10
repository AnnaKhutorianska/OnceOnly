export interface JwtPayload {
  /** Subject — the user id. */
  sub: string;
  iat?: number;
  exp?: number;
}
