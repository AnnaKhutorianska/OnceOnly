const UNIQUE_VIOLATION = '23505';

type PgError = { code?: string; constraint?: string };

// Drizzle wraps the pg driver's error, so the Postgres code can be one or more `cause`s deep.
export const isUniqueViolation = (error: unknown, constraint?: string) => {
  let current: unknown = error;
  while (current && typeof current === 'object') {
    const { code, constraint: name } = current as PgError;
    if (code === UNIQUE_VIOLATION) return !constraint || name === constraint;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
};
