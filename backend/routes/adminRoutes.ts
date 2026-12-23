import { Router } from 'express';
import { z } from 'zod';
import { db, nowSql, withTransaction } from '../config/db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import { toCsv } from '../utils/csv.ts';

const router = Router();

router.use(requireAuth, requireRole('admin'));

const updateBookingSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled']),
  cancellationReason: z.string().trim().max(255).optional(),
});

const updatePaymentSchema = z.object({
  status: z.enum(['pending', 'awaiting_payment', 'completed', 'refunded', 'failed']),
  notes: z.string().trim().max(255).optional(),
  gatewayPaymentId: z.string().trim().max(120).optional(),
});

const updateCustomerSchema = z.object({
  isActive: z.boolean(),
});

const updateMessageSchema = z.object({
  status: z.enum(['new', 'read', 'replied']),
});

const updateSettingsSchema = z.object({
  hotel_name: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(160).optional(),
  tax_rate_percent: z.coerce.number().min(0).max(40).optional(),
  check_in_time: z.string().trim().max(40).optional(),
  check_out_time: z.string().trim().max(40).optional(),
  cancellation_hours: z.coerce.number().int().min(0).max(720).optional(),
  contact_email: z.string().trim().email().max(160).optional(),
  contact_phone: z.string().trim().max(40).optional(),
  contact_address: z.string().trim().max(255).optional(),
});

