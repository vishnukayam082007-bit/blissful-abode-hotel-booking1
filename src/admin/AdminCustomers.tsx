import { useEffect, useState, useCallback } from 'react';
import { Search, X } from 'lucide-react';
import { BookingStatusLabel } from '../components/StatusText';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Booking, User } from '../types';

interface CustomerRow extends User {
  booking_count: number;
  total_spent: number;
}

export function AdminCustomers() {
  const { notify } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);
  const [history, setHistory] = useState<Booking[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await apiRequest<{ customers: CustomerRow[] }>(`/api/admin/customers${qs}`);
      setCustomers(res.customers);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load customers.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, notify]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openHistory = async (customer: CustomerRow) => {
    setSelectedCustomer(customer);
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ bookings: Booking[] }>(`/api/admin/customers/${customer.id}/bookings`);
      setHistory(res.bookings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load history.', 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  const toggleActive = async (customer: CustomerRow) => {
    const nextActive = !customer.is_active;
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/customers/${customer.id}`, {
        method: 'PATCH',
        body: { isActive: nextActive },
      });
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, is_active: nextActive } : c))
      );
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update account.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-[#E6DDD0] pb-6">
        <p className="text-xs font-medium text-[#7A583B] mb-1">Guest Directory</p>
        <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Customer Management</h1>
      </header>

      <div className="bg-white border border-[#E6DDD0] p-4 max-w-md">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6E6053] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or phone"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-[#6E6053]">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6E6053]">No registered customers found.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
              <tr>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Phone</th>
                <th className="py-3 px-4 font-medium text-right">Bookings</th>
                <th className="py-3 px-4 font-medium text-right">Total Spent</th>
                <th className="py-3 px-4 font-medium">Account</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DC]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#2B1E16]">{c.full_name}</p>
                    <p className="text-xs text-[#6E6053]">{c.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#5C4F43] tabular-nums">{c.phone || '—'}</td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">{c.booking_count}</td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                    ${Number(c.total_spent).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className={c.is_active ? 'text-[#2D5A3D]' : 'text-[#9B2C2C]'}>
                      {c.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openHistory(c)}
                      className="text-xs font-medium text-[#2B1E16] underline underline-offset-2 mr-4"
                    >
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className="text-xs font-medium text-[#7A583B] hover:text-[#2B1E16]"
                    >
                      {c.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Booking History Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-[#1E150F]/70 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6DDD0] max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-4 border-b border-[#EFE8DC] mb-5">
              <div>
                <h2 className="font-serif text-2xl text-[#2B1E16]">{selectedCustomer.full_name}</h2>
                <p className="text-xs text-[#6E6053]">{selectedCustomer.email}</p>
              </div>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="p-1 text-[#6E6053] hover:text-[#2B1E16]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {loadingHistory ? (
              <p className="text-sm text-[#6E6053]">Loading booking history...</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-[#6E6053]">No bookings recorded for this customer.</p>
            ) : (
              <div className="space-y-3">
                {history.map((b) => (
                  <div key={b.id} className="p-4 bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-mono text-xs text-[#7A583B]">{b.booking_ref}</p>
                      <p className="font-medium text-[#2B1E16]">{b.room_name}</p>
                      <p className="text-xs text-[#6E6053] tabular-nums">{b.check_in} → {b.check_out}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs tabular-nums">${Number(b.total_amount).toFixed(2)}</p>
                      <BookingStatusLabel status={b.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
