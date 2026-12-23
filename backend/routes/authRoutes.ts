import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, nowSql, withTransaction } from '../config/db.ts';
import { requireAuth, signToken } from '../middleware/auth.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errorHandler.ts';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  phone: z.string().trim().min(7, 'Please enter a valid phone number.').max(40).optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  address: z.string().trim().max(255).optional().or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const adminSetupSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid admin email.').max(160),
  password: z.string().min(8, 'Admin password must be at least 8 characters.').max(128),
});

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const resetSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token.'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  address: z.string().trim().max(255).optional().or(z.literal('')),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

router.get('/admin-status', async (_req, res, next) => {
  try {
    const row = await db.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'"
    );
    res.json({ needsSetup: Number(row?.cnt || 0) === 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-setup', async (req, res, next) => {
  try {
    const input = adminSetupSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const passwordHash = await bcrypt.hash(input.password, 10);
    const timestamp = nowSql();

    const created = await withTransaction(async (tx) => {
      const existingAdmins = await tx.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'"
      );
      if (Number(existingAdmins?.cnt || 0) > 0) {
        throw new HttpError(403, 'Admin account has already been configured.');
      }

      const existingEmail = await tx.queryOne<{ id: number }>(
        'SELECT id FROM users WHERE email = ?',
        [email]
      );
      if (existingEmail) {
        throw new HttpError(409, 'This email is already registered. Please choose another email for admin setup.');
      }

      const result = await tx.execute(
        `INSERT INTO users (full_name, email, phone, password_hash, role, address, is_active, created_at, updated_at)
         VALUES (?, ?, NULL, ?, 'admin', NULL, 1, ?, ?)`,
        [input.fullName, email, passwordHash, timestamp, timestamp]
      );
      return {
        id: result.insertId,
        full_name: input.fullName,
        email,
        role: 'admin' as const,
        phone: null,
        address: null,
      };
    });

    const token = signToken(created);
    res.status(201).json({
      token,
      user: created,
      message: 'Administrator account created and signed in.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const existing = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );
    if (existing) {
      throw new HttpError(409, 'An account with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const timestamp = nowSql();
    const result = await db.execute(
      `INSERT INTO users (full_name, email, phone, password_hash, role, address, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'customer', ?, 1, ?, ?)`,
      [input.fullName, email, input.phone || null, passwordHash, input.address || null, timestamp, timestamp]
    );

    const user = {
      id: result.insertId,
      full_name: input.fullName,
      email,
      phone: input.phone || null,
      address: input.address || null,
      role: 'customer' as const,
    };

    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const row = await db.queryOne<{
      id: number;
      full_name: string;
      email: string;
      phone: string | null;
      address: string | null;
      password_hash: string;
      role: 'customer' | 'admin';
      is_active: number;
    }>(
      `SELECT id, full_name, email, phone, address, password_hash, role, is_active
       FROM users WHERE email = ?`,
      [email]
    );

    if (!row) {
      throw new HttpError(401, 'Invalid email address or password.');
    }
    if (!Number(row.is_active)) {
      throw new HttpError(403, 'This account has been deactivated. Please contact the hotel desk.');
    }

    const valid = await bcrypt.compare(input.password, row.password_hash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email address or password.');
    }

    const user = {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      role: row.role,
    };

    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const input = forgotSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const user = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
      await db.execute(
        'UPDATE users SET reset_token_hash = ?, reset_token_expires = ?, updated_at = ? WHERE id = ?',
        [tokenHash, expires, nowSql(), user.id]
      );
      // Do not send raw token in response or log credentials. In production, wire SMTP/email provider here.
    }

    res.json({
      message: 'If an account matches that email address, password reset instructions have been prepared. Please connect an email service (SMTP/SendGrid) in production to deliver reset links automatically.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const input = resetSchema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(input.token).digest('hex');
    const user = await db.queryOne<{ id: number; reset_token_expires: string | null }>(
      'SELECT id, reset_token_expires FROM users WHERE reset_token_hash = ?',
      [tokenHash]
    );

    if (!user || !user.reset_token_expires || user.reset_token_expires < nowSql()) {
      throw new HttpError(400, 'This password reset link is invalid or has expired.');
    }

    const newHash = await bcrypt.hash(input.newPassword, 10);
    await db.execute(
      `UPDATE users
       SET password_hash = ?, reset_token_hash = NULL, reset_token_expires = NULL, updated_at = ?
       WHERE id = ?`,
      [newHash, nowSql(), user.id]
    );

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = profileSchema.parse(req.body);
    await db.execute(
      'UPDATE users SET full_name = ?, phone = ?, address = ?, updated_at = ? WHERE id = ?',
      [input.fullName, input.phone || null, input.address || null, nowSql(), req.user!.id]
    );

    const updated = await db.queryOne<{
      id: number;
      full_name: string;
      email: string;
      phone: string | null;
      address: string | null;
      role: 'customer' | 'admin';
    }>(
      'SELECT id, full_name, email, phone, address, role FROM users WHERE id = ?',
      [req.user!.id]
    );

    res.json({ user: updated, message: 'Profile updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.put('/password', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = passwordSchema.parse(req.body);
    const row = await db.queryOne<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user!.id]
    );
    if (!row) {
      throw new HttpError(404, 'Account not found.');
    }
    const valid = await bcrypt.compare(input.currentPassword, row.password_hash);
    if (!valid) {
      throw new HttpError(400, 'Current password is incorrect.');
    }
    const nextHash = await bcrypt.hash(input.newPassword, 10);
    await db.execute(
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
      [nextHash, nowSql(), req.user!.id]
    );
    res.json({ message: 'Your password has been updated.' });
  } catch (err) {
    next(err);
  }
});

export default router;
