import { Router } from 'express';
import { z } from 'zod';
import { db, nowSql } from '../config/db.ts';
import { requireAuth } from '../middleware/auth.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

const reviewSchema = z.object({
  roomId: z.coerce.number().int().positive().optional(),
  guestLocation: z.string().trim().max(100).optional().or(z.literal('')),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(140).optional().or(z.literal('')),
  comment: z.string().trim().min(10, 'Please share a brief review (at least 10 characters).').max(1200),
});

router.get('/', async (req, res, next) => {
  try {
    const roomId = req.query.roomId ? Number(req.query.roomId) : null;
    const rows = roomId && Number.isInteger(roomId)
      ? await db.query(
          `SELECT rv.*, r.name AS room_name
           FROM reviews rv
           LEFT JOIN rooms r ON r.id = rv.room_id
           WHERE rv.is_published = 1 AND rv.room_id = ?
           ORDER BY rv.created_at DESC`,
          [roomId]
        )
      : await db.query(
          `SELECT rv.*, r.name AS room_name
           FROM reviews rv
           LEFT JOIN rooms r ON r.id = rv.room_id
           WHERE rv.is_published = 1
           ORDER BY rv.created_at DESC
           LIMIT 20`
        );

    res.json({ reviews: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = reviewSchema.parse(req.body);
    const timestamp = nowSql();

    const result = await db.execute(
      `INSERT INTO reviews (room_id, user_id, guest_name, guest_location, rating, title, comment, is_published, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        input.roomId ?? null,
        req.user!.id,
        req.user!.full_name,
        input.guestLocation || null,
        input.rating,
        input.title || null,
        input.comment,
        timestamp,
      ]
    );

    const created = await db.queryOne(
      `SELECT rv.*, r.name AS room_name
       FROM reviews rv LEFT JOIN rooms r ON r.id = rv.room_id
       WHERE rv.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ review: created, message: 'Thank you for sharing your stay experience.' });
  } catch (err) {
    next(err);
  }
});

export default router;
