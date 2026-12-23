import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : ephemeralJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mysql: {
    host: (process.env.MYSQL_HOST || '').trim(),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: (process.env.MYSQL_USER || '').trim(),
    password: process.env.MYSQL_PASSWORD || '',
    database: (process.env.MYSQL_DATABASE || 'blissful_abode').trim(),
  },
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  paymentGatewayProvider: (process.env.PAYMENT_GATEWAY_PROVIDER || '').trim().toLowerCase(),
  hasPaymentGateway: Boolean(
    (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ||
    process.env.STRIPE_SECRET_KEY
  ),
};

export const useMysql = Boolean(env.mysql.host && env.mysql.user);
