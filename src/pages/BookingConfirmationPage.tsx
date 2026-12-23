import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Printer } from 'lucide-react';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Booking } from '../types';

export function BookingConfirmationPage() {
  const { ref } = useParams();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const stateBooking = (location.state as { booking?: Booking } | null)?.booking ?? null;

  const [booking, setBooking] = useState<Booking | null>(stateBooking);
  const [loading, setLoading] = useState(!stateBooking);
  const [error, setError] = useState('');

  useEffect(() => {
    if (stateBooking || !ref || !isAuthenticated) {
      setLoading(false);
      return;
    }
    let active = true;
    apiRequest<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(ref)}`)
      .then((res) => {
        if (active) setBooking(res.booking);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not retrieve booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [ref, stateBooking, isAuthenticated]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-24 text-center text-sm text-[#6E6053]">
        Loading reservation details...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#2B1E16]">Reservation Reference</h1>
        <p className="mt-3 text-sm text-[#6E6053]">
          {error || 'To view full booking details, sign in to your account or look up your reservation with your reference ID and email.'}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/lookup-booking" className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium">
            Find Booking
          </Link>
          <Link to="/login" className="px-6 py-2.5 border border-[#2B1E16] text-[#2B1E16] text-sm font-medium">
            Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] py-14 sm:py-20">
      <div className="max-w-3xl mx-auto px-5 sm:px-8">
        <div className="bg-white border border-[#E6DDD0] p-7 sm:p-10">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#E6DDD0]">
            <div>
              <div className="flex items-center gap-2 text-[#2D5A3D] mb-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-xs font-medium">
                  {booking.payment_method === 'pay_at_hotel' ? 'Reservation Confirmed' : 'Reservation Held — Awaiting Payment'}
                </span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#2B1E16]">
                Thank you, {booking.customer_name}.
              </h1>
              <p className="mt-2 text-sm text-[#6E6053]">
                Your unique reference number is{' '}
                <span className="font-mono font-medium text-[#2B1E16]">{booking.booking_ref}</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 border border-[#D8CBB8] text-xs font-medium text-[#2B1E16] hover:border-[#2B1E16] print:hidden"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#E6DDD0] text-sm">
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Accommodation</p>
              <p className="font-serif text-xl text-[#2B1E16]">{booking.room_name}</p>
              <p className="text-xs text-[#6E6053] mt-0.5">{booking.room_type}</p>
            </div>
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Stay Status</p>
              <div className="flex items-center gap-3 mt-1">
                <BookingStatusLabel status={booking.status} />
                <span className="text-[#D8CBB8]">|</span>
                <PaymentStatusLabel status={booking.payment_status} />
              </div>
            </div>
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Check-in</p>
              <p className="font-medium text-[#2B1E16] tabular-nums">{booking.check_in}</p>
            </div>
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Check-out</p>
              <p className="font-medium text-[#2B1E16] tabular-nums">{booking.check_out}</p>
            </div>
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Guests &amp; Rooms</p>
              <p className="text-[#2B1E16] tabular-nums">
                {booking.adults} adults · {booking.children} children · {booking.num_rooms} room(s) · {booking.nights} night(s)
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E6053] mb-1">Contact</p>
              <p className="text-[#2B1E16]">{booking.customer_email}</p>
              <p className="text-xs text-[#6E6053]">{booking.customer_phone}</p>
            </div>
          </div>

          {booking.special_requests && (
            <div className="py-5 border-b border-[#E6DDD0] text-sm">
              <p className="text-xs text-[#6E6053] mb-1">Special Requests</p>
              <p className="text-[#2B1E16]">{booking.special_requests}</p>
            </div>
          )}

          <div className="py-6 space-y-2 text-sm">
            <div className="flex justify-between text-[#5C4F43]">
              <span>Room Charges</span>
              <span className="font-mono tabular-nums">${Number(booking.subtotal).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[#5C4F43]">
              <span>Taxes ({booking.tax_rate}%)</span>
              <span className="font-mono tabular-nums">${Number(booking.tax_amount).toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#E6DDD0] text-base font-semibold text-[#2B1E16]">
              <span>Final Amount</span>
              <span className="font-mono tabular-nums">${Number(booking.total_amount).toFixed(2)}</span>
            </div>
          </div>

          {booking.payment_method === 'online_gateway' && booking.payment_status === 'awaiting_payment' && (
            <div className="p-4 bg-[#FAF7F2] border border-[#E6DDD0] text-xs text-[#5C4F43] leading-relaxed mb-6">
              Online payment gateway integration (Razorpay / Stripe) is ready to connect via environment variables. No charge has been processed yet. You may settle this booking at the front desk or once live gateway keys are enabled.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            {isAuthenticated ? (
              <Link to="/my-bookings" className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20]">
                View My Bookings
              </Link>
            ) : (
              <Link to="/lookup-booking" className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20]">
                Manage Reservation
              </Link>
            )}
            <Link to="/rooms" className="px-6 py-2.5 border border-[#D8CBB8] text-[#2B1E16] text-sm font-medium hover:border-[#2B1E16]">
              Browse More Rooms
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
