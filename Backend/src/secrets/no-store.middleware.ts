import type { NextFunction, Request, Response } from 'express';

// Middleware rather than an interceptor so guard rejections (401, 429) get the header too.
export const noStore = (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};
