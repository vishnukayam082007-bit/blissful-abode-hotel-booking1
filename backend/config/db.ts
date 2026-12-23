import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { DatabaseSync } from 'node:sqlite';
import { env, useMysql } from './env.ts';

export type SqlParam = string | number | boolean | null | undefined;

export interface ExecuteResult {
  insertId: number;
  affectedRows: number;
}

export interface DbClient {
  query<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | null>;
  execute(sql: string, params?: SqlParam[]): Promise<ExecuteResult>;
}

export type DbDialect = 'mysql' | 'sqlite';
export const activeDialect: DbDialect = useMysql ? 'mysql' : 'sqlite';

let mysqlPool: Pool | null = null;
let sqliteDb: DatabaseSync | null = null;
let sqliteTxChain: Promise<void> = Promise.resolve();

function normalizeParams(params: SqlParam[] = []): (string | number | null)[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    return value;
  });
}

function getSqliteDb(): DatabaseSync {
  if (!sqliteDb) {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'blissful_abode.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
    sqliteDb.exec('PRAGMA busy_timeout = 5000;');
  }
  return sqliteDb;
}

function getMysqlPool(): Pool {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
    });
  }
  return mysqlPool;
}

function wrapMysqlConnection(conn: Pool | PoolConnection): DbClient {
  return {
    async query<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const [rows] = await conn.execute(sql, normalizeParams(params));
      return rows as T[];
    },
    async queryOne<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const [rows] = await conn.execute(sql, normalizeParams(params));
      const list = rows as T[];
      return list.length > 0 ? list[0] : null;
    },
    async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
      const [result] = await conn.execute(sql, normalizeParams(params));
      const header = result as { insertId?: number; affectedRows?: number };
      return {
        insertId: Number(header.insertId || 0),
        affectedRows: Number(header.affectedRows || 0),
      };
    },
  };
}

function createSqliteClient(): DbClient {
  return {
    async query<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const stmt = getSqliteDb().prepare(sql);
      return stmt.all(...normalizeParams(params)) as T[];
    },
    async queryOne<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const stmt = getSqliteDb().prepare(sql);
      const row = stmt.get(...normalizeParams(params)) as T | undefined;
      return row ?? null;
    },
    async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
      const stmt = getSqliteDb().prepare(sql);
      const result = stmt.run(...normalizeParams(params)) as {
        lastInsertRowid?: number | bigint;
        changes?: number | bigint;
      };
      return {
        insertId: Number(result.lastInsertRowid || 0),
        affectedRows: Number(result.changes || 0),
      };
    },
  };
}

export const db: DbClient = {
  async query<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    if (useMysql) {
      return wrapMysqlConnection(getMysqlPool()).query<T>(sql, params);
    }
    return createSqliteClient().query<T>(sql, params);
  },
  async queryOne<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    if (useMysql) {
      return wrapMysqlConnection(getMysqlPool()).queryOne<T>(sql, params);
    }
    return createSqliteClient().queryOne<T>(sql, params);
  },
  async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
    if (useMysql) {
      return wrapMysqlConnection(getMysqlPool()).execute(sql, params);
    }
    return createSqliteClient().execute(sql, params);
  },
};

export async function withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
  if (useMysql) {
    const conn = await getMysqlPool().getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(wrapMysqlConnection(conn));
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  // Serialize SQLite transactions cleanly across concurrent HTTP requests
  let release!: () => void;
  const previous = sqliteTxChain;
  sqliteTxChain = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;
  const sqlite = getSqliteDb();
  try {
    sqlite.exec('BEGIN IMMEDIATE;');
    const result = await fn(createSqliteClient());
    sqlite.exec('COMMIT;');
    return result;
  } catch (error) {
    try {
      sqlite.exec('ROLLBACK;');
    } catch {
      // Ignore rollback error if transaction already closed
    }
    throw error;
  } finally {
    release();
  }
}

