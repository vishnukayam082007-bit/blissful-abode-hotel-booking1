import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { PaymentStatusLabel } from '../components/StatusText';
import { apiRequest, downloadProtectedCsv } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Payment } from '../types';

export function AdminPayments() {
  const { notify } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState({ completed: 0, pending: 0, awaiting_payment: 0, refunded: 0 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        payments: Payment[];
        summary: typeof summary;
      }>(`/api/admin/payments?status=${encodeURIComponent(statusFilter)}`);
      setPayments(res.payments);
      setSummary(res.summary);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load payments.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, notify]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const updatePaymentStatus = async (id: number, status: Payment['status']) => {
    setUpdatingId(id);
    try {
      await apiRequest(`/api/admin/payments/${id}`, {
        method: 'PATCH',
        body: {
          status,
          notes: status === 'completed' ? 'Verified and collected at front desk' : undefined,
        },
      });
      notify('Payment status updated.', 'success');
      await loadPayments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update payment.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExport = async () => {
    try {
      await downloadProtectedCsv('/api/admin/reports/payments?format=csv', 'blissful-abode-payments.csv');
      notify('Payment report downloaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7A583B] mb-1">Financial Ledger</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Payment Management</h1>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2C20]"
        >
          <Download className="w-3.5 h-3.5" />
          Download Payment CSV
        </button>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-[#E6DDD0]">
        <div className="bg-white p-5 border-r border-b border-[#E6DDD0]">
          <p className="text-xs text-[#6E6053]">Completed</p>
          <p className="mt-1 font-serif text-3xl text-[#2D5A3D] tabular-nums">${summary.completed.toFixed(2)}</p>
        </div>
        <div className="bg-white p-5 border-r border-b border-[#E6DDD0]">
          <p className="text-xs text-[#6E6053]">Pay at Hotel Pending</p>
          <p className="mt-1 font-serif text-3xl text-[#8C5B1A] tabular-nums">${summary.pending.toFixed(2)}</p>
        </div>
        <div className="bg-white p-5 border-r border-b border-[#E6DDD0]">
          <p className="text-xs text-[#6E6053]">Awaiting Online Gateway</p>
          <p className="mt-1 font-serif text-3xl text-[#7A583B] tabular-nums">${summary.awaiting_payment.toFixed(2)}</p>
        </div>
        <div className="bg-white p-5 border-r border-b border-[#E6DDD0]">
          <p className="text-xs text-[#6E6053]">Refunded</p>
          <p className="mt-1 font-serif text-3xl text-[#5C4F43] tabular-nums">${summary.refunded.toFixed(2)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 bg-[#F2ECE2] border border-[#E6DDD0] p-1 w-fit">
        {(['all', 'pending', 'awaiting_payment', 'completed', 'refunded'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              statusFilter === st ? 'bg-white text-[#2B1E16]' : 'text-[#5C4F43] hover:text-[#2B1E16]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-[#6E6053]">Loading payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6E6053]">No payments match this filter.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
              <tr>
                <th className="py-3 px-4 font-medium">Payment Ref</th>
                <th className="py-3 px-4 font-medium">Booking Ref</th>
                <th className="py-3 px-4 font-medium">Guest</th>
                <th className="py-3 px-4 font-medium">Method</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DC]">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">{p.payment_ref}</td>
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap text-[#5C4F43]">{p.booking_ref}</td>
                  <td className="py-3 px-4">
                    <p className="text-[#2B1E16]">{p.customer_name}</p>
                    <p className="text-xs text-[#6E6053]">{p.room_name}</p>
                  </td>
                  <td className="py-3 px-4 text-xs capitalize text-[#5C4F43]">{p.method.replace('_', ' ')}</td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">${Number(p.amount).toFixed(2)}</td>
                  <td className="py-3 px-4"><PaymentStatusLabel status={p.status} /></td>
                  <td className="py-3 px-4">
                    <select
                      disabled={updatingId === p.id}
                      value={p.status}
                      onChange={(e) => updatePaymentStatus(p.id, e.target.value as Payment['status'])}
                      aria-label={`Update payment ${p.payment_ref}`}
                      className="px-2 py-1.5 text-xs bg-[#FAF7F2] border border-[#DDD2C2]"
                    >
                      <option value="pending">Pending</option>
                      <option value="awaiting_payment">Awaiting Payment</option>
                      <option value="completed">Completed</option>
                      <option value="refunded">Refunded</option>
                      <option value="failed">Failed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
