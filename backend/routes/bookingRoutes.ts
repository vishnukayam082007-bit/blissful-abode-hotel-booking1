import { Router } from 'express';
import { z } from 'zod';
import { db, nowSql, withTransaction } from '../config/db.ts';
import { env, useMysql } from '../config/env.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import {
  calculateNights,
  calculatePricing,
  generateBookingRef,
  generatePaymentRef,
  getTaxRatePercent,
  isValidDateStr,
} from '../utils/pricing.ts';

const router = Router();

const createBookingSchema = z.object({
  roomId: z.coerce.number().int().positive(),
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  customerEmail: z.string().trim().email('Please enter a valid email address.').max(160),
  customerPhone: z.string().trim().min(7, 'Please enter a valid phone number.').max(40),
  checkIn: z.string().trim().refine(isValidDateStr, 'Please select a valid check-in date.'),
  checkOut: z.string().trim().refine(isValidDateStr, 'Please select a valid check-out date.'),
  adults: z.coerce.number().int().min(1).max(20),
  children: z.coerce.number().int().min(0).max(16).default(0),
  numRooms: z.coerce.number().int().min(1).max(10).default(1),
  specialRequests: z.string().trim().max(1000).optional().or(z.literal('')),
  paymentMethod: z.enum(['pay_at_hotel', 'online_gateway']).default('pay_at_hotel'),
});

const cancelSchema = z.object({
  reason: z.string().trim().max(255).optional().or(z.literal('')),
  email: z.string().trim().email().optional(),
});

const lookupSchema = z.object({
  bookingRef: z.string().trim().min(4).max(32),
  email: z.string().trim().email(),
});

