-- =============================================================================
-- Blissful Abode - Hotel Booking Management System
-- Complete MySQL 8.0+ Database Schema & Initial Sample Data
-- =============================================================================
-- Setup Instructions:
--   1. mysql -u root -p < database/schema.sql
--   2. Set MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
--      in your .env file.
--   3. For the initial Admin account, set ADMIN_EMAIL and ADMIN_PASSWORD in .env
--      (the backend hashes it with bcrypt on startup), or complete the inline
--      first-run Admin Setup screen at /admin/setup.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS blissful_abode
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE blissful_abode;

-- -----------------------------------------------------------------------------
-- 1. users (Customers & Admins)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  address VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  reset_token_hash VARCHAR(255) DEFAULT NULL,
  reset_token_expires DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_email (email)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 2. rooms
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rooms (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  room_type ENUM('Standard Room', 'Deluxe Room', 'Premium Room', 'Executive Suite', 'Family Suite') NOT NULL,
  description TEXT NOT NULL,
  price_per_night DECIMAL(10,2) NOT NULL CHECK (price_per_night >= 0),
  max_guests INT UNSIGNED NOT NULL DEFAULT 2,
  max_adults INT UNSIGNED NOT NULL DEFAULT 2,
  max_children INT UNSIGNED NOT NULL DEFAULT 1,
  bed_type VARCHAR(80) NOT NULL,
  area_sqft INT UNSIGNED NOT NULL DEFAULT 320,
  total_units INT UNSIGNED NOT NULL DEFAULT 4,
  amenities JSON NOT NULL,
  primary_image VARCHAR(255) NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('available', 'maintenance', 'inactive') NOT NULL DEFAULT 'available',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rooms_type (room_type),
  INDEX idx_rooms_status (status),
  INDEX idx_rooms_price (price_per_night)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 3. room_images
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS room_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id INT UNSIGNED NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  caption VARCHAR(180) DEFAULT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_room_images_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE CASCADE,
  INDEX idx_room_images_room (room_id)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 4. bookings
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_ref VARCHAR(32) NOT NULL UNIQUE,
  user_id INT UNSIGNED DEFAULT NULL,
  room_id INT UNSIGNED NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(160) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nights INT UNSIGNED NOT NULL,
  adults INT UNSIGNED NOT NULL DEFAULT 1,
  children INT UNSIGNED NOT NULL DEFAULT 0,
  num_rooms INT UNSIGNED NOT NULL DEFAULT 1,
  price_per_night DECIMAL(10,2) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  tax_rate DECIMAL(5,2) NOT NULL,
  tax_amount DECIMAL(10,2) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  special_requests TEXT DEFAULT NULL,
  status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') NOT NULL DEFAULT 'pending',
  payment_method ENUM('pay_at_hotel', 'online_gateway') NOT NULL DEFAULT 'pay_at_hotel',
  payment_status ENUM('pending', 'awaiting_payment', 'completed', 'refunded', 'failed') NOT NULL DEFAULT 'pending',
  cancellation_reason VARCHAR(255) DEFAULT NULL,
  cancelled_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_booking_dates CHECK (check_out > check_in),
  CONSTRAINT fk_bookings_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_bookings_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE RESTRICT,
  INDEX idx_bookings_dates (room_id, check_in, check_out, status),
  INDEX idx_bookings_user (user_id),
  INDEX idx_bookings_status (status),
  INDEX idx_bookings_created (created_at)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 5. payments
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_ref VARCHAR(40) NOT NULL UNIQUE,
  booking_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED DEFAULT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'USD',
  method ENUM('pay_at_hotel', 'razorpay', 'stripe', 'card', 'bank_transfer') NOT NULL DEFAULT 'pay_at_hotel',
  status ENUM('pending', 'awaiting_payment', 'completed', 'refunded', 'failed') NOT NULL DEFAULT 'pending',
  gateway_order_id VARCHAR(120) DEFAULT NULL,
  gateway_payment_id VARCHAR(120) DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  paid_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_payments_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  INDEX idx_payments_status (status),
  INDEX idx_payments_booking (booking_id)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 6. reviews
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id INT UNSIGNED DEFAULT NULL,
  user_id INT UNSIGNED DEFAULT NULL,
  guest_name VARCHAR(120) NOT NULL,
  guest_location VARCHAR(100) DEFAULT NULL,
  rating TINYINT UNSIGNED NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title VARCHAR(140) DEFAULT NULL,
  comment TEXT NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  INDEX idx_reviews_published (is_published, created_at)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 7. contact_messages (Website Contact Form Inquiries)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(40) DEFAULT NULL,
  subject VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'read', 'replied') NOT NULL DEFAULT 'new',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- 8. hotel_settings
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hotel_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================================
-- Sample Seed Data
-- =============================================================================

