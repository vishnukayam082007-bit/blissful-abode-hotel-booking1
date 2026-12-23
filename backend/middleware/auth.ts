import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { db } from '../config/db.ts';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: 'customer' | 'admin';
  phone: string | null;
  address: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

interface JwtPayload {
  sub: number;
  email: string;
  role: 'customer' | 'admin';
}

export function signToken(user: { id: number; email: string; role: 'customer' | 'admin' }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function resolveUser(token: string): Promise<AuthUser | null> {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as unknown as JwtPayload;
    if (!decoded || typeof decoded.sub !== 'number') return null;
    const user = await db.queryOne<AuthUser & { is_active: number }>(
      `SELECT id, full_name, email, role, phone, address, is_active
       FROM users WHERE id = ?`,
      [decoded.sub]
    );
    if (!user || !Number(user.is_active)) return null;
    return {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearer(req);
  if (token) {
    const user = await resolveUser(token);
    if (user) req.user = user;
  }
  next();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const user = await resolveUser(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

export function requireRole(role: 'admin' | 'customer') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
