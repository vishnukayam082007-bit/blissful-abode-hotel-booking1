import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { apiRequest } from '../services/api';
import type { Booking } from '../types';

interface OverviewResponse {
  stats: {
    totalRoomTypes: number;
    totalRooms: number;
    availableRooms: number;
    occupiedRooms: number;
    totalBookings: number;
    totalCustomers: number;
    totalRevenue: number;
    pendingRevenue: number;
  };
  charts: {
    monthly: { month: string; revenue: number; bookings: number }[];
    byStatus: { status: string; count: number }[];
    byRoomType: { roomType: string; bookings: number; revenue: number }[];
  };
  recentBookings: Booking[];
}

export function AdminOverview() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<OverviewResponse>('/api/admin/overview')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-[#EFE8DC] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#E6DDD0] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-[#FFF5F5] border border-[#E8C5C5] text-sm text-[#7A2323]">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const { stats, charts, recentBookings } = data;
  const kpis = [
    { label: 'Total Revenue', value: `$${stats.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, sub: `$${stats.pendingRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })} pending` },
    { label: 'Total Bookings', value: String(stats.totalBookings), sub: 'All reservations recorded' },
    { label: 'Available Rooms', value: `${stats.availableRooms} / ${stats.totalRooms}`, sub: `${stats.totalRoomTypes} room categories` },
    { label: 'Occupied Today', value: String(stats.occupiedRooms), sub: 'Confirmed or checked in' },
    { label: 'Total Customers', value: String(stats.totalCustomers), sub: 'Registered guest accounts' },
    { label: 'Occupancy Rate', value: `${stats.totalRooms > 0 ? Math.round((stats.occupiedRooms / stats.totalRooms) * 100) : 0}%`, sub: 'Current nightly utilization' },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7A583B] mb-1">Dashboard Overview</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Property Performance</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/admin/rooms" className="px-4 py-2 border border-[#D8CBB8] text-xs font-medium text-[#2B1E16] hover:border-[#2B1E16]">
            Manage Rooms
          </Link>
          <Link to="/admin/reports" className="px-4 py-2 bg-[#2B1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2C20]">
            Export Reports
          </Link>
        </div>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E6DDD0]">
        {kpis.map((item) => (
          <div key={item.label} className="bg-white p-6 border-r border-b border-[#E6DDD0]">
            <p className="text-xs text-[#6E6053]">{item.label}</p>
            <p className="mt-2 font-serif text-3xl text-[#2B1E16] tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-[#8A7B6C] tabular-nums">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E6DDD0] p-6">
          <h2 className="font-serif text-2xl text-[#2B1E16] mb-1">Monthly Revenue</h2>
          <p className="text-xs text-[#6E6053] mb-6">Non-cancelled booking value by month (USD)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6E6053' }} />
                <YAxis tick={{ fontSize: 12, fill: '#6E6053' }} />
                <Tooltip
                  formatter={(value) => [`$${Number(value).toFixed(2)}`, 'Revenue']}
                  contentStyle={{ background: '#FAF7F2', border: '1px solid #E6DDD0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#2B1E16" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E6DDD0] p-6">
          <h2 className="font-serif text-2xl text-[#2B1E16] mb-1">Revenue by Room Category</h2>
          <p className="text-xs text-[#6E6053] mb-6">Booking demand across accommodation types</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byRoomType} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DC" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#6E6053' }} />
                <YAxis dataKey="roomType" type="category" width={115} tick={{ fontSize: 11, fill: '#6E6053' }} />
                <Tooltip
                  formatter={(value) => [`$${Number(value).toFixed(2)}`, 'Revenue']}
                  contentStyle={{ background: '#FAF7F2', border: '1px solid #E6DDD0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#7A583B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="bg-white border border-[#E6DDD0]">
        <div className="px-6 py-4 border-b border-[#E6DDD0] flex items-center justify-between">
          <h2 className="font-serif text-2xl text-[#2B1E16]">Recent Bookings</h2>
          <Link to="/admin/bookings" className="text-xs font-medium text-[#7A583B] hover:text-[#2B1E16]">
            View All
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
              <tr>
                <th className="py-3 px-4 font-medium">Reference</th>
                <th className="py-3 px-4 font-medium">Guest</th>
                <th className="py-3 px-4 font-medium">Room</th>
                <th className="py-3 px-4 font-medium">Dates</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DC]">
              {recentBookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4 font-mono text-xs text-[#2B1E16] whitespace-nowrap">{b.booking_ref}</td>
                  <td className="py-3 px-4 text-[#2B1E16]">{b.customer_name}</td>
                  <td className="py-3 px-4 text-[#5C4F43]">{b.room_name}</td>
                  <td className="py-3 px-4 text-xs text-[#6E6053] tabular-nums whitespace-nowrap">
                    {b.check_in} → {b.check_out}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-[#2B1E16]">
                    ${Number(b.total_amount).toFixed(2)}
                  </td>
                  <td className="py-3 px-4"><BookingStatusLabel status={b.status} /></td>
                  <td className="py-3 px-4"><PaymentStatusLabel status={b.payment_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
