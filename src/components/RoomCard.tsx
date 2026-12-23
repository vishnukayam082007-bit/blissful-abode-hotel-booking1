import { Link } from 'react-router-dom';
import { SafeImage } from './SafeImage';
import type { Room } from '../types';

interface RoomCardProps {
  room: Room;
  searchQuery?: string;
}

export function RoomCard({ room, searchQuery = '' }: RoomCardProps) {
  const detailsUrl = `/rooms/${room.id}${searchQuery ? `?${searchQuery}` : ''}`;
  const bookUrl = `/rooms/${room.id}${searchQuery ? `?${searchQuery}&book=1` : '?book=1'}`;
  const isAvailable = room.status === 'available' && room.available_units > 0;

  return (
    <article className="bg-white border border-[#E6DDD0] flex flex-col h-full group">
      <Link to={detailsUrl} className="block overflow-hidden aspect-[4/3] bg-[#F2ECE2]">
        <SafeImage
          src={room.primary_image}
          alt={room.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-center gap-2 text-xs text-[#6E6053] flex-wrap">
          <span>{room.room_type}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{room.area_sqft} sq ft</span>
          <span aria-hidden="true">·</span>
          <span>Up to {room.max_guests} guests</span>
        </div>

        <h3 className="mt-2 font-serif text-2xl font-semibold text-[#2B1E16] leading-tight">
          <Link to={detailsUrl} className="hover:text-[#7A583B] transition-colors">
            {room.name}
          </Link>
        </h3>

        <p className="mt-2.5 text-sm text-[#5C4F43] leading-relaxed line-clamp-2">
          {room.description}
        </p>

        <p className="mt-4 text-xs text-[#6E6053] leading-relaxed">
          {room.amenities.slice(0, 4).join(' · ')}
        </p>

        <div className="mt-auto pt-5 border-t border-[#EFE8DC] flex items-end justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="font-serif text-2xl font-semibold text-[#2B1E16] tabular-nums">
                ${Number(room.price_per_night).toFixed(0)}
              </span>
              <span className="text-xs text-[#6E6053]">/ night</span>
            </div>
            <p className={`text-xs mt-0.5 tabular-nums ${isAvailable ? 'text-[#4B6043]' : 'text-[#9B2C2C]'}`}>
              {isAvailable
                ? `${room.available_units} ${room.available_units === 1 ? 'room' : 'rooms'} available`
                : 'Currently unavailable'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={detailsUrl}
              className="px-3.5 py-2 text-xs font-medium border border-[#D8CBB8] text-[#2B1E16] hover:border-[#2B1E16] transition-colors whitespace-nowrap"
            >
              View Details
            </Link>
            <Link
              to={bookUrl}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isAvailable
                  ? 'bg-[#2B1E16] text-[#FAF7F2] hover:bg-[#3F2C20]'
                  : 'bg-[#E6DDD0] text-[#6E6053] pointer-events-none'
              }`}
            >
              Book Now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
