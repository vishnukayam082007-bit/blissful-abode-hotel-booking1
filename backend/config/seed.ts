import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, nowSql } from './db.ts';
import { env } from './env.ts';

const IMAGES = {
  hero: '/src/assets/images/hero_blissful_abode_1797990464614.jpg',
  standard: '/src/assets/images/room_standard_suite_1797990463756.jpg',
  deluxe: '/src/assets/images/room_deluxe_king_1797990465544.jpg',
  premium: '/src/assets/images/room_premium_panoramic_1797990465287.jpg',
  executive: '/src/assets/images/room_executive_suite_1797990463509.jpg',
  family: '/src/assets/images/room_family_suite_1797990463598.jpg',
};

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabase(): Promise<void> {
  const timestamp = nowSql();

  // 1. Hotel Settings
  const defaultSettings: [string, string][] = [
    ['hotel_name', 'Blissful Abode'],
    ['tagline', 'Your Comfort, Our Priority.'],
    ['tax_rate_percent', '12'],
    ['currency_symbol', '$'],
    ['currency_code', 'USD'],
    ['check_in_time', '3:00 PM'],
    ['check_out_time', '11:00 AM'],
    ['cancellation_hours', '24'],
    ['contact_email', 'reservations@blissfulabode.com'],
    ['contact_phone', '+1 (415) 890-4210'],
    ['contact_address', '428 Olive Grove Terrace, Carmel Valley, CA 93924'],
  ];

  for (const [key, value] of defaultSettings) {
    const existing = await db.queryOne<{ setting_key: string }>(
      'SELECT setting_key FROM hotel_settings WHERE setting_key = ?',
      [key]
    );
    if (!existing) {
      await db.execute(
        'INSERT INTO hotel_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)',
        [key, value, timestamp]
      );
    }
  }

  // 2. Sync env-configured Admin Account (never hardcode plaintext passwords)
  if (env.adminEmail && env.adminPassword && env.adminPassword.length >= 6) {
    const existingAdmin = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email = ?',
      [env.adminEmail]
    );
    const hash = await bcrypt.hash(env.adminPassword, 10);
    if (existingAdmin) {
      await db.execute(
        'UPDATE users SET password_hash = ?, role = ?, is_active = 1, updated_at = ? WHERE id = ?',
        [hash, 'admin', timestamp, existingAdmin.id]
      );
    } else {
      await db.execute(
        `INSERT INTO users (full_name, email, phone, password_hash, role, address, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, 1, ?, ?)`,
        ['Hotel Administrator', env.adminEmail, '+1 (415) 890-4200', hash, '428 Olive Grove Terrace', timestamp, timestamp]
      );
    }
  }

  // 3. Seed Rooms if table is empty
  const roomCount = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM rooms');
  if (!roomCount || Number(roomCount.cnt) === 0) {
    const rooms = [
      {
        room_code: 'BA-STD-101',
        name: 'Courtyard Standard Room',
        room_type: 'Standard Room',
        description:
          'A calm sanctuary dressed in crisp white percale linens, warm limewash plaster, and dark walnut joinery. Designed for unhurried rest with soft morning daylight and quiet orientation overlooking the inner olive courtyard.',
        price_per_night: 185,
        max_guests: 2,
        max_adults: 2,
        max_children: 1,
        bed_type: '1 Queen Bed',
        area_sqft: 320,
        total_units: 6,
        amenities: ['High-Speed Wi-Fi', 'Rain Shower', 'Organic Linen', 'Artisanal Tea Bar', 'Smart Climate Control', 'In-Room Safe'],
        primary_image: IMAGES.standard,
        is_featured: 1,
        gallery: [
          { url: IMAGES.standard, caption: 'Morning light across the queen bedroom' },
          { url: IMAGES.hero, caption: 'Private courtyard reflecting pool' },
          { url: IMAGES.deluxe, caption: 'Natural plaster & walnut detailing' },
        ],
      },
      {
        room_code: 'BA-DLX-201',
        name: 'Garden Balcony Deluxe Room',
        room_type: 'Deluxe Room',
        description:
          'Generously proportioned with French doors opening onto a private terrace framed by mature olive trees. Features bespoke oak paneling, a sculptural reading armchair, and complimentary morning coffee and pastry service.',
        price_per_night: 275,
        max_guests: 3,
        max_adults: 2,
        max_children: 1,
        bed_type: '1 King Bed',
        area_sqft: 440,
        total_units: 5,
        amenities: ['Private Balcony', 'High-Speed Wi-Fi', 'Espresso Machine', 'Rain Shower', 'Soaking Robes', 'Breakfast Included', 'Evening Turndown'],
        primary_image: IMAGES.deluxe,
        is_featured: 1,
        gallery: [
          { url: IMAGES.deluxe, caption: 'French doors opening to the olive terrace' },
          { url: IMAGES.hero, caption: 'Evening ambiance by the arches' },
          { url: IMAGES.premium, caption: 'Limestone spa bath inspiration' },
        ],
      },
      {
        room_code: 'BA-PRM-301',
        name: 'Limestone Soaking Premium Room',
        room_type: 'Premium Room',
        description:
          'Corner exposure floods this tranquil retreat with golden afternoon light. A centerpiece freestanding travertine soaking tub rests inside a sunlit limestone alcove overlooking the botanical lawn.',
        price_per_night: 365,
        max_guests: 3,
        max_adults: 2,
        max_children: 1,
        bed_type: '1 King Bed',
        area_sqft: 540,
        total_units: 4,
        amenities: ['Freestanding Soaking Tub', 'Floor-to-Ceiling Windows', 'High-Speed Wi-Fi', 'Breakfast Included', 'Spa Credits', 'Valet Parking', 'Mini Bar'],
        primary_image: IMAGES.premium,
        is_featured: 1,
        gallery: [
          { url: IMAGES.premium, caption: 'Freestanding travertine soaking tub with garden view' },
          { url: IMAGES.executive, caption: 'Curated walnut & bouclé material palette' },
          { url: IMAGES.hero, caption: 'Tranquil reflecting pool at dusk' },
        ],
      },
      {
        room_code: 'BA-EXE-401',
        name: 'Olive Terrace Executive Suite',
        room_type: 'Executive Suite',
        description:
          'Our signature parlor-and-bedroom suite separated by handcrafted dark walnut slatted screens. Anchored by a curved ivory bouclé sofa, honed travertine coffee table, and dedicated concierge hospitality.',
        price_per_night: 520,
        max_guests: 4,
        max_adults: 3,
        max_children: 2,
        bed_type: '1 King Bed + Lounge Sofa',
        area_sqft: 780,
        total_units: 3,
        amenities: ['Separate Living Parlor', 'Private Butler Service', 'Coastal View Terrace', 'Breakfast Included', 'Airport Transfer', 'Spa Access', 'Premium Mini Bar'],
        primary_image: IMAGES.executive,
        is_featured: 1,
        gallery: [
          { url: IMAGES.executive, caption: 'Open-plan living parlor and master suite' },
          { url: IMAGES.premium, caption: 'Adjacent sunlit soaking sanctuary' },
          { url: IMAGES.hero, caption: 'Dedicated courtyard entrance' },
        ],
      },
      {
        room_code: 'BA-FAM-501',
        name: 'Two-Queen Family Residence Suite',
        room_type: 'Family Suite',
        description:
          'Crafted for effortless family gatherings with two plush queen beds, an expansive sunlit seating lounge, generous walnut storage, and acoustic privacy framed by flowing cream drapery.',
        price_per_night: 460,
        max_guests: 5,
        max_adults: 4,
        max_children: 3,
        bed_type: '2 Queen Beds',
        area_sqft: 860,
        total_units: 3,
        amenities: ['Two Queen Beds', 'Expansive Lounge Area', 'Breakfast for Family', 'Connecting Option', 'High-Speed Wi-Fi', 'Complimentary Cribs', 'Late Checkout'],
        primary_image: IMAGES.family,
        is_featured: 0,
        gallery: [
          { url: IMAGES.family, caption: 'Two plush queen beds and sunlit lounge' },
          { url: IMAGES.hero, caption: 'Family-friendly courtyard pool terrace' },
          { url: IMAGES.deluxe, caption: 'Garden balcony retreat' },
        ],
      },
      {
        room_code: 'BA-DLX-202',
        name: 'Veranda Twin Deluxe Room',
        room_type: 'Deluxe Room',
        description:
          'Thoughtfully arranged for companions or colleagues seeking serene separation without compromising warmth. Soft beige wool rugs, brass reading sconces, and quiet garden veranda access.',
        price_per_night: 265,
        max_guests: 2,
        max_adults: 2,
        max_children: 0,
        bed_type: '2 Twin Beds',
        area_sqft: 430,
        total_units: 4,
        amenities: ['Garden Terrace', 'Work Desk', 'High-Speed Wi-Fi', 'Espresso Machine', 'Rain Shower', 'Breakfast Included'],
        primary_image: IMAGES.standard,
        is_featured: 0,
        gallery: [
          { url: IMAGES.standard, caption: 'Tailored comfort and warm oak finishes' },
          { url: IMAGES.deluxe, caption: 'Outdoor garden veranda seating' },
        ],
      },
    ];

    for (const r of rooms) {
      const inserted = await db.execute(
        `INSERT INTO rooms (
          room_code, name, room_type, description, price_per_night,
          max_guests, max_adults, max_children, bed_type, area_sqft, total_units,
          amenities, primary_image, is_featured, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', ?, ?)`,
        [
          r.room_code, r.name, r.room_type, r.description, r.price_per_night,
          r.max_guests, r.max_adults, r.max_children, r.bed_type, r.area_sqft, r.total_units,
          JSON.stringify(r.amenities), r.primary_image, r.is_featured, timestamp, timestamp,
        ]
      );

      for (let i = 0; i < r.gallery.length; i += 1) {
        await db.execute(
          `INSERT INTO room_images (room_id, image_url, caption, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [inserted.insertId, r.gallery[i].url, r.gallery[i].caption, i, timestamp]
        );
      }
    }
  }

  // 4. Seed published guest reviews if empty
  const reviewCount = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM reviews');
  if (!reviewCount || Number(reviewCount.cnt) === 0) {
    const firstRooms = await db.query<{ id: number; room_code: string }>('SELECT id, room_code FROM rooms');
    const byCode = new Map(firstRooms.map((r) => [r.room_code, r.id]));

    const reviews = [
      {
        room_code: 'BA-EXE-401',
        guest_name: 'Claire Henderson',
        guest_location: 'San Francisco, CA',
        rating: 5,
        title: 'An architectural pause from the city',
        comment:
          'Every material inside the Olive Terrace Executive Suite feels considered—cool limestone underfoot, warm walnut screens, and genuinely intuitive concierge service. We extended our stay by two nights simply to enjoy the courtyard pool at dusk.',
      },
      {
        room_code: 'BA-PRM-301',
        guest_name: 'Rohan Kulkarni',
        guest_location: 'Seattle, WA',
        rating: 5,
        title: 'Quiet mornings and remarkable craftsmanship',
        comment:
          'The freestanding travertine soaking tub framed by garden greenery made our anniversary unforgettable. Check-in was effortless, breakfast arrived warm and unhurried, and the acoustic calm throughout the property is rare.',
      },
      {
        room_code: 'BA-FAM-501',
        guest_name: 'Elena & Marcus Lindqvist',
        guest_location: 'Chicago, IL',
        rating: 5,
        title: 'Spacious enough for our whole family to unwind',
        comment:
          'Traveling with two children rarely feels this serene. Having a generous living corner beside two plush queen beds meant mornings flowed naturally before exploring the valley.',
      },
      {
        room_code: 'BA-DLX-201',
        guest_name: 'Hannah Sato',
        guest_location: 'Los Angeles, CA',
        rating: 5,
        title: 'Timeless beige and espresso interiors',
        comment:
          'Opening the French doors to olive trees each morning felt like stepping into a private villa. Spotless housekeeping and genuinely thoughtful staff.',
      },
    ];

    for (const rv of reviews) {
      await db.execute(
        `INSERT INTO reviews (room_id, user_id, guest_name, guest_location, rating, title, comment, is_published, created_at)
         VALUES (?, NULL, ?, ?, ?, ?, ?, 1, ?)`,
        [byCode.get(rv.room_code) ?? null, rv.guest_name, rv.guest_location, rv.rating, rv.title, rv.comment, timestamp]
      );
    }
  }

  // 5. Seed initial guest records & booking/payment history (for analytics & admin workflows)
  // Passwords for historical seed guest rows use random unusable hashes (no weak default logins).
  const bookingCount = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM bookings');
  if (!bookingCount || Number(bookingCount.cnt) === 0) {
    const rooms = await db.query<{ id: number; room_code: string; price_per_night: number }>('SELECT id, room_code, price_per_night FROM rooms');
    const byCode = new Map(rooms.map((r) => [r.room_code, r]));
    const today = new Date();

    const seedGuests = [
      { full_name: 'Claire Henderson', email: 'claire.henderson@example.com', phone: '+1 (415) 555-0142', address: 'Pacific Heights, San Francisco' },
      { full_name: 'Rohan Kulkarni', email: 'rohan.kulkarni@example.com', phone: '+1 (206) 555-0198', address: 'Capitol Hill, Seattle' },
      { full_name: 'Elena Lindqvist', email: 'elena.lindqvist@example.com', phone: '+1 (312) 555-0164', address: 'Lincoln Park, Chicago' },
      { full_name: 'David Takahashi', email: 'david.takahashi@example.com', phone: '+1 (310) 555-0117', address: 'Santa Monica, Los Angeles' },
    ];

    const guestIds: Record<string, number> = {};
    for (const g of seedGuests) {
      let existing = await db.queryOne<{ id: number }>('SELECT id FROM users WHERE email = ?', [g.email]);
      if (!existing) {
        const unusableHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
        const res = await db.execute(
          `INSERT INTO users (full_name, email, phone, password_hash, role, address, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'customer', ?, 1, ?, ?)`,
          [g.full_name, g.email, g.phone, unusableHash, g.address, addDays(today, -65) + ' 10:15:00', timestamp]
        );
        guestIds[g.email] = res.insertId;
      } else {
        guestIds[g.email] = existing.id;
      }
    }

    const seedBookings = [
      { ref: 'BA-2026-1001', email: 'claire.henderson@example.com', name: 'Claire Henderson', phone: '+1 (415) 555-0142', code: 'BA-EXE-401', inOff: -48, outOff: -45, adults: 2, children: 0, status: 'checked_out', payStatus: 'completed', method: 'pay_at_hotel', createdOff: -55 },
      { ref: 'BA-2026-1002', email: 'rohan.kulkarni@example.com', name: 'Rohan Kulkarni', phone: '+1 (206) 555-0198', code: 'BA-PRM-301', inOff: -32, outOff: -29, adults: 2, children: 0, status: 'checked_out', payStatus: 'completed', method: 'pay_at_hotel', createdOff: -40 },
      { ref: 'BA-2026-1003', email: 'elena.lindqvist@example.com', name: 'Elena Lindqvist', phone: '+1 (312) 555-0164', code: 'BA-FAM-501', inOff: -18, outOff: -14, adults: 2, children: 2, status: 'checked_out', payStatus: 'completed', method: 'pay_at_hotel', createdOff: -28 },
      { ref: 'BA-2026-1004', email: 'david.takahashi@example.com', name: 'David Takahashi', phone: '+1 (310) 555-0117', code: 'BA-DLX-201', inOff: -1, outOff: 2, adults: 2, children: 0, status: 'checked_in', payStatus: 'completed', method: 'pay_at_hotel', createdOff: -10 },
      { ref: 'BA-2026-1005', email: 'claire.henderson@example.com', name: 'Claire Henderson', phone: '+1 (415) 555-0142', code: 'BA-STD-101', inOff: 4, outOff: 7, adults: 2, children: 0, status: 'confirmed', payStatus: 'pending', method: 'pay_at_hotel', createdOff: -4 },
      { ref: 'BA-2026-1006', email: 'rohan.kulkarni@example.com', name: 'Rohan Kulkarni', phone: '+1 (206) 555-0198', code: 'BA-EXE-401', inOff: 9, outOff: 12, adults: 2, children: 1, status: 'pending', payStatus: 'awaiting_payment', method: 'online_gateway', createdOff: -1 },
    ];

    for (const b of seedBookings) {
      const room = byCode.get(b.code);
      if (!room) continue;
      const nights = Math.max(1, b.outOff - b.inOff);
      const price = Number(room.price_per_night);
      const subtotal = Number((nights * price).toFixed(2));
      const taxRate = 12;
      const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
      const totalAmount = Number((subtotal + taxAmount).toFixed(2));
      const createdAt = addDays(today, b.createdOff) + ' 14:20:00';

      const bRes = await db.execute(
        `INSERT INTO bookings (
          booking_ref, user_id, room_id, customer_name, customer_email, customer_phone,
          check_in, check_out, nights, adults, children, num_rooms,
          price_per_night, subtotal, tax_rate, tax_amount, total_amount,
          special_requests, status, payment_method, payment_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.ref, guestIds[b.email] ?? null, room.id, b.name, b.email, b.phone,
          addDays(today, b.inOff), addDays(today, b.outOff), nights, b.adults, b.children,
          price, subtotal, taxRate, taxAmount, totalAmount,
          b.status === 'confirmed' ? 'Quiet courtyard wing preferred.' : null,
          b.status, b.method, b.payStatus, createdAt, createdAt,
        ]
      );

      await db.execute(
        `INSERT INTO payments (
          payment_ref, booking_id, user_id, amount, currency, method, status, notes, paid_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?, ?)`,
        [
          `PAY-${b.ref.replace('BA-', '')}`,
          bRes.insertId,
          guestIds[b.email] ?? null,
          totalAmount,
          b.method === 'online_gateway' ? 'razorpay' : 'pay_at_hotel',
          b.payStatus,
          b.payStatus === 'completed' ? 'Settled at front desk' : b.payStatus === 'awaiting_payment' ? 'Pending online payment gateway integration' : 'Pay at Hotel upon check-in',
          b.payStatus === 'completed' ? createdAt : null,
          createdAt,
          createdAt,
        ]
      );
    }
  }
}
