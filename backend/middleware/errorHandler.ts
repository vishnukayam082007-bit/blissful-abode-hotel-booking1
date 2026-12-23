import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    res.status(400).json({
      error: firstIssue ? firstIssue.message : 'Invalid request data.',
      fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: string }).code || '');
    if (code === 'ER_DUP_ENTRY' || code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'A record with that unique value already exists.' });
      return;
    }
    if (code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Uploaded image exceeds the 5 MB size limit.' });
      return;
    }
  }

  if (err instanceof Error && /Unsupported image format|Only JPG, PNG/i.test(err.message)) {
    res.status(400).json({ error: err.message });
    return;
  }

  console.error('Server error:', err);
  res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
}