INSERT INTO hotel_settings (setting_key, setting_value) VALUES
  ('hotel_name', 'Blissful Abode'),
  ('tagline', 'Your Comfort, Our Priority.'),
  ('tax_rate_percent', '12'),
  ('currency_symbol', '$'),
  ('currency_code', 'USD'),
  ('check_in_time', '3:00 PM'),
  ('check_out_time', '11:00 AM'),
  ('cancellation_hours', '24'),
  ('contact_email', 'reservations@blissfulabode.com'),
  ('contact_phone', '+1 (415) 890-4210'),
  ('contact_address', '428 Olive Grove Terrace, Carmel Valley, CA 93924')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

INSERT INTO rooms
  (room_code, name, room_type, description, price_per_night, max_guests, max_adults, max_children, bed_type, area_sqft, total_units, amenities, primary_image, is_featured, status)
VALUES
  (
    'BA-STD-101',
    'Courtyard Standard Room',
    'Standard Room',
    'A calm sanctuary dressed in crisp white percale linens, warm limewash plaster, and dark walnut joinery. Designed for unhurried rest with soft morning daylight and quiet courtyard orientation.',
    185.00, 2, 2, 1, '1 Queen Bed', 320, 6,
    JSON_ARRAY('High-Speed Wi-Fi', 'Rain Shower', 'Organic Linen', 'Artisanal Tea Bar', 'Smart Climate Control', 'In-Room Safe'),
    '/src/assets/images/room_standard_suite_1797990463756.jpg', 1, 'available'
  ),
  (
    'BA-DLX-201',
    'Garden Balcony Deluxe Room',
    'Deluxe Room',
    'Generously proportioned with French doors opening onto a private terrace framed by olive trees. Features bespoke oak paneling, a sculptural reading armchair, and morning coffee service.',
    275.00, 3, 2, 1, '1 King Bed', 440, 5,
    JSON_ARRAY('Private Balcony', 'High-Speed Wi-Fi', 'Espresso Machine', 'Rain Shower', 'Soaking Robes', 'Breakfast Included', 'Evening Turndown'),
    '/src/assets/images/room_deluxe_king_1797990465544.jpg', 1, 'available'
  ),
  (
    'BA-PRM-301',
    'Limestone Soaking Premium Room',
    'Premium Room',
    'Corner exposure floods this tranquil retreat with golden afternoon light. Centerpiece freestanding travertine soaking tub sits inside a sunlit limestone alcove overlooking the botanical lawn.',
    365.00, 3, 2, 1, '1 King Bed', 540, 4,
    JSON_ARRAY('Freestanding Soaking Tub', 'Floor-to-Ceiling Windows', 'High-Speed Wi-Fi', 'Breakfast Included', 'Spa Credits', 'Valet Parking', 'Mini Bar'),
    '/src/assets/images/room_premium_panoramic_1797990465287.jpg', 1, 'available'
  ),
  (
    'BA-EXE-401',
    'Olive Terrace Executive Suite',
    'Executive Suite',
    'Our signature parlor-and-bedroom suite divided by handcrafted dark walnut slatted screens. Anchored by a curved ivory bouclé sofa, travertine lounge table, and dedicated concierge service.',
    520.00, 4, 3, 2, '1 King Bed + Lounge Sofa', 780, 3,
    JSON_ARRAY('Separate Living Parlor', 'Private Butler Service', 'Coastal View Terrace', 'Breakfast Included', 'Airport Transfer', 'Spa Access', 'Premium Mini Bar'),
    '/src/assets/images/room_executive_suite_1797990463509.jpg', 1, 'available'
  ),
  (
    'BA-FAM-501',
    'Two-Queen Family Residence Suite',
    'Family Suite',
    'Crafted for effortless family gatherings with two plush queen beds, an expansive sunlit seating lounge, generous walnut storage, and acoustic privacy framed by flowing cream drapery.',
    460.00, 5, 4, 3, '2 Queen Beds', 860, 3,
    JSON_ARRAY('Two Queen Beds', 'Expansive Lounge Area', 'Breakfast for Family', 'Connecting Option', 'High-Speed Wi-Fi', 'Complimentary Cribs', 'Late Checkout'),
    '/src/assets/images/room_family_suite_1797990463598.jpg', 1, 'available'
  ),
  (
    'BA-DLX-202',
    'Veranda Twin Deluxe Room',
    'Deluxe Room',
    'Thoughtfully arranged for companions or colleagues seeking serene separation without compromising comfort. Soft beige wool rugs, warm brass reading sconces, and quiet garden terrace access.',
    265.00, 2, 2, 0, '2 Twin Beds', 430, 4,
    JSON_ARRAY('Garden Terrace', 'Work Desk', 'High-Speed Wi-Fi', 'Espresso Machine', 'Rain Shower', 'Breakfast Included'),
    '/src/assets/images/room_standard_suite_1797990463756.jpg', 0, 'available'
  )
ON DUPLICATE KEY UPDATE name = VALUES(name);