router.post('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = createBookingSchema.parse(req.body);
    const todayStr = new Date().toISOString().slice(0, 10);

    if (input.checkIn < todayStr) {
      throw new HttpError(400, 'Check-in date cannot be in the past.');
    }
    if (input.checkOut <= input.checkIn) {
      throw new HttpError(400, 'Check-out date must be after the check-in date.');
    }

    const nights = calculateNights(input.checkIn, input.checkOut);
    if (nights > 60) {
      throw new HttpError(400, 'Stays longer than 60 nights require direct concierge arrangement.');
    }

    const taxRate = await getTaxRatePercent();
    const timestamp = nowSql();

    const createdBooking = await withTransaction(async (tx) => {
      const roomLockSql = useMysql
        ? 'SELECT * FROM rooms WHERE id = ? FOR UPDATE'
        : 'SELECT * FROM rooms WHERE id = ?';

      const room = await tx.queryOne<{
        id: number;
        name: string;
        room_type: string;
        price_per_night: number;
        max_guests: number;
        max_adults: number;
        max_children: number;
        total_units: number;
        primary_image: string;
        status: string;
      }>(roomLockSql, [input.roomId]);

      if (!room || room.status !== 'available') {
        throw new HttpError(404, 'The selected room is currently unavailable for reservation.');
      }

      const maxAdultsAllowed = Number(room.max_adults) * input.numRooms;
      const maxGuestsAllowed = Number(room.max_guests) * input.numRooms;
      if (input.adults > maxAdultsAllowed || input.adults + input.children > maxGuestsAllowed) {
        throw new HttpError(
          400,
          `Selected room count supports up to ${maxAdultsAllowed} adults and ${maxGuestsAllowed} total guests.`
        );
      }

      // Overlap check inside transaction prevents race-condition double booking
      const overlap = await tx.queryOne<{ booked: number }>(
        `SELECT COALESCE(SUM(num_rooms), 0) AS booked
         FROM bookings
         WHERE room_id = ?
           AND status IN ('pending', 'confirmed', 'checked_in')
           AND check_in < ?
           AND check_out > ?`,
        [input.roomId, input.checkOut, input.checkIn]
      );

      const alreadyBooked = Number(overlap?.booked || 0);
      const remaining = Number(room.total_units) - alreadyBooked;
      if (remaining < input.numRooms) {
        throw new HttpError(
          409,
          remaining <= 0
            ? 'This room is fully booked for the selected dates. Please choose different dates or another room.'
            : `Only ${remaining} room(s) remain available for the selected dates.`
        );
      }

      const pricing = calculatePricing(Number(room.price_per_night), nights, input.numRooms, taxRate);
      const bookingRef = generateBookingRef();
      const paymentRef = generatePaymentRef();

      // Honest payment tracking: never fake a completed online payment
      const bookingStatus = input.paymentMethod === 'pay_at_hotel' ? 'confirmed' : 'pending';
      const paymentStatus = input.paymentMethod === 'pay_at_hotel' ? 'pending' : 'awaiting_payment';
      const paymentRecordMethod = input.paymentMethod === 'online_gateway'
        ? (env.paymentGatewayProvider === 'stripe' ? 'stripe' : 'razorpay')
        : 'pay_at_hotel';
      const paymentNote = input.paymentMethod === 'online_gateway'
        ? 'Online payment gateway not yet connected; awaiting payment settlement or front-desk collection.'
        : 'Pay at Hotel upon arrival.';

      const inserted = await tx.execute(
        `INSERT INTO bookings (
          booking_ref, user_id, room_id, customer_name, customer_email, customer_phone,
          check_in, check_out, nights, adults, children, num_rooms,
          price_per_night, subtotal, tax_rate, tax_amount, total_amount,
          special_requests, status, payment_method, payment_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bookingRef,
          req.user?.id ?? null,
          room.id,
          input.customerName,
          input.customerEmail.toLowerCase(),
          input.customerPhone,
          input.checkIn,
          input.checkOut,
          pricing.nights,
          input.adults,
          input.children,
          input.numRooms,
          pricing.pricePerNight,
          pricing.subtotal,
          pricing.taxRate,
          pricing.taxAmount,
          pricing.totalAmount,
          input.specialRequests || null,
          bookingStatus,
          input.paymentMethod,
          paymentStatus,
          timestamp,
          timestamp,
        ]
      );

      await tx.execute(
        `INSERT INTO payments (
          payment_ref, booking_id, user_id, amount, currency, method, status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?)`,
        [
          paymentRef,
          inserted.insertId,
          req.user?.id ?? null,
          pricing.totalAmount,
          paymentRecordMethod,
          paymentStatus,
          paymentNote,
          timestamp,
          timestamp,
        ]
      );

      return {
        id: inserted.insertId,
        booking_ref: bookingRef,
        payment_ref: paymentRef,
        room_id: room.id,
        room_name: room.name,
        room_type: room.room_type,
        primary_image: room.primary_image,
        customer_name: input.customerName,
        customer_email: input.customerEmail.toLowerCase(),
        customer_phone: input.customerPhone,
        check_in: input.checkIn,
        check_out: input.checkOut,
        nights: pricing.nights,
        adults: input.adults,
        children: input.children,
        num_rooms: input.numRooms,
        price_per_night: pricing.pricePerNight,
        subtotal: pricing.subtotal,
        tax_rate: pricing.taxRate,
        tax_amount: pricing.taxAmount,
        total_amount: pricing.totalAmount,
        special_requests: input.specialRequests || null,
        status: bookingStatus,
        payment_method: input.paymentMethod,
        payment_status: paymentStatus,
        created_at: timestamp,
        gateway_configured: env.hasPaymentGateway,
      };
    });

    res.status(201).json({
      booking: createdBooking,
      message: input.paymentMethod === 'pay_at_hotel'
        ? 'Reservation confirmed. Payment will be collected upon arrival.'
        : 'Reservation held awaiting payment. Online gateway integration (Razorpay/Stripe) can be enabled later.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await db.query(
      `SELECT b.*, r.name AS room_name, r.room_type, r.primary_image, r.bed_type,
              p.payment_ref, p.method AS payment_channel, p.notes AS payment_notes
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       LEFT JOIN payments p ON p.booking_id = b.id
       WHERE b.user_id = ? OR LOWER(b.customer_email) = LOWER(?)
       ORDER BY b.created_at DESC`,
      [req.user!.id, req.user!.email]
    );

    res.json({ bookings: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/lookup', async (req, res, next) => {
  try {
    const input = lookupSchema.parse(req.body);
    const row = await db.queryOne(
      `SELECT b.*, r.name AS room_name, r.room_type, r.primary_image, r.bed_type,
              p.payment_ref, p.method AS payment_channel, p.notes AS payment_notes
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       LEFT JOIN payments p ON p.booking_id = b.id
       WHERE UPPER(b.booking_ref) = UPPER(?) AND LOWER(b.customer_email) = LOWER(?)`,
      [input.bookingRef, input.email]
    );

    if (!row) {
      throw new HttpError(404, 'No reservation found matching that reference number and email.');
    }

    res.json({ booking: row });
  } catch (err) {
    next(err);
  }
});

router.get('/:ref', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ref = String(req.params.ref || '').trim();
    const row = await db.queryOne<{ user_id: number | null; customer_email: string }>(
      `SELECT b.*, r.name AS room_name, r.room_type, r.primary_image, r.bed_type,
              p.payment_ref, p.method AS payment_channel, p.notes AS payment_notes
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       LEFT JOIN payments p ON p.booking_id = b.id
       WHERE UPPER(b.booking_ref) = UPPER(?)`,
      [ref]
    );

    if (!row) {
      throw new HttpError(404, 'Booking not found.');
    }

    const isOwner =
      (row.user_id !== null && Number(row.user_id) === req.user!.id) ||
      row.customer_email.toLowerCase() === req.user!.email.toLowerCase();

    if (req.user!.role !== 'admin' && !isOwner) {
      throw new HttpError(403, 'You do not have permission to view this reservation.');
    }

    res.json({ booking: row });
  } catch (err) {
    next(err);
  }
});

router.patch('/:ref/cancel', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ref = String(req.params.ref || '').trim();
    const input = cancelSchema.parse(req.body || {});

    const updated = await withTransaction(async (tx) => {
      const booking = await tx.queryOne<{
        id: number;
        booking_ref: string;
        user_id: number | null;
        customer_email: string;
        check_in: string;
        status: string;
        payment_status: string;
      }>(
        'SELECT * FROM bookings WHERE UPPER(booking_ref) = UPPER(?)',
        [ref]
      );

      if (!booking) {
        throw new HttpError(404, 'Booking not found.');
      }

      const isAdmin = req.user?.role === 'admin';
      const isSignedOwner = req.user && (
        (booking.user_id !== null && Number(booking.user_id) === req.user.id) ||
        booking.customer_email.toLowerCase() === req.user.email.toLowerCase()
      );
      const isGuestOwner = input.email && booking.customer_email.toLowerCase() === input.email.toLowerCase();

      if (!isAdmin && !isSignedOwner && !isGuestOwner) {
        throw new HttpError(403, 'Please sign in or provide the reservation email to cancel this booking.');
      }

      if (booking.status === 'cancelled') {
        throw new HttpError(400, 'This reservation has already been cancelled.');
      }
      if (booking.status === 'checked_in' || booking.status === 'checked_out') {
        throw new HttpError(400, 'Checked-in or completed stays cannot be cancelled online.');
      }

      if (!isAdmin) {
        const setting = await tx.queryOne<{ setting_value: string }>(
          'SELECT setting_value FROM hotel_settings WHERE setting_key = ?',
          ['cancellation_hours']
        );
        const minHours = Math.max(0, Number(setting?.setting_value ?? 24));
        const checkInTime = new Date(`${booking.check_in}T15:00:00Z`).getTime();
        const hoursUntilCheckIn = (checkInTime - Date.now()) / (1000 * 60 * 60);
        if (hoursUntilCheckIn < minHours) {
          throw new HttpError(
            400,
            `Online cancellation requires at least ${minHours} hours notice before check-in. Please contact our front desk.`
          );
        }
      }

      const timestamp = nowSql();
      const nextPayStatus = booking.payment_status === 'completed' ? 'refunded' : 'failed';

      await tx.execute(
        `UPDATE bookings
         SET status = 'cancelled', payment_status = ?, cancellation_reason = ?, cancelled_at = ?, updated_at = ?
         WHERE id = ?`,
        [nextPayStatus, input.reason || 'Cancelled by guest', timestamp, timestamp, booking.id]
      );

      await tx.execute(
        `UPDATE payments
         SET status = ?, notes = ?, updated_at = ?
         WHERE booking_id = ?`,
        [nextPayStatus, 'Booking cancelled', timestamp, booking.id]
      );

      return tx.queryOne(
        `SELECT b.*, r.name AS room_name, r.room_type
         FROM bookings b JOIN rooms r ON r.id = b.room_id
         WHERE b.id = ?`,
        [booking.id]
      );
    });

    res.json({ booking: updated, message: 'Reservation has been cancelled.' });
  } catch (err) {
    next(err);
  }
});

export default router;
