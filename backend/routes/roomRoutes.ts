import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { db, nowSql } from '../config/db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { uploadRoomImage, uploadsDir } from '../middleware/upload.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import { isValidDateStr } from '../utils/pricing.ts';

const router = Router();

const ROOM_TYPES = [
  'Standard Room',
  'Deluxe Room',
  'Premium Room',
  'Executive Suite',
  'Family Suite',
] as const;

const roomSchema = z.object({
  room_code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(3).max(120),
  room_type: z.enum(ROOM_TYPES),
  description: z.string().trim().min(10).max(2000),
  price_per_night: z.coerce.number().positive().max(50000),
  max_guests: z.coerce.number().int().min(1).max(16),
  max_adults: z.coerce.number().int().min(1).max(16),
  max_children: z.coerce.number().int().min(0).max(12),
  bed_type: z.string().trim().min(2).max(80),
  area_sqft: z.coerce.number().int().min(100).max(10000),
  total_units: z.coerce.number().int().min(1).max(200),
  amenities: z.array(z.string().trim().min(1).max(60)).min(1),
  primary_image: z.string().trim().min(1).max(255),
  is_featured: z.coerce.boolean().optional().default(false),
  status: z.enum(['available', 'maintenance', 'inactive']).optional().default('available'),
});