router.get('/overview', async (_req, res, next) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const roomStats = await db.queryOne<{ total_types: number; total_units: number }>(
      `SELECT COUNT(*) AS total_types, COALESCE(SUM(total_units), 0) AS total_units
       FROM rooms WHERE status = 'available'`
    );

    const occupiedRow = await db.queryOne<{ occupied: number }>(
      `SELECT COALESCE(SUM(num_rooms), 0) AS occupied
       FROM bookings
       WHERE status IN ('confirmed', 'checked_in')
         AND check_in < ?
         AND check_out > ?`,
      [tomorrowStr, todayStr]
    );

    const bookingCountRow = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM bookings');
    const customerCountRow = await db.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'"
    );
    const revenueRow = await db.queryOne<{ completed: number; pending: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) AS completed,
         COALESCE(SUM(CASE WHEN status IN ('pending', 'awaiting_payment') THEN amount ELSE 0 END), 0) AS pending
       FROM payments`
    );

    const allBookings = await db.query<{
      created_at: string;
      total_amount: number;
      status: string;
      payment_status: string;
      room_type: string;
      nights: number;
      num_rooms: number;
    }>(
      `SELECT b.created_at, b.total_amount, b.status, b.payment_status, r.room_type, b.nights, b.num_rooms
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       ORDER BY b.created_at ASC`
    );

    const monthMap = new Map<string, { month: string; revenue: number; bookings: number }>();
    const statusMap = new Map<string, number>();
    const typeMap = new Map<string, { roomType: string; bookings: number; revenue: number }>();

    for (const b of allBookings) {
      const monthKey = String(b.created_at).slice(0, 7);
      const entry = monthMap.get(monthKey) || { month: monthKey, revenue: 0, bookings: 0 };
      entry.bookings += 1;
      if (b.status !== 'cancelled') {
        entry.revenue = Number((entry.revenue + Number(b.total_amount)).toFixed(2));
      }
      monthMap.set(monthKey, entry);

      statusMap.set(b.status, (statusMap.get(b.status) || 0) + 1);

      const typeEntry = typeMap.get(b.room_type) || { roomType: b.room_type, bookings: 0, revenue: 0 };
      typeEntry.bookings += 1;
      if (b.status !== 'cancelled') {
        typeEntry.revenue = Number((typeEntry.revenue + Number(b.total_amount)).toFixed(2));
      }
      typeMap.set(b.room_type, typeEntry);
    }

    const recentBookings = await db.query(
      `SELECT b.*, r.name AS room_name, r.room_type
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       ORDER BY b.created_at DESC
       LIMIT 8`
    );

    const totalUnits = Number(roomStats?.total_units || 0);
    const occupiedToday = Math.min(totalUnits, Number(occupiedRow?.occupied || 0));

    res.json({
      stats: {
        totalRoomTypes: Number(roomStats?.total_types || 0),
        totalRooms: totalUnits,
        availableRooms: Math.max(0, totalUnits - occupiedToday),
        occupiedRooms: occupiedToday,
        totalBookings: Number(bookingCountRow?.cnt || 0),
        totalCustomers: Number(customerCountRow?.cnt || 0),
        totalRevenue: Number(revenueRow?.completed || 0),
        pendingRevenue: Number(revenueRow?.pending || 0),
      },
      charts: {
        monthly: Array.from(monthMap.values()),
        byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
        byRoomType: Array.from(typeMap.values()),
      },
      recentBookings,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim();
    const fromDate = String(req.query.from || '').trim();
    const toDate = String(req.query.to || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (status && status !== 'all') {
      where.push('b.status = ?');
      params.push(status);
    }
    if (fromDate) {
      where.push('b.check_in >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      where.push('b.check_out <= ?');
      params.push(toDate);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    let rows = await db.query<{
      id: number;
      booking_ref: string;
      customer_name: string;
      customer_email: string;
      customer_phone: string;
      room_name: string;
      room_type: string;
      check_in: string;
      check_out: string;
      nights: number;
      num_rooms: number;
      total_amount: number;
      status: string;
      payment_method: string;
      payment_status: string;
      created_at: string;
    }>(
      `SELECT b.*, r.name AS room_name, r.room_type, p.payment_ref, p.method AS payment_channel
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       LEFT JOIN payments p ON p.booking_id = b.id
       ${whereSql}
       ORDER BY b.created_at DESC`,
      params
    );

    if (search) {
      rows = rows.filter((b) =>
        b.booking_ref.toLowerCase().includes(search) ||
        b.customer_name.toLowerCase().includes(search) ||
        b.customer_email.toLowerCase().includes(search) ||
        b.room_name.toLowerCase().includes(search)
      );
    }

    const total = rows.length;
    const offset = (page - 1) * limit;

    res.json({
      bookings: rows.slice(offset, offset + limit),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/bookings/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid booking ID.');
    }

    const input = updateBookingSchema.parse(req.body);
    const updated = await withTransaction(async (tx) => {
      const existing = await tx.queryOne<{ id: number; payment_status: string }>(
        'SELECT id, payment_status FROM bookings WHERE id = ?',
        [id]
      );
      if (!existing) {
        throw new HttpError(404, 'Booking not found.');
      }

      const timestamp = nowSql();
      if (input.status === 'cancelled') {
        const nextPay = existing.payment_status === 'completed' ? 'refunded' : 'failed';
        await tx.execute(
          `UPDATE bookings
           SET status = 'cancelled', payment_status = ?, cancellation_reason = ?, cancelled_at = ?, updated_at = ?
           WHERE id = ?`,
          [nextPay, input.cancellationReason || 'Cancelled by administrator', timestamp, timestamp, id]
        );
        await tx.execute(
          'UPDATE payments SET status = ?, updated_at = ? WHERE booking_id = ?',
          [nextPay, timestamp, id]
        );
      } else {
        await tx.execute(
          'UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?',
          [input.status, timestamp, id]
        );
      }

      return tx.queryOne(
        `SELECT b.*, r.name AS room_name, r.room_type
         FROM bookings b JOIN rooms r ON r.id = b.room_id
         WHERE b.id = ?`,
        [id]
      );
    });

    res.json({ booking: updated, message: 'Booking status updated.' });
  } catch (err) {
    next(err);
  }
});

router.get('/customers', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const customers = await db.query<{
      id: number;
      full_name: string;
      email: string;
      phone: string | null;
      address: string | null;
      is_active: number;
      created_at: string;
    }>(
      `SELECT id, full_name, email, phone, address, is_active, created_at
       FROM users
       WHERE role = 'customer'
       ORDER BY created_at DESC`
    );

    const bookings = await db.query<{
      user_id: number | null;
      customer_email: string;
      total_amount: number;
      status: string;
    }>('SELECT user_id, customer_email, total_amount, status FROM bookings');

    let enriched = customers.map((c) => {
      const userBookings = bookings.filter(
        (b) =>
          (b.user_id !== null && Number(b.user_id) === Number(c.id)) ||
          b.customer_email.toLowerCase() === c.email.toLowerCase()
      );
      const totalSpent = userBookings
        .filter((b) => b.status !== 'cancelled')
        .reduce((sum, b) => sum + Number(b.total_amount), 0);
      return {
        ...c,
        is_active: Boolean(Number(c.is_active)),
        booking_count: userBookings.length,
        total_spent: Number(totalSpent.toFixed(2)),
      };
    });

    if (search) {
      enriched = enriched.filter((c) =>
        c.full_name.toLowerCase().includes(search) ||
        c.email.toLowerCase().includes(search) ||
        (c.phone || '').toLowerCase().includes(search)
      );
    }

    res.json({ customers: enriched });
  } catch (err) {
    next(err);
  }
});

router.get('/customers/:id/bookings', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const customer = await db.queryOne<{ id: number; email: string }>(
      "SELECT id, email FROM users WHERE id = ? AND role = 'customer'",
      [id]
    );
    if (!customer) {
      throw new HttpError(404, 'Customer not found.');
    }

    const bookings = await db.query(
      `SELECT b.*, r.name AS room_name, r.room_type
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       WHERE b.user_id = ? OR LOWER(b.customer_email) = LOWER(?)
       ORDER BY b.created_at DESC`,
      [customer.id, customer.email]
    );

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

router.patch('/customers/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = updateCustomerSchema.parse(req.body);
    const resExec = await db.execute(
      "UPDATE users SET is_active = ?, updated_at = ? WHERE id = ? AND role = 'customer'",
      [input.isActive ? 1 : 0, nowSql(), id]
    );
    if (resExec.affectedRows === 0) {
      throw new HttpError(404, 'Customer not found.');
    }
    res.json({ message: input.isActive ? 'Customer account reactivated.' : 'Customer account deactivated.' });
  } catch (err) {
    next(err);
  }
});

router.get('/payments', async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const whereSql = status && status !== 'all' ? 'WHERE p.status = ?' : '';
    const params = status && status !== 'all' ? [status] : [];

    const payments = await db.query(
      `SELECT p.*, b.booking_ref, b.customer_name, b.customer_email, r.name AS room_name
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       JOIN rooms r ON r.id = b.room_id
       ${whereSql}
       ORDER BY p.created_at DESC`,
      params
    );

    const summary = await db.queryOne<{
      completed: number;
      pending: number;
      awaiting_payment: number;
      refunded: number;
    }>(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) AS completed,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending,
         COALESCE(SUM(CASE WHEN status = 'awaiting_payment' THEN amount ELSE 0 END), 0) AS awaiting_payment,
         COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
       FROM payments`
    );

    res.json({
      payments,
      summary: {
        completed: Number(summary?.completed || 0),
        pending: Number(summary?.pending || 0),
        awaiting_payment: Number(summary?.awaiting_payment || 0),
        refunded: Number(summary?.refunded || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/payments/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = updatePaymentSchema.parse(req.body);

    const updated = await withTransaction(async (tx) => {
      const payment = await tx.queryOne<{ id: number; booking_id: number }>(
        'SELECT id, booking_id FROM payments WHERE id = ?',
        [id]
      );
      if (!payment) {
        throw new HttpError(404, 'Payment record not found.');
      }

      const timestamp = nowSql();
      const paidAt = input.status === 'completed' ? timestamp : null;

      await tx.execute(
        `UPDATE payments
         SET status = ?, notes = COALESCE(?, notes), gateway_payment_id = COALESCE(?, gateway_payment_id),
             paid_at = COALESCE(?, paid_at), updated_at = ?
         WHERE id = ?`,
        [input.status, input.notes ?? null, input.gatewayPaymentId ?? null, paidAt, timestamp, id]
      );

      await tx.execute(
        'UPDATE bookings SET payment_status = ?, updated_at = ? WHERE id = ?',
        [input.status, timestamp, payment.booking_id]
      );

      if (input.status === 'completed') {
        await tx.execute(
          "UPDATE bookings SET status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END, updated_at = ? WHERE id = ?",
          [timestamp, payment.booking_id]
        );
      }

      return tx.queryOne('SELECT * FROM payments WHERE id = ?', [id]);
    });

    res.json({ payment: updated, message: 'Payment record updated.' });
  } catch (err) {
    next(err);
  }
});

router.get('/messages', async (_req, res, next) => {
  try {
    const messages = await db.query(
      'SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100'
    );
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.patch('/messages/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = updateMessageSchema.parse(req.body);
    await db.execute('UPDATE contact_messages SET status = ? WHERE id = ?', [input.status, id]);
    res.json({ message: 'Inquiry status updated.' });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const input = updateSettingsSchema.parse(req.body);
    const timestamp = nowSql();
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined) continue;
      const existing = await db.queryOne<{ setting_key: string }>(
        'SELECT setting_key FROM hotel_settings WHERE setting_key = ?',
        [key]
      );
      if (existing) {
        await db.execute(
          'UPDATE hotel_settings SET setting_value = ?, updated_at = ? WHERE setting_key = ?',
          [String(value), timestamp, key]
        );
      } else {
        await db.execute(
          'INSERT INTO hotel_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)',
          [key, String(value), timestamp]
        );
      }
    }
    res.json({ message: 'Hotel settings updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/:type', async (req, res, next) => {
  try {
    const type = String(req.params.type);
    const format = String(req.query.format || 'json');

    let headers: string[] = [];
    let rows: Record<string, unknown>[] = [];
    let csvRows: unknown[][] = [];
    let title = 'Report';

    if (type === 'daily_bookings') {
      title = 'Daily Booking Report';
      headers = ['Date', 'Bookings', 'Rooms Booked', 'Revenue (USD)', 'Cancelled'];
      const raw = await db.query<{
        created_at: string;
        num_rooms: number;
        total_amount: number;
        status: string;
      }>('SELECT created_at, num_rooms, total_amount, status FROM bookings ORDER BY created_at DESC');

      const map = new Map<string, { date: string; bookings: number; rooms: number; revenue: number; cancelled: number }>();
      for (const b of raw) {
        const date = String(b.created_at).slice(0, 10);
        const cur = map.get(date) || { date, bookings: 0, rooms: 0, revenue: 0, cancelled: 0 };
        cur.bookings += 1;
        cur.rooms += Number(b.num_rooms);
        if (b.status === 'cancelled') cur.cancelled += 1;
        else cur.revenue = Number((cur.revenue + Number(b.total_amount)).toFixed(2));
        map.set(date, cur);
      }
      rows = Array.from(map.values());
      csvRows = rows.map((r) => [r.date, r.bookings, r.rooms, r.revenue, r.cancelled]);
    } else if (type === 'monthly_revenue') {
      title = 'Monthly Revenue Report';
      headers = ['Month', 'Total Bookings', 'Completed Revenue (USD)', 'Projected Revenue (USD)'];
      const raw = await db.query<{
        created_at: string;
        total_amount: number;
        status: string;
        payment_status: string;
      }>('SELECT created_at, total_amount, status, payment_status FROM bookings ORDER BY created_at ASC');

      const map = new Map<string, { month: string; bookings: number; completed: number; projected: number }>();
      for (const b of raw) {
        const month = String(b.created_at).slice(0, 7);
        const cur = map.get(month) || { month, bookings: 0, completed: 0, projected: 0 };
        cur.bookings += 1;
        if (b.status !== 'cancelled') {
          cur.projected = Number((cur.projected + Number(b.total_amount)).toFixed(2));
          if (b.payment_status === 'completed') {
            cur.completed = Number((cur.completed + Number(b.total_amount)).toFixed(2));
          }
        }
        map.set(month, cur);
      }
      rows = Array.from(map.values());
      csvRows = rows.map((r) => [r.month, r.bookings, r.completed, r.projected]);
    } else if (type === 'yearly_revenue') {
      title = 'Yearly Revenue Report';
      headers = ['Year', 'Total Bookings', 'Completed Revenue (USD)', 'Projected Revenue (USD)'];
      const raw = await db.query<{
        created_at: string;
        total_amount: number;
        status: string;
        payment_status: string;
      }>('SELECT created_at, total_amount, status, payment_status FROM bookings ORDER BY created_at ASC');

      const map = new Map<string, { year: string; bookings: number; completed: number; projected: number }>();
      for (const b of raw) {
        const year = String(b.created_at).slice(0, 4);
        const cur = map.get(year) || { year, bookings: 0, completed: 0, projected: 0 };
        cur.bookings += 1;
        if (b.status !== 'cancelled') {
          cur.projected = Number((cur.projected + Number(b.total_amount)).toFixed(2));
          if (b.payment_status === 'completed') {
            cur.completed = Number((cur.completed + Number(b.total_amount)).toFixed(2));
          }
        }
        map.set(year, cur);
      }
      rows = Array.from(map.values());
      csvRows = rows.map((r) => [r.year, r.bookings, r.completed, r.projected]);
    } else if (type === 'room_occupancy') {
      title = 'Room Occupancy Report';
      headers = ['Room Code', 'Room Name', 'Category', 'Inventory Units', 'Total Bookings', 'Booked Room Nights', 'Revenue (USD)'];
      const rooms = await db.query<{ id: number; room_code: string; name: string; room_type: string; total_units: number }>(
        'SELECT id, room_code, name, room_type, total_units FROM rooms ORDER BY price_per_night ASC'
      );
      const bookings = await db.query<{ room_id: number; nights: number; num_rooms: number; total_amount: number; status: string }>(
        'SELECT room_id, nights, num_rooms, total_amount, status FROM bookings'
      );

      rows = rooms.map((room) => {
        const active = bookings.filter((b) => Number(b.room_id) === Number(room.id) && b.status !== 'cancelled');
        const nights = active.reduce((s, b) => s + Number(b.nights) * Number(b.num_rooms), 0);
        const revenue = Number(active.reduce((s, b) => s + Number(b.total_amount), 0).toFixed(2));
        return {
          room_code: room.room_code,
          name: room.name,
          room_type: room.room_type,
          total_units: room.total_units,
          bookings: active.length,
          booked_nights: nights,
          revenue,
        };
      });
      csvRows = rows.map((r) => [r.room_code, r.name, r.room_type, r.total_units, r.bookings, r.booked_nights, r.revenue]);
    } else if (type === 'customer_bookings') {
      title = 'Customer Booking Report';
      headers = ['Booking Ref', 'Customer Name', 'Email', 'Phone', 'Room', 'Check-in', 'Check-out', 'Nights', 'Total (USD)', 'Status', 'Payment Status'];
      const raw = await db.query<{
        booking_ref: string;
        customer_name: string;
        customer_email: string;
        customer_phone: string;
        room_name: string;
        check_in: string;
        check_out: string;
        nights: number;
        total_amount: number;
        status: string;
        payment_status: string;
      }>(
        `SELECT b.booking_ref, b.customer_name, b.customer_email, b.customer_phone,
                r.name AS room_name, b.check_in, b.check_out, b.nights, b.total_amount,
                b.status, b.payment_status
         FROM bookings b
         JOIN rooms r ON r.id = b.room_id
         ORDER BY b.created_at DESC`
      );
      rows = raw;
      csvRows = raw.map((r) => [
        r.booking_ref, r.customer_name, r.customer_email, r.customer_phone,
        r.room_name, r.check_in, r.check_out, r.nights, r.total_amount, r.status, r.payment_status,
      ]);
    } else if (type === 'payments') {
      title = 'Payment Ledger Report';
      headers = ['Payment Ref', 'Booking Ref', 'Guest', 'Amount (USD)', 'Method', 'Status', 'Notes', 'Paid At', 'Created At'];
      const raw = await db.query<{
        payment_ref: string;
        booking_ref: string;
        customer_name: string;
        amount: number;
        method: string;
        status: string;
        notes: string | null;
        paid_at: string | null;
        created_at: string;
      }>(
        `SELECT p.payment_ref, b.booking_ref, b.customer_name, p.amount, p.method, p.status, p.notes, p.paid_at, p.created_at
         FROM payments p
         JOIN bookings b ON b.id = p.booking_id
         ORDER BY p.created_at DESC`
      );
      rows = raw;
      csvRows = raw.map((r) => [
        r.payment_ref, r.booking_ref, r.customer_name, r.amount, r.method, r.status, r.notes || '', r.paid_at || '', r.created_at,
      ]);
    } else {
      throw new HttpError(400, 'Unknown report type.');
    }

    if (format === 'csv') {
      const csv = toCsv(headers, csvRows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="blissful-abode-${type}.csv"`);
      res.send(csv);
      return;
    }

    res.json({ title, type, headers, rows });
  } catch (err) {
    next(err);
  }
});

export default router;
