import React, { useState } from 'react';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Booking } from '../types';

export function LookupBookingPage() {
  const { notify } = useToast();
  const [bookingRef, setBookingRef] = useState('');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reason, setReason] = useState('');

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setBooking(null);
    setConfirmCancel(false);
    try {
      const res = await apiRequest<{ booking: Booking }>('/api/bookings/lookup', {
        method: 'POST',
        body: { bookingRef: bookingRef.trim(), email: email.trim() },
      });
      setBooking(res.booking);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reservation not found.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    try {
      const res = await apiRequest<{ booking: Booking; message: string }>(
        `/api/bookings/${encodeURIComponent(booking.booking_ref)}/cancel`,
        {
          method: 'PATCH',
          body: { email: email.trim(), reason },
        }
      );
      setBooking(res.booking);
      setConfirmCancel(false);
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to cancel reservation.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-14 sm:py-20">
      <div className="max-w-2xl mx-auto px-5 sm:px-8">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#7A583B] mb-2">Reservation Lookup</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Manage Your Booking</h1>
          <p className="mt-2 text-sm text-[#5C4F43]">
            Enter your unique booking reference ID and reservation email to review stay details or request a cancellation.
          </p>
        </div>

        <form onSubmit={handleLookup} className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lk-ref" className="block text-xs font-medium text-[#6E6053] mb-1">Booking Reference</label>
              <input
                id="lk-ref"
                type="text"
                required
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value)}
                placeholder="BA-2026-1005"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
            <div>
              <label htmlFor="lk-email" className="block text-xs font-medium text-[#6E6053] mb-1">Reservation Email</label>
              <input
                id="lk-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
          >
            {loading ? 'Searching...' : 'Find Reservation'}
          </button>
        </form>

        {booking && (
          <div className="mt-8 bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFE8DC]">
              <div>
                <p className="font-mono text-xs text-[#7A583B]">{booking.booking_ref}</p>
                <h2 className="font-serif text-2xl text-[#2B1E16] mt-1">{booking.room_name}</h2>
              </div>
              <div className="flex items-center gap-3">
                <BookingStatusLabel status={booking.status} />
                <span className="text-[#D8CBB8]">|</span>
                <PaymentStatusLabel status={booking.payment_status} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#6E6053]">Check-in</p>
                <p className="font-medium text-[#2B1E16] tabular-nums">{booking.check_in}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053]">Check-out</p>
                <p className="font-medium text-[#2B1E16] tabular-nums">{booking.check_out}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053]">Nights</p>
                <p className="font-medium text-[#2B1E16] tabular-nums">{booking.nights}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053]">Total</p>
                <p className="font-mono font-medium text-[#2B1E16] tabular-nums">${Number(booking.total_amount).toFixed(2)}</p>
              </div>
            </div>

            {(booking.status === 'pending' || booking.status === 'confirmed') && (
              <div className="pt-4 border-t border-[#EFE8DC]">
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="text-xs font-medium text-[#9B2C2C] border border-[#E8C5C5] px-4 py-2 hover:bg-[#FFF5F5]"
                  >
                    Cancel Reservation
                  </button>
                ) : (
                  <div className="space-y-3 bg-[#FFF8F6] border border-[#E8C5C5] p-4">
                    <p className="text-xs text-[#7A2323]">Please confirm cancellation. Optionally share a reason below.</p>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Reason for cancellation (optional)"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E8C5C5]"
                    />
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={cancelling}
                        onClick={handleCancel}
                        className="px-4 py-2 bg-[#9B2C2C] text-white text-xs font-medium hover:bg-[#7A2323]"
                      >
                        {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="px-4 py-2 border border-[#D8CBB8] text-xs font-medium text-[#2B1E16]"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
