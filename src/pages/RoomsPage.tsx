import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AvailabilityBar } from '../components/AvailabilityBar';
import type { AvailabilityValues } from '../components/AvailabilityBar';
import { RoomCard } from '../components/RoomCard';
import { apiRequest } from '../services/api';
import type { Room } from '../types';

const CATEGORIES = [
  'All',
  'Standard Room',
  'Deluxe Room',
  'Premium Room',
  'Executive Suite',
  'Family Suite',
];

export function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const adults = Number(searchParams.get('adults') || 0);
  const children = Number(searchParams.get('children') || 0);
  const roomsCount = Number(searchParams.get('rooms') || 1);

  const [category, setCategory] = useState(searchParams.get('type') || 'All');
  const [sort, setSort] = useState('featured');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('type', category);
      if (sort) params.set('sort', sort);
      if (searchText.trim()) params.set('search', searchText.trim());
      if (checkIn && checkOut) {
        params.set('checkIn', checkIn);
        params.set('checkOut', checkOut);
      }
      if (adults > 0) params.set('adults', String(adults));
      if (children > 0) params.set('children', String(children));
      if (roomsCount > 0) params.set('rooms', String(roomsCount));
      params.set('page', String(page));
      params.set('limit', '6');

      const res = await apiRequest<{
        rooms: Room[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/api/rooms?${params.toString()}`);

      setRooms(res.rooms);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load rooms.');
    } finally {
      setLoading(false);
    }
  }, [category, sort, searchText, checkIn, checkOut, adults, children, roomsCount, page]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleAvailabilitySearch = (values: AvailabilityValues) => {
    const next = new URLSearchParams(searchParams);
    next.set('checkIn', values.checkIn);
    next.set('checkOut', values.checkOut);
    next.set('adults', String(values.adults));
    next.set('children', String(values.children));
    next.set('rooms', String(values.rooms));
    setPage(1);
    setSearchParams(next);
  };

  const clearDateFilter = () => {
    setCategory('All');
    setSearchText('');
    setPage(1);
    setSearchParams(new URLSearchParams());
  };

  const passQuery = checkIn && checkOut
    ? new URLSearchParams({
        checkIn,
        checkOut,
        adults: String(adults || 2),
        children: String(children || 0),
        rooms: String(roomsCount || 1),
      }).toString()
    : '';

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <header className="mb-10">
          <p className="text-xs font-medium text-[#7A583B] mb-2">Accommodations</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
            Rooms &amp; Suites
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#5C4F43] max-w-2xl">
            Browse our five curated accommodation categories and check real-time availability for your preferred travel dates.
          </p>
        </header>

        <div className="mb-10">
          <AvailabilityBar
            compact
            initial={{
              checkIn: checkIn || undefined,
              checkOut: checkOut || undefined,
              adults: adults || 2,
              children,
              rooms: roomsCount || 1,
            }}
            onSearch={handleAvailabilitySearch}
          />
        </div>

        {/* Filter & Sort Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E6DDD0] mb-8">
          <div className="flex flex-wrap items-center gap-1 bg-[#F2ECE2] p-1 border border-[#E6DDD0]">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white text-[#2B1E16] shadow-xs'
                    : 'text-[#5C4F43] hover:text-[#2B1E16]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6E6053] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setPage(1);
                }}
                placeholder="Search rooms or amenities"
                className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-white border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort rooms"
              className="px-3 py-2 text-sm bg-white border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
            >
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="area_desc">Largest Suites</option>
            </select>
          </div>
        </div>

        {/* Active Search Info */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6053] mb-6">
          <p className="tabular-nums">
            Showing {rooms.length} of {total} {total === 1 ? 'room' : 'rooms'}
            {checkIn && checkOut ? ` available from ${checkIn} to ${checkOut}` : ''}
          </p>
          {(checkIn || category !== 'All' || searchText) && (
            <button
              type="button"
              onClick={clearDateFilter}
              className="text-[#7A583B] hover:text-[#2B1E16] underline underline-offset-2"
            >
              Clear Filters
            </button>
          )}
        </div>

        {error && (
          <div className="p-4 mb-6 bg-[#FFF5F5] border border-[#E8C5C5] text-sm text-[#7A2323]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-[#E6DDD0] h-[440px] animate-pulse" />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="bg-white border border-[#E6DDD0] p-12 text-center">
            <h2 className="font-serif text-3xl text-[#2B1E16]">No matching rooms found</h2>
            <p className="mt-2 text-sm text-[#6E6053] max-w-md mx-auto">
              Try adjusting your dates, guest count, or room category to explore available sanctuaries.
            </p>
            <button
              type="button"
              onClick={clearDateFilter}
              className="mt-6 px-5 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] transition-colors"
            >
              Show All Rooms
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} searchQuery={passQuery} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 text-xs font-medium border border-[#D8CBB8] text-[#2B1E16] disabled:opacity-40 hover:border-[#2B1E16]"
            >
              Previous
            </button>
            <span className="px-3 text-xs text-[#6E6053] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 text-xs font-medium border border-[#D8CBB8] text-[#2B1E16] disabled:opacity-40 hover:border-[#2B1E16]"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