const safeImageUrl = (url: string): boolean => {
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

function parseAmenities(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return raw.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

interface RawRoom {
  id: number;
  room_code: string;
  name: string;
  room_type: string;
  description: string;
  price_per_night: number;
  max_guests: number;
  max_adults: number;
  max_children: number;
  bed_type: string;
  area_sqft: number;
  total_units: number;
  amenities: string;
  primary_image: string;
  is_featured: number;
  status: 'available' | 'maintenance' | 'inactive';
  created_at: string;
  updated_at: string;
}

function formatRoom(row: RawRoom, availableUnits?: number) {
  return {
    ...row,
    price_per_night: Number(row.price_per_night),
    max_guests: Number(row.max_guests),
    max_adults: Number(row.max_adults),
    max_children: Number(row.max_children),
    area_sqft: Number(row.area_sqft),
    total_units: Number(row.total_units),
    is_featured: Boolean(Number(row.is_featured)),
    amenities: parseAmenities(row.amenities),
    available_units: availableUnits !== undefined ? availableUnits : Number(row.total_units),
  };
}

async function getBookedUnitsMap(checkIn: string, checkOut: string): Promise<Map<number, number>> {
  const rows = await db.query<{ room_id: number; booked: number }>(
    `SELECT room_id, COALESCE(SUM(num_rooms), 0) AS booked
     FROM bookings
     WHERE status IN ('pending', 'confirmed', 'checked_in')
       AND check_in < ?
       AND check_out > ?
     GROUP BY room_id`,
    [checkOut, checkIn]
  );
  const map = new Map<number, number>();
  for (const r of rows) {
    map.set(Number(r.room_id), Number(r.booked || 0));
  }
  return map;
}

router.get('/', async (req, res, next) => {
  try {
    const type = String(req.query.type || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const checkIn = String(req.query.checkIn || '').trim();
    const checkOut = String(req.query.checkOut || '').trim();
    const adults = Math.max(0, Number(req.query.adults || 0));
    const children = Math.max(0, Number(req.query.children || 0));
    const requestedRooms = Math.max(1, Number(req.query.rooms || 1));
    const featured = req.query.featured === 'true' || req.query.featured === '1';
    const includeInactive = req.query.includeAll === 'true';
    const sort = String(req.query.sort || 'featured');
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (!includeInactive) {
      where.push("status != 'inactive'");
    }
    if (type && type !== 'All') {
      where.push('room_type = ?');
      params.push(type);
    }
    if (featured) {
      where.push('is_featured = 1');
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const orderSql =
      sort === 'price_asc' ? 'ORDER BY price_per_night ASC' :
      sort === 'price_desc' ? 'ORDER BY price_per_night DESC' :
      sort === 'area_desc' ? 'ORDER BY area_sqft DESC' :
      'ORDER BY is_featured DESC, price_per_night ASC';

    const rows = await db.query<RawRoom>(
      `SELECT * FROM rooms ${whereSql} ${orderSql}`,
      params
    );

    const hasValidDates =
      checkIn && checkOut && isValidDateStr(checkIn) && isValidDateStr(checkOut) && checkOut > checkIn;

    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const bookedMap = hasValidDates
      ? await getBookedUnitsMap(checkIn, checkOut)
      : await getBookedUnitsMap(todayStr, tomorrowStr);

    let rooms = rows.map((row) => {
      const booked = bookedMap.get(Number(row.id)) || 0;
      const availableUnits = row.status === 'available'
        ? Math.max(0, Number(row.total_units) - booked)
        : 0;
      return formatRoom(row, availableUnits);
    });

    if (search) {
      rooms = rooms.filter((r) =>
        r.name.toLowerCase().includes(search) ||
        r.room_type.toLowerCase().includes(search) ||
        r.description.toLowerCase().includes(search) ||
        r.amenities.some((a) => a.toLowerCase().includes(search))
      );
    }

    if (adults > 0 || children > 0) {
      const totalGuests = adults + children;
      rooms = rooms.filter((r) =>
        r.max_adults * requestedRooms >= adults &&
        r.max_guests * requestedRooms >= totalGuests
      );
    }

    if (hasValidDates) {
      rooms = rooms.filter((r) => r.available_units >= requestedRooms);
    }

    const total = rooms.length;
    const offset = (page - 1) * limit;
    const paged = rooms.slice(offset, offset + limit);

    res.json({
      rooms: paged,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      searchContext: {
        checkIn: hasValidDates ? checkIn : null,
        checkOut: hasValidDates ? checkOut : null,
        adults,
        children,
        rooms: requestedRooms,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid room ID.');
    }

    const row = await db.queryOne<RawRoom>('SELECT * FROM rooms WHERE id = ?', [id]);
    if (!row) {
      throw new HttpError(404, 'Room not found.');
    }

    const checkIn = String(req.query.checkIn || '').trim();
    const checkOut = String(req.query.checkOut || '').trim();
    const hasDates = checkIn && checkOut && isValidDateStr(checkIn) && isValidDateStr(checkOut) && checkOut > checkIn;
    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const bookedMap = hasDates
      ? await getBookedUnitsMap(checkIn, checkOut)
      : await getBookedUnitsMap(todayStr, tomorrowStr);

    const availableUnits = row.status === 'available'
      ? Math.max(0, Number(row.total_units) - (bookedMap.get(id) || 0))
      : 0;

    const images = await db.query<{ id: number; image_url: string; caption: string | null; sort_order: number }>(
      'SELECT id, image_url, caption, sort_order FROM room_images WHERE room_id = ? ORDER BY sort_order ASC, id ASC',
      [id]
    );

    const reviews = await db.query(
      `SELECT id, guest_name, guest_location, rating, title, comment, created_at
       FROM reviews
       WHERE room_id = ? AND is_published = 1
       ORDER BY created_at DESC`,
      [id]
    );

    res.json({
      room: formatRoom(row, availableUnits),
      images: images.length > 0
        ? images
        : [{ id: 0, image_url: row.primary_image, caption: row.name, sort_order: 0 }],
      reviews,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const input = roomSchema.parse(req.body);
    if (!safeImageUrl(input.primary_image)) {
      throw new HttpError(400, 'Please provide a valid image path or HTTPS URL.');
    }

    const timestamp = nowSql();
    const result = await db.execute(
      `INSERT INTO rooms (
        room_code, name, room_type, description, price_per_night,
        max_guests, max_adults, max_children, bed_type, area_sqft, total_units,
        amenities, primary_image, is_featured, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.room_code, input.name, input.room_type, input.description, input.price_per_night,
        input.max_guests, input.max_adults, input.max_children, input.bed_type, input.area_sqft,
        input.total_units, JSON.stringify(input.amenities), input.primary_image,
        input.is_featured ? 1 : 0, input.status, timestamp, timestamp,
      ]
    );

    await db.execute(
      `INSERT INTO room_images (room_id, image_url, caption, sort_order, created_at)
       VALUES (?, ?, ?, 0, ?)`,
      [result.insertId, input.primary_image, input.name, timestamp]
    );

    const created = await db.queryOne<RawRoom>('SELECT * FROM rooms WHERE id = ?', [result.insertId]);
    res.status(201).json({ room: created ? formatRoom(created) : null });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid room ID.');
    }

    const input = roomSchema.parse(req.body);
    if (!safeImageUrl(input.primary_image)) {
      throw new HttpError(400, 'Please provide a valid image path or HTTPS URL.');
    }

    const existing = await db.queryOne<{ id: number }>('SELECT id FROM rooms WHERE id = ?', [id]);
    if (!existing) {
      throw new HttpError(404, 'Room not found.');
    }

    await db.execute(
      `UPDATE rooms
       SET room_code = ?, name = ?, room_type = ?, description = ?, price_per_night = ?,
           max_guests = ?, max_adults = ?, max_children = ?, bed_type = ?, area_sqft = ?,
           total_units = ?, amenities = ?, primary_image = ?, is_featured = ?, status = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.room_code, input.name, input.room_type, input.description, input.price_per_night,
        input.max_guests, input.max_adults, input.max_children, input.bed_type, input.area_sqft,
        input.total_units, JSON.stringify(input.amenities), input.primary_image,
        input.is_featured ? 1 : 0, input.status, nowSql(), id,
      ]
    );

    const updated = await db.queryOne<RawRoom>('SELECT * FROM rooms WHERE id = ?', [id]);
    res.json({ room: updated ? formatRoom(updated) : null });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid room ID.');
    }

    const activeBooking = await db.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM bookings WHERE room_id = ? AND status IN ('pending', 'confirmed', 'checked_in')",
      [id]
    );
    if (Number(activeBooking?.cnt || 0) > 0) {
      throw new HttpError(409, 'Cannot delete a room with active or upcoming reservations. Mark it inactive instead.');
    }

    const anyBooking = await db.queryOne<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM bookings WHERE room_id = ?',
      [id]
    );
    if (Number(anyBooking?.cnt || 0) > 0) {
      await db.execute("UPDATE rooms SET status = 'inactive', updated_at = ? WHERE id = ?", [nowSql(), id]);
      res.json({ message: 'Room archived because it has historical booking records.', archived: true });
      return;
    }

    await db.execute('DELETE FROM rooms WHERE id = ?', [id]);
    res.json({ message: 'Room deleted successfully.', archived: false });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/images',
  requireAuth,
  requireRole('admin'),
  uploadRoomImage.single('image'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Invalid room ID.');
      }

      const room = await db.queryOne<{ id: number }>('SELECT id FROM rooms WHERE id = ?', [id]);
      if (!room) {
        throw new HttpError(404, 'Room not found.');
      }

      let imageUrl = '';
      if (req.file) {
        imageUrl = `/uploads/${req.file.filename}`;
      } else if (typeof req.body?.imageUrl === 'string' && req.body.imageUrl.trim()) {
        const candidate = req.body.imageUrl.trim();
        if (!safeImageUrl(candidate)) {
          throw new HttpError(400, 'Image URL must be a valid HTTP(S) or local asset path.');
        }
        imageUrl = candidate;
      } else {
        throw new HttpError(400, 'Please upload an image file or provide an image URL.');
      }

      const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 180) : null;
      const setPrimary = req.body?.setPrimary === 'true' || req.body?.setPrimary === true;

      const maxOrder = await db.queryOne<{ ord: number }>(
        'SELECT COALESCE(MAX(sort_order), 0) AS ord FROM room_images WHERE room_id = ?',
        [id]
      );

      const inserted = await db.execute(
        `INSERT INTO room_images (room_id, image_url, caption, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [id, imageUrl, caption, Number(maxOrder?.ord || 0) + 1, nowSql()]
      );

      if (setPrimary) {
        await db.execute('UPDATE rooms SET primary_image = ?, updated_at = ? WHERE id = ?', [imageUrl, nowSql(), id]);
      }

      res.status(201).json({
        image: { id: inserted.insertId, room_id: id, image_url: imageUrl, caption },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id/images/:imageId', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const roomId = Number(req.params.id);
    const imageId = Number(req.params.imageId);
    const image = await db.queryOne<{ id: number; image_url: string }>(
      'SELECT id, image_url FROM room_images WHERE id = ? AND room_id = ?',
      [imageId, roomId]
    );
    if (!image) {
      throw new HttpError(404, 'Image not found.');
    }

    await db.execute('DELETE FROM room_images WHERE id = ?', [imageId]);

    if (image.image_url.startsWith('/uploads/')) {
      const filename = path.basename(image.image_url);
      const resolved = path.resolve(uploadsDir, filename);
      if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    res.json({ message: 'Image removed.' });
  } catch (err) {
    next(err);
  }
});

export default router;
