import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Star } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { getDefaultDates } from '../components/AvailabilityBar';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import type { Booking, Review, Room, RoomImage } from '../types';

export function RoomDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { settings, taxRatePercent } = useSettings();
  const { notify } = useToast();

  const defaults = getDefaultDates();

  const [room, setRoom] = useState<Room | null>(null);
  const [images, setImages] = useState<RoomImage[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Booking Form state
  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || defaults.checkOut);
  const [adults, setAdults] = useState(Number(searchParams.get('adults') || 2));
  const [children, setChildren] = useState(Number(searchParams.get('children') || 0));
  const [numRooms, setNumRooms] = useState(Number(searchParams.get('rooms') || 1));
  const [specialRequests, setSpecialRequests] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'pay_at_hotel' | 'online_gateway'>('pay_at_hotel');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewLocation, setReviewLocation] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.full_name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const qs = checkIn && checkOut && checkOut > checkIn
          ? `?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`
          : '';
        const res = await apiRequest<{ room: Room; images: RoomImage[]; reviews: Review[] }>(
          `/api/rooms/${id}${qs}`
        );
        if (active) {
          setRoom(res.room);
          setImages(res.images);
          setReviews(res.reviews);
          setSelectedImageIdx(0);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load room details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id, checkIn, checkOut]);

  const pricing = useMemo(() => {
    if (!room || !checkIn || !checkOut || checkOut <= checkIn) {
      return { nights: 0, subtotal: 0, taxAmount: 0, totalAmount: 0 };
    }
    const start = new Date(`${checkIn}T00:00:00Z`).getTime();
    const end = new Date(`${checkOut}T00:00:00Z`).getTime();
    const nights = Math.max(1, Math.round((end - start) / 86400000));
    const subtotal = Number((room.price_per_night * nights * numRooms).toFixed(2));
    const taxAmount = Number(((subtotal * taxRatePercent) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));
    return { nights, subtotal, taxAmount, totalAmount };
  }, [room, checkIn, checkOut, numRooms, taxRatePercent]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    if (checkOut <= checkIn) {
      notify('Check-out date must be after check-in date.', 'error');
      return;
    }

    setSubmittingBooking(true);
    try {
      const res = await apiRequest<{ booking: Booking; message: string }>('/api/bookings', {
        method: 'POST',
        body: {
          roomId: room.id,
          customerName,
          customerEmail,
          customerPhone,
          checkIn,
          checkOut,
          adults,
          children,
          numRooms,
          specialRequests,
          paymentMethod,
        },
      });
      notify(res.message, 'success');
      navigate(`/booking-confirmation/${res.booking.booking_ref}`, {
        state: { booking: res.booking },
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to complete booking.', 'error');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: Review; message: string }>('/api/reviews', {
        method: 'POST',
        body: {
          roomId: room.id,
          rating: reviewRating,
          title: reviewTitle,
          guestLocation: reviewLocation,
          comment: reviewComment,
        },
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewTitle('');
      setReviewLocation('');
      setReviewComment('');
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-96 bg-[#F2ECE2] border border-[#E6DDD0] animate-pulse" />
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#2B1E16]">Room Unavailable</h1>
        <p className="mt-3 text-sm text-[#6E6053]">{error || 'This room could not be found.'}</p>
        <Link to="/rooms" className="inline-block mt-6 px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium">
          Return to Rooms
        </Link>
      </div>
    );
  }

  const activeImage = images[selectedImageIdx] || { image_url: room.primary_image, caption: room.name };
  const isAvailableForDates = room.status === 'available' && room.available_units >= numRooms;

  return (
    <div className="bg-[#FAF7F2] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#6E6053] hover:text-[#2B1E16] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Rooms &amp; Suites
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Gallery & Details */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <div className="aspect-[16/10] bg-[#F2ECE2] border border-[#E6DDD0] overflow-hidden">
                <SafeImage
                  src={activeImage.image_url}
                  alt={activeImage.caption || room.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {activeImage.caption && (
                <p className="mt-2 text-xs text-[#6E6053]">{activeImage.caption}</p>
              )}
              {images.length > 1 && (
                <div className="mt-3 grid grid-cols-4 sm:grid-cols-5 gap-3">
                  {images.map((img, idx) => (
                    <button
                      key={img.id || idx}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`aspect-[4/3] overflow-hidden border transition-all ${
                        idx === selectedImageIdx ? 'border-[#2B1E16] opacity-100' : 'border-[#E6DDD0] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage src={img.image_url} alt={img.caption || room.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-b border-[#E6DDD0] pb-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6053]">
                <span>{room.room_type}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{room.room_code}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{room.area_sqft} sq ft</span>
              </div>
              <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
                {room.name}
              </h1>
              <p className="mt-4 text-base text-[#5C4F43] leading-relaxed">{room.description}</p>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-[#EFE8DC] text-sm">
                <div>
                  <p className="text-xs text-[#6E6053]">Bed Type</p>
                  <p className="mt-0.5 font-medium text-[#2B1E16]">{room.bed_type}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6E6053]">Capacity</p>
                  <p className="mt-0.5 font-medium text-[#2B1E16] tabular-nums">Up to {room.max_guests} guests</p>
                </div>
                <div>
                  <p className="text-xs text-[#6E6053]">Check-in</p>
                  <p className="mt-0.5 font-medium text-[#2B1E16]">{settings.check_in_time}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6E6053]">Check-out</p>
                  <p className="mt-0.5 font-medium text-[#2B1E16]">{settings.check_out_time}</p>
                </div>
              </div>
            </div>

            <div className="border-b border-[#E6DDD0] pb-8">
              <h2 className="font-serif text-2xl font-medium text-[#2B1E16] mb-4">Room Amenities</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {room.amenities.map((amenity) => (
                  <div key={amenity} className="flex items-center gap-2.5 text-sm text-[#4B3F35]">
                    <Check className="w-4 h-4 text-[#7A583B] shrink-0" />
                    <span>{amenity}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-xs text-[#6E6053]">
                Cancellation policy: Free online cancellation up to {settings.cancellation_hours} hours prior to check-in.
              </p>
            </div>

            {/* Guest Reviews for this room */}
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#2B1E16] mb-5">
                Guest Reviews ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="text-sm text-[#6E6053] mb-6">
                  Be the first guest to share your impressions of the {room.name}.
                </p>
              ) : (
                <div className="space-y-5 mb-8">
                  {reviews.map((rv) => (
                    <article key={rv.id} className="bg-white border border-[#E6DDD0] p-5">
                      <div className="flex items-center justify-between gap-4 mb-2">
                        <div className="flex items-center gap-1">
                          {Array.from({ length: rv.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-[#7A583B] text-[#7A583B]" />
                          ))}
                        </div>
                        <span className="text-xs text-[#6E6053] tabular-nums">{rv.created_at.slice(0, 10)}</span>
                      </div>
                      {rv.title && <h3 className="font-serif text-xl text-[#2B1E16]">{rv.title}</h3>}
                      <p className="mt-1.5 text-sm text-[#5C4F43] leading-relaxed">{rv.comment}</p>
                      <p className="mt-3 text-xs text-[#6E6053]">
                        {rv.guest_name}{rv.guest_location ? ` · ${rv.guest_location}` : ''}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              {isAuthenticated ? (
                <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E6DDD0] p-6 space-y-4">
                  <h3 className="font-serif text-xl text-[#2B1E16]">Write a Review</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="rv-rating" className="block text-xs font-medium text-[#6E6053] mb-1">Rating</label>
                      <select
                        id="rv-rating"
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>{n} {n === 1 ? 'Star' : 'Stars'}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="rv-location" className="block text-xs font-medium text-[#6E6053] mb-1">City / Country</label>
                      <input
                        id="rv-location"
                        type="text"
                        value={reviewLocation}
                        onChange={(e) => setReviewLocation(e.target.value)}
                        placeholder="e.g. San Francisco, CA"
                        className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="rv-title" className="block text-xs font-medium text-[#6E6053] mb-1">Headline</label>
                    <input
                      id="rv-title"
                      type="text"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Summarize your experience"
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="rv-comment" className="block text-xs font-medium text-[#6E6053] mb-1">Your Review</label>
                    <textarea
                      id="rv-comment"
                      rows={3}
                      required
                      minLength={10}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share what made your stay memorable..."
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-5 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-[#6E6053]">
                  Have you stayed here? <Link to="/login" className="text-[#2B1E16] underline underline-offset-2">Sign in</Link> to leave a guest review.
                </p>
              )}
            </div>
          </div>

          {/* Right: Sticky Reservation Panel */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <form onSubmit={handleBook} className="bg-white border border-[#E6DDD0] p-6 sm:p-7 space-y-5">
              <div className="flex items-baseline justify-between pb-4 border-b border-[#EFE8DC]">
                <div>
                  <span className="font-serif text-3xl font-semibold text-[#2B1E16] tabular-nums">
                    ${Number(room.price_per_night).toFixed(2)}
                  </span>
                  <span className="text-xs text-[#6E6053] ml-1">/ night</span>
                </div>
                <span className={`text-xs font-medium tabular-nums ${isAvailableForDates ? 'text-[#2D5A3D]' : 'text-[#9B2C2C]'}`}>
                  {room.available_units} available
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bk-in" className="block text-xs font-medium text-[#6E6053] mb-1">Check-in</label>
                  <input
                    id="bk-in"
                    type="date"
                    min={defaults.today}
                    required
                    value={checkIn}
                    onChange={(e) => {
                      const next = e.target.value;
                      setCheckIn(next);
                      if (checkOut <= next) {
                        const out = new Date(`${next}T00:00:00Z`);
                        out.setUTCDate(out.getUTCDate() + 1);
                        setCheckOut(out.toISOString().slice(0, 10));
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bk-out" className="block text-xs font-medium text-[#6E6053] mb-1">Check-out</label>
                  <input
                    id="bk-out"
                    type="date"
                    min={checkIn || defaults.today}
                    required
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bk-adults" className="block text-xs font-medium text-[#6E6053] mb-1">Adults</label>
                  <select
                    id="bk-adults"
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bk-children" className="block text-xs font-medium text-[#6E6053] mb-1">Children</label>
                  <select
                    id="bk-children"
                    value={children}
                    onChange={(e) => setChildren(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bk-rooms" className="block text-xs font-medium text-[#6E6053] mb-1">Rooms</label>
                  <select
                    id="bk-rooms"
                    value={numRooms}
                    onChange={(e) => setNumRooms(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2] tabular-nums"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#EFE8DC]">
                <div>
                  <label htmlFor="bk-name" className="block text-xs font-medium text-[#6E6053] mb-1">Full Name</label>
                  <input
                    id="bk-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Guest full name"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bk-email" className="block text-xs font-medium text-[#6E6053] mb-1">Email</label>
                    <input
                      id="bk-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-phone" className="block text-xs font-medium text-[#6E6053] mb-1">Phone</label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000"
                      className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="bk-notes" className="block text-xs font-medium text-[#6E6053] mb-1">Special Requests (Optional)</label>
                  <textarea
                    id="bk-notes"
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Early check-in, hypoallergenic pillows, crib..."
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="space-y-2 pt-2 border-t border-[#EFE8DC]">
                <p className="text-xs font-medium text-[#6E6053]">Payment Method</p>
                <label className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${paymentMethod === 'pay_at_hotel' ? 'border-[#2B1E16] bg-[#FAF7F2]' : 'border-[#E6DDD0]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'pay_at_hotel'}
                    onChange={() => setPaymentMethod('pay_at_hotel')}
                    className="mt-1 accent-[#2B1E16]"
                  />
                  <span className="text-xs">
                    <strong className="block text-[#2B1E16] font-medium">Pay at Hotel</strong>
                    <span className="text-[#6E6053]">Confirm reservation now and settle upon arrival at the front desk.</span>
                  </span>
                </label>
                <label className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${paymentMethod === 'online_gateway' ? 'border-[#2B1E16] bg-[#FAF7F2]' : 'border-[#E6DDD0]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'online_gateway'}
                    onChange={() => setPaymentMethod('online_gateway')}
                    className="mt-1 accent-[#2B1E16]"
                  />
                  <span className="text-xs">
                    <strong className="block text-[#2B1E16] font-medium">Online Payment (Razorpay / Stripe Ready)</strong>
                    <span className="text-[#6E6053]">
                      {settings.payment_gateway_configured === 'true'
                        ? 'Hold reservation and proceed to secure online checkout.'
                        : 'Reservation is held as awaiting payment until a live payment gateway key is configured.'}
                    </span>
                  </span>
                </label>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 pt-4 border-t border-[#E6DDD0] text-sm">
                <div className="flex justify-between text-[#5C4F43]">
                  <span className="tabular-nums">
                    ${Number(room.price_per_night).toFixed(2)} &times; {pricing.nights} {pricing.nights === 1 ? 'night' : 'nights'} &times; {numRooms} {numRooms === 1 ? 'room' : 'rooms'}
                  </span>
                  <span className="font-mono tabular-nums">${pricing.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#5C4F43]">
                  <span>Taxes &amp; Fees ({taxRatePercent}%)</span>
                  <span className="font-mono tabular-nums">${pricing.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#E6DDD0] text-base font-semibold text-[#2B1E16]">
                  <span>Total Amount</span>
                  <span className="font-mono tabular-nums">${pricing.totalAmount.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingBooking || !isAvailableForDates}
                className="w-full py-3.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-50 transition-colors"
              >
                {submittingBooking
                  ? 'Confirming Reservation...'
                  : !isAvailableForDates
                  ? 'Unavailable for Selected Dates'
                  : paymentMethod === 'pay_at_hotel'
                  ? 'Confirm Reservation'
                  : 'Hold Reservation (Awaiting Payment)'}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </div>
  );
}