export async function ensureSchema(): Promise<void> {
  if (useMysql) {
    const pool = getMysqlPool();
    await pool.query(`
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
        reset_token_expires VARCHAR(40) DEFAULT NULL,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rooms (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        room_code VARCHAR(24) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        room_type VARCHAR(60) NOT NULL,
        description TEXT NOT NULL,
        price_per_night DECIMAL(10,2) NOT NULL,
        max_guests INT UNSIGNED NOT NULL DEFAULT 2,
        max_adults INT UNSIGNED NOT NULL DEFAULT 2,
        max_children INT UNSIGNED NOT NULL DEFAULT 1,
        bed_type VARCHAR(80) NOT NULL,
        area_sqft INT UNSIGNED NOT NULL DEFAULT 320,
        total_units INT UNSIGNED NOT NULL DEFAULT 4,
        amenities TEXT NOT NULL,
        primary_image VARCHAR(255) NOT NULL,
        is_featured TINYINT(1) NOT NULL DEFAULT 0,
        status VARCHAR(32) NOT NULL DEFAULT 'available',
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS room_images (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        room_id INT UNSIGNED NOT NULL,
        image_url VARCHAR(255) NOT NULL,
        caption VARCHAR(180) DEFAULT NULL,
        sort_order INT UNSIGNED NOT NULL DEFAULT 0,
        created_at VARCHAR(32) NOT NULL,
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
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
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        payment_method VARCHAR(32) NOT NULL DEFAULT 'pay_at_hotel',
        payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
        cancellation_reason VARCHAR(255) DEFAULT NULL,
        cancelled_at VARCHAR(32) DEFAULT NULL,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        payment_ref VARCHAR(40) NOT NULL UNIQUE,
        booking_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED DEFAULT NULL,
        amount DECIMAL(10,2) NOT NULL,
        currency VARCHAR(8) NOT NULL DEFAULT 'USD',
        method VARCHAR(32) NOT NULL DEFAULT 'pay_at_hotel',
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        gateway_order_id VARCHAR(120) DEFAULT NULL,
        gateway_payment_id VARCHAR(120) DEFAULT NULL,
        notes VARCHAR(255) DEFAULT NULL,
        paid_at VARCHAR(32) DEFAULT NULL,
        created_at VARCHAR(32) NOT NULL,
        updated_at VARCHAR(32) NOT NULL,
        FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        room_id INT UNSIGNED DEFAULT NULL,
        user_id INT UNSIGNED DEFAULT NULL,
        guest_name VARCHAR(120) NOT NULL,
        guest_location VARCHAR(100) DEFAULT NULL,
        rating TINYINT UNSIGNED NOT NULL,
        title VARCHAR(140) DEFAULT NULL,
        comment TEXT NOT NULL,
        is_published TINYINT(1) NOT NULL DEFAULT 1,
        created_at VARCHAR(32) NOT NULL,
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS contact_messages (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL,
        phone VARCHAR(40) DEFAULT NULL,
        subject VARCHAR(160) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'new',
        created_at VARCHAR(32) NOT NULL
      ) ENGINE=InnoDB;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS hotel_settings (
        setting_key VARCHAR(80) PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at VARCHAR(32) NOT NULL
      ) ENGINE=InnoDB;
    `);
    return;
  }

  const sqlite = getSqliteDb();
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      address TEXT DEFAULT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      reset_token_hash TEXT DEFAULT NULL,
      reset_token_expires TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      room_type TEXT NOT NULL,
      description TEXT NOT NULL,
      price_per_night REAL NOT NULL CHECK (price_per_night >= 0),
      max_guests INTEGER NOT NULL DEFAULT 2,
      max_adults INTEGER NOT NULL DEFAULT 2,
      max_children INTEGER NOT NULL DEFAULT 1,
      bed_type TEXT NOT NULL,
      area_sqft INTEGER NOT NULL DEFAULT 320,
      total_units INTEGER NOT NULL DEFAULT 4,
      amenities TEXT NOT NULL,
      primary_image TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'inactive')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT DEFAULT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_ref TEXT NOT NULL UNIQUE,
      user_id INTEGER DEFAULT NULL,
      room_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      nights INTEGER NOT NULL,
      adults INTEGER NOT NULL DEFAULT 1,
      children INTEGER NOT NULL DEFAULT 0,
      num_rooms INTEGER NOT NULL DEFAULT 1,
      price_per_night REAL NOT NULL,
      subtotal REAL NOT NULL,
      tax_rate REAL NOT NULL,
      tax_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      special_requests TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled')),
      payment_method TEXT NOT NULL DEFAULT 'pay_at_hotel' CHECK (payment_method IN ('pay_at_hotel', 'online_gateway')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'awaiting_payment', 'completed', 'refunded', 'failed')),
      cancellation_reason TEXT DEFAULT NULL,
      cancelled_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (check_out > check_in),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_ref TEXT NOT NULL UNIQUE,
      booking_id INTEGER NOT NULL,
      user_id INTEGER DEFAULT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      method TEXT NOT NULL DEFAULT 'pay_at_hotel',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'awaiting_payment', 'completed', 'refunded', 'failed')),
      gateway_order_id TEXT DEFAULT NULL,
      gateway_payment_id TEXT DEFAULT NULL,
      notes TEXT DEFAULT NULL,
      paid_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER DEFAULT NULL,
      user_id INTEGER DEFAULT NULL,
      guest_name TEXT NOT NULL,
      guest_location TEXT DEFAULT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title TEXT DEFAULT NULL,
      comment TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hotel_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(room_id, check_in, check_out, status);
    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);
    CREATE INDEX IF NOT EXISTS idx_room_images_room ON room_images(room_id);
  `);
}

export function nowSql(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}
