import crypto from 'node:crypto';
import { db } from '../config/db.ts';

export interface PriceBreakdown {
  nights: number;
  pricePerNight: number;
  numRooms: number;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export async function getTaxRatePercent(): Promise<number> {
  const row = await db.queryOne<{ setting_value: string }>(
    'SELECT setting_value FROM hotel_settings WHERE setting_key = ?',
    ['tax_rate_percent']
  );
  const parsed = Number(row?.setting_value ?? 12);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 50 ? parsed : 12;
}

export function calculatePricing(
  pricePerNight: number,
  nights: number,
  numRooms: number,
  taxRatePercent: number
): PriceBreakdown {
  const subtotal = Number((pricePerNight * nights * numRooms).toFixed(2));
  const taxAmount = Number(((subtotal * taxRatePercent) / 100).toFixed(2));
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));
  return {
    nights,
    pricePerNight,
    numRooms,
    subtotal,
    taxRate: taxRatePercent,
    taxAmount,
    totalAmount,
  };
}

export function generateBookingRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BA-${datePart}-${randomPart}`;
}

export function generatePaymentRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PAY-${datePart}-${randomPart}`;
}
