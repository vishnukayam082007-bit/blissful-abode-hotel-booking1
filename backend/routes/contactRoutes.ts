import { Router } from 'express';
import { z } from 'zod';
import { db, nowSql } from '../config/db.ts';
import { env } from '../config/env.ts';

const router = Router();

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Please enter a subject.').max(160),
  message: z.string().trim().min(10, 'Please enter your message (at least 10 characters).').max(2000),
});

router.get('/settings', async (_req, res, next) => {
  try {
    const rows = await db.query<{ setting_key: string; setting_value: string }>(
      'SELECT setting_key, setting_value FROM hotel_settings'
    );
    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.setting_key] = row.setting_value;
    }
    res.json({
      settings: {
        ...settings,
        payment_gateway_configured: env.hasPaymentGateway ? 'true' : 'false',
        payment_gateway_provider: env.paymentGatewayProvider || 'none',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/contact', async (req, res, next) => {
  try {
    const input = contactSchema.parse(req.body);
    await db.execute(
      `INSERT INTO contact_messages (name, email, phone, subject, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'new', ?)`,
      [input.name, input.email, input.phone || null, input.subject, input.message, nowSql()]
    );
    res.status(201).json({
      message: 'Thank you for reaching out. Our concierge team will reply shortly.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
