import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Booking } from '../types';

export function AdminBookings() {
  const { notify } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        status,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);

      const res = await apiRequest<{
        bookings: Booking[];
        pagination: { totalPages: number };
      }>(`/api/admin/bookings?${qs.toString()}`);

      setBookings(res.bookings);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, status, search, fromDate, toDate, notify]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const updateStatus = async (id: number, nextStatus: Booking['status']) => {
    setUpdatingId(id);
    try {
      const res = await apiRequest<{ booking: Booking; message: string }>(
        `/api/admin/bookings/${id}`,
        { method: 'PATCH', body: { status: nextStatus } }
      );
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, ...res.booking } : b))
      );
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-[#E6DDD0] pb-6">
        <p className="text-xs font-medium text-[#7A583B] mb-1">Reservations</p>
        <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Booking Management</h1>
      </header>

      {/* Filters */}
      <div className="bg-white border border-[#E6DDD0] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6E6053] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Ref, guest, email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="checked_in">Checked In</option>
          <option value="checked_out">Checked Out</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          aria-label="Filter check-in from"
          className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          aria-label="Filter check-out until"
          className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-[#6E6053]">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6E6053]">No bookings match your filters.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
              <tr>
                <th className="py-3 px-4 font-medium">Reference</th>
                <th className="py-3 px-4 font-medium">Guest</th>
                <th className="py-3 px-4 font-medium">Room</th>
                <th className="py-3 px-4 font-medium">Stay</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DC]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">{b.booking_ref}</td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#2B1E16]">{b.customer_name}</p>
                    <p className="text-xs text-[#6E6053]">{b.customer_email}</p>
                  </td>
                  <td className="py-3 px-4 text-[#5C4F43]">
                    <p>{b.room_name}</p>
                    <p className="text-xs text-[#8A7B6C] tabular-nums">{b.num_rooms} room(s) · {b.adults} adults</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#5C4F43] tabular-nums whitespace-nowrap">
                    {b.check_in} → {b.check_out}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-[#2B1E16]">
                    ${Number(b.total_amount).toFixed(2)}
                  </td>
                  <td className="py-3 px-4"><BookingStatusLabel status={b.status} /></td>
                  <td className="py-3 px-4"><PaymentStatusLabel status={b.payment_status} /></td>
                  <td className="py-3 px-4">
                    <select
                      disabled={updatingId === b.id}
                      value={b.status}
                      onChange={(e) => updateStatus(b.id, e.target.value as Booking['status'])}
                      aria-label={`Change status for ${b.booking_ref}`}
                      className="px-2 py-1.5 text-xs bg-[#FAF7F2] border border-[#DDD2C2]"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="checked_in">Checked In</option>
                      <option value="checked_out">Checked Out</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-4 py-2 text-xs border border-[#D8CBB8] disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-[#6E6053] tabular-nums">Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 text-xs border border-[#D8CBB8] disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
