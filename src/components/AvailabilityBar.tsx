import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

export interface AvailabilityValues {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
}

interface AvailabilityBarProps {
  initial?: Partial<AvailabilityValues>;
  onSearch?: (values: AvailabilityValues) => void;
  compact?: boolean;
}

export function getDefaultDates() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const out = new Date(today);
  out.setDate(today.getDate() + 3);
  return {
    today: today.toISOString().slice(0, 10),
    checkIn: tomorrow.toISOString().slice(0, 10),
    checkOut: out.toISOString().slice(0, 10),
  };
}

export function AvailabilityBar({ initial, onSearch, compact = false }: AvailabilityBarProps) {
  const defaults = getDefaultDates();
  const navigate = useNavigate();

  const [checkIn, setCheckIn] = useState(initial?.checkIn || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(initial?.checkOut || defaults.checkOut);
  const [adults, setAdults] = useState(initial?.adults ?? 2);
  const [children, setChildren] = useState(initial?.children ?? 0);
  const [rooms, setRooms] = useState(initial?.rooms ?? 1);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkOut <= checkIn) {
      setError('Check-out date must be after check-in date.');
      return;
    }
    setError('');
    const values = { checkIn, checkOut, adults, children, rooms };
    if (onSearch) {
      onSearch(values);
    } else {
      const qs = new URLSearchParams({
        checkIn,
        checkOut,
        adults: String(adults),
        children: String(children),
        rooms: String(rooms),
      });
      navigate(`/rooms?${qs.toString()}`);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-[#E6DDD0] ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7 shadow-sm'}`}
      aria-label="Room availability search"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="avail-checkin" className="text-xs font-medium text-[#6E6053]">
            Check-in
          </label>
          <input
            id="avail-checkin"
            type="date"
            min={defaults.today}
            value={checkIn}
            onChange={(e) => {
              const next = e.target.value;
              setCheckIn(next);
              if (checkOut <= next) {
                const nextOut = new Date(`${next}T00:00:00Z`);
                nextOut.setUTCDate(nextOut.getUTCDate() + 1);
                setCheckOut(nextOut.toISOString().slice(0, 10));
              }
            }}
            required
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16] tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="avail-checkout" className="text-xs font-medium text-[#6E6053]">
            Check-out
          </label>
          <input
            id="avail-checkout"
            type="date"
            min={checkIn || defaults.today}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            required
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16] tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="avail-adults" className="text-xs font-medium text-[#6E6053]">
            Adults
          </label>
          <select
            id="avail-adults"
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16] tabular-nums"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Adult' : 'Adults'}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="avail-children" className="text-xs font-medium text-[#6E6053]">
            Children
          </label>
          <select
            id="avail-children"
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16] tabular-nums"
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Child' : 'Children'}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="avail-rooms" className="text-xs font-medium text-[#6E6053]">
            Rooms
          </label>
          <select
            id="avail-rooms"
            value={rooms}
            onChange={(e) => setRooms(Number(e.target.value))}
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16] tabular-nums"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Room' : 'Rooms'}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="w-full h-[42px] px-4 inline-flex items-center justify-center gap-2 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-4 h-4" />
          Search Availability
        </button>
      </div>
      {error && (
        <p className="mt-3 text-xs text-[#9B2C2C]" role="alert">{error}</p>
      )}
    </form>
  );
}
