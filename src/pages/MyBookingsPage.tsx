import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { SafeImage } from '../components/SafeImage';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Booking } from '../types';

export function MyBookingsPage() {
  const { user, isAuthenticated, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'history'>('all');
  const [loading, setLoading] = useState(true);
  const [cancellingRef, setCancellingRef] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ bookings: Booking[] }>('/api/bookings/my');
      setBookings(res.bookings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, notify]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  if (!isAuthenticated) {
    return (
      <div className="bg-[#FAF7F2] min-h-[70vh] flex items-center justify-center px-5 py-20">
        <div className="max-w-md w-full bg-white border border-[#E6DDD0] p-8 text-center">
          <h1 className="font-serif text-3xl text-[#2B1E16]">Sign In to View Bookings</h1>
          <p className="mt-2 text-sm text-[#6E6053]">
            Access your personal reservation history or look up a guest booking using your reference number.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/login" className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium">
              Login
            </Link>
            <Link to="/lookup-booking" className="px-6 py-2.5 border border-[#D8CBB8] text-[#2B1E16] text-sm font-medium">
              Find Booking
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleCancel = async (ref: string) => {
    setCancellingRef(ref);
    try {
      const res = await apiRequest<{ booking: Booking; message: string }>(
        `/api/bookings/${encodeURIComponent(ref)}/cancel`,
        { method: 'PATCH', body: { reason: 'Cancelled from customer dashboard' } }
      );
      setBookings((prev) =>
        prev.map((b) => (b.booking_ref === ref ? { ...b, ...res.booking } : b))
      );
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to cancel booking.', 'error');
    } finally {
      setCancellingRef(null);
    }
  };

  const filtered = bookings.filter((b) => {
    if (filter === 'upcoming') {
      return b.status === 'pending' || b.status === 'confirmed' || b.status === 'checked_in';
    }
    if (filter === 'history') {
      return b.status === 'checked_out' || b.status === 'cancelled';
    }
    return true;
  });

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E6DDD0]">
          <div>
            <p className="text-xs font-medium text-[#7A583B] mb-2">Guest Account</p>
            <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">My Bookings</h1>
            <p className="mt-1 text-sm text-[#6E6053]">Signed in as {user?.full_name} ({user?.email})</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/profile" className="px-4 py-2 border border-[#D8CBB8] text-xs font-medium text-[#2B1E16] hover:border-[#2B1E16]">
              Profile Settings
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="px-4 py-2 text-xs font-medium text-[#7A583B] hover:text-[#2B1E16]"
            >
              Sign Out
            </button>
          </div>
        </header>

        <div className="flex items-center gap-1 bg-[#F2ECE2] border border-[#E6DDD0] p-1 w-fit my-8">
          {(['all', 'upcoming', 'history'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-4 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === tab ? 'bg-white text-[#2B1E16]' : 'text-[#5C4F43] hover:text-[#2B1E16]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-36 bg-white border border-[#E6DDD0] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E6DDD0] p-12 text-center">
            <h2 className="font-serif text-3xl text-[#2B1E16]">No reservations here yet</h2>
            <p className="mt-2 text-sm text-[#6E6053]">Explore our rooms and suites to plan your next serene escape.</p>
            <Link to="/rooms" className="inline-block mt-6 px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium">
              Browse Rooms
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((booking) => (
              <article
                key={booking.id}
                className="bg-white border border-[#E6DDD0] grid grid-cols-1 md:grid-cols-12 overflow-hidden"
              >
                <div className="md:col-span-3 aspect-[16/10] md:aspect-auto bg-[#F2ECE2]">
                  <SafeImage
                    src={booking.primary_image || '/src/assets/images/room_standard_suite_1797990463756.jpg'}
                    alt={booking.room_name || 'Hotel Room'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-[#7A583B]">{booking.booking_ref}</p>
                      <h2 className="font-serif text-2xl text-[#2B1E16] mt-0.5">{booking.room_name}</h2>
                      <p className="text-xs text-[#6E6053] mt-1 tabular-nums">
                        {booking.check_in} to {booking.check_out} · {booking.nights} night(s) · {booking.num_rooms} room(s) · {booking.adults} adults
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-medium text-[#2B1E16] tabular-nums">
                        ${Number(booking.total_amount).toFixed(2)}
                      </p>
                      <div className="flex items-center justify-end gap-2 mt-1">
                        <BookingStatusLabel status={booking.status} />
                        <span className="text-[#D8CBB8]">·</span>
                        <PaymentStatusLabel status={booking.payment_status} />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#EFE8DC] flex flex-wrap items-center justify-between gap-3">
                    <Link
                      to={`/booking-confirmation/${booking.booking_ref}`}
                      state={{ booking }}
                      className="text-xs font-medium text-[#2B1E16] underline underline-offset-2 hover:text-[#7A583B]"
                    >
                      View Receipt &amp; Details
                    </Link>

                    {(booking.status === 'pending' || booking.status === 'confirmed') && (
                      <button
                        type="button"
                        disabled={cancellingRef === booking.booking_ref}
                        onClick={() => handleCancel(booking.booking_ref)}
                        className="text-xs font-medium text-[#9B2C2C] hover:underline disabled:opacity-50"
                      >
                        {cancellingRef === booking.booking_ref ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
