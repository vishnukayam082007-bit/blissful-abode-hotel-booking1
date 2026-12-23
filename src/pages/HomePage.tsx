import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Star, X } from 'lucide-react';
import { AvailabilityBar } from '../components/AvailabilityBar';
import { RoomCard } from '../components/RoomCard';
import { SafeImage } from '../components/SafeImage';
import { apiRequest } from '../services/api';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import type { Review, Room } from '../types';

const HERO_IMAGE = '/src/assets/images/hero_blissful_abode_1797990464614.jpg';

const GALLERY_ITEMS = [
  {
    src: '/src/assets/images/hero_blissful_abode_1797990464614.jpg',
    title: 'Courtyard Reflecting Pool',
    subtitle: 'Limestone arches and linen cabanas at golden hour',
  },
  {
    src: '/src/assets/images/room_executive_suite_1797990463509.jpg',
    title: 'Olive Terrace Executive Suite',
    subtitle: 'Dark walnut slatted parlor & bouclé seating',
  },
  {
    src: '/src/assets/images/room_premium_panoramic_1797990465287.jpg',
    title: 'Limestone Soaking Alcove',
    subtitle: 'Freestanding travertine bath opening to the garden',
  },
  {
    src: '/src/assets/images/room_deluxe_king_1797990465544.jpg',
    title: 'Garden Balcony Deluxe Room',
    subtitle: 'French doors framing mature olive trees',
  },
  {
    src: '/src/assets/images/room_family_suite_1797990463598.jpg',
    title: 'Two-Queen Family Residence',
    subtitle: 'Expansive sunlit lounge and twin queen beds',
  },
  {
    src: '/src/assets/images/room_standard_suite_1797990463756.jpg',
    title: 'Courtyard Standard Room',
    subtitle: 'Crisp ivory percale linens and warm oak joinery',
  },
];

const AMENITIES = [
  {
    number: '01',
    title: 'Courtyard Reflecting Pool',
    detail: 'Heated mineral water pool flanked by limestone arches, shaded cream linen cabanas, and evening lantern lighting.',
  },
  {
    number: '02',
    title: 'Botanical Dining Room',
    detail: 'Seasonal morning breakfasts, wood-fired lunches, and quiet cellar dinners crafted from valley harvests.',
  },
  {
    number: '03',
    title: 'Thermal Bathhouse & Spa',
    detail: 'Private travertine soaking rooms, cedar sauna, and restorative bodywork reserved exclusively for hotel guests.',
  },
  {
    number: '04',
    title: 'Concierge & Private Transfers',
    detail: 'Tailored vineyard itineraries, airport limousine pickup, and 24-hour front-desk assistance.',
  },
  {
    number: '05',
    title: 'Library Lounge & Espresso Bar',
    detail: 'Sunlit walnut parlor stocked with architectural monographs, artisan teas, and locally roasted coffee.',
  },
  {
    number: '06',
    title: 'Seamless Guest Comfort',
    detail: 'Complimentary high-speed fiber Wi-Fi, valet parking, evening turndown, and organic bath apothecary.',
  },
];

export function HomePage() {
  const { settings } = useSettings();
  const { notify } = useToast();

  const [featuredRooms, setFeaturedRooms] = useState<Room[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [lightboxItem, setLightboxItem] = useState<typeof GALLERY_ITEMS[number] | null>(null);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [roomsRes, reviewsRes] = await Promise.all([
          apiRequest<{ rooms: Room[] }>('/api/rooms?featured=true&limit=4'),
          apiRequest<{ reviews: Review[] }>('/api/reviews'),
        ]);
        if (active) {
          setFeaturedRooms(roomsRes.rooms);
          setReviews(reviewsRes.reviews.slice(0, 3));
        }
      } catch {
        // Leave quiet empty state on error
      } finally {
        if (active) setLoadingRooms(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingContact(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: {
          name: contactName,
          email: contactEmail,
          phone: contactPhone,
          subject: contactSubject,
          message: contactMessage,
        },
      });
      notify(res.message, 'success');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSendingContact(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2]">
      {/* Hero Section */}
      <section className="relative min-h-[78vh] flex items-end overflow-hidden bg-[#2B1E16]">
        <SafeImage
          src={HERO_IMAGE}
          alt="Blissful Abode courtyard pool at golden hour"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1E150F]/85 via-[#1E150F]/40 to-[#1E150F]/20"
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-24 pb-20 sm:pb-24">
          <div className="max-w-2xl">
            <p className="text-sm text-[#E6DDD0] tracking-wide mb-4">
              {settings.tagline}
            </p>
            <h1 className="font-serif text-[clamp(2.5rem,5vw,4.25rem)] font-medium text-[#FAF7F2] leading-[1.08] tracking-tight">
              Experience Luxury, Comfort &amp; Serenity.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#EDE6DB] leading-relaxed max-w-xl">
              An intimate limestone retreat where warm architecture, natural linens, and unhurried hospitality meet timeless rest.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/rooms"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#FAF7F2] text-[#2B1E16] text-sm font-medium hover:bg-[#EFE8DC] transition-colors"
              >
                Book Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#about"
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#FAF7F2]/60 text-[#FAF7F2] text-sm font-medium hover:bg-[#FAF7F2]/10 transition-colors"
              >
                Explore the Hotel
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Availability Search Bar anchored cleanly below Hero */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 -mt-8 relative z-20">
        <AvailabilityBar />
      </section>

      {/* About / Hotel Introduction */}
      <section id="about" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#7A583B] mb-3">Our Philosophy</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-[1.12]">
                A sanctuary shaped by stone, timber, and quiet light.
              </h2>
              <p className="mt-6 text-base text-[#5C4F43] leading-relaxed">
                Set amidst sunlit olive groves, {settings.hotel_name} offers twenty-five thoughtfully composed rooms and suites. Every space balances crisp ivory linens, honed travertine, and rich walnut joinery to invite immediate calm the moment you arrive.
              </p>
              <p className="mt-4 text-base text-[#5C4F43] leading-relaxed">
                Whether visiting for a coastal retreat, celebratory weekend, or restorative family stay, our team tailors every detail around your comfort.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-[#E6DDD0] grid grid-cols-3 gap-6">
              <div>
                <p className="font-serif text-3xl text-[#2B1E16] tabular-nums">5</p>
                <p className="text-xs text-[#6E6053] mt-1">Room Categories</p>
              </div>
              <div>
                <p className="font-serif text-3xl text-[#2B1E16] tabular-nums">24h</p>
                <p className="text-xs text-[#6E6053] mt-1">Concierge Desk</p>
              </div>
              <div>
                <p className="font-serif text-3xl text-[#2B1E16] tabular-nums">4.9</p>
                <p className="text-xs text-[#6E6053] mt-1">Guest Rating</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="overflow-hidden aspect-[4/5] sm:aspect-auto sm:h-full min-h-[280px]">
              <SafeImage
                src="/src/assets/images/room_deluxe_king_1797990465544.jpg"
                alt="Deluxe room garden balcony"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="overflow-hidden aspect-[4/5] sm:aspect-auto sm:h-full min-h-[280px]">
              <SafeImage
                src="/src/assets/images/room_premium_panoramic_1797990465287.jpg"
                alt="Freestanding limestone soaking tub"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Rooms Section */}
      <section className="bg-[#F2ECE2] py-20 sm:py-24 border-y border-[#E6DDD0]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-medium text-[#7A583B] mb-2">Accommodations</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
                Featured Rooms &amp; Suites
              </h2>
            </div>
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#2B1E16] border-b border-[#2B1E16] pb-1 hover:text-[#7A583B] hover:border-[#7A583B] transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              View All Rooms
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingRooms ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white border border-[#E6DDD0] h-[440px] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {featuredRooms.map((room) => (
                <RoomCard key={room.id} room={room} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Hotel Facilities & Amenities */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="max-w-xl mb-12">
          <p className="text-xs font-medium text-[#7A583B] mb-2">Facilities &amp; Services</p>
          <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
            Thoughtful amenities for every moment of your stay.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E6DDD0]">
          {AMENITIES.map((item) => (
            <div key={item.number} className="p-8 border-r border-b border-[#E6DDD0] bg-[#FAF7F2]">
              <p className="font-mono text-xs text-[#7A583B] tabular-nums mb-4">{item.number}</p>
              <h3 className="font-serif text-2xl font-medium text-[#2B1E16]">{item.title}</h3>
              <p className="mt-3 text-sm text-[#5C4F43] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      {reviews.length > 0 && (
        <section className="bg-white border-y border-[#E6DDD0] py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="max-w-xl mb-12">
              <p className="text-xs font-medium text-[#7A583B] mb-2">Guest Reflections</p>
              <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
                Words from those who stayed.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {reviews.map((review) => (
                <article key={review.id} className="flex flex-col justify-between pb-6 border-b border-[#E6DDD0] md:border-b-0 md:pr-6 md:border-r last:border-r-0">
                  <div>
                    <div className="flex items-center gap-1 mb-4" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#7A583B] text-[#7A583B]" />
                      ))}
                    </div>
                    {review.title && (
                      <h3 className="font-serif text-xl font-medium text-[#2B1E16] mb-2">
                        {review.title}
                      </h3>
                    )}
                    <p className="text-sm text-[#5C4F43] leading-relaxed">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#EFE8DC] text-xs text-[#6E6053]">
                    <p className="font-medium text-[#2B1E16]">{review.guest_name}</p>
                    <p className="mt-0.5">
                      {review.guest_location || 'Verified Guest'}
                      {review.room_name ? ` · ${review.room_name}` : ''}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Gallery Section */}
      <section id="gallery" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-medium text-[#7A583B] mb-2">Atmosphere</p>
            <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
              Property Gallery
            </h2>
          </div>
          <p className="text-sm text-[#6E6053] max-w-sm">
            Select any photograph to explore our rooms, suites, and courtyard architecture in full detail.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {GALLERY_ITEMS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group text-left overflow-hidden bg-[#F2ECE2] border border-[#E6DDD0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B1E16]"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={item.src}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-4 bg-white border-t border-[#E6DDD0]">
                <p className="font-serif text-lg text-[#2B1E16]">{item.title}</p>
                <p className="text-xs text-[#6E6053] mt-0.5">{item.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="bg-[#F2ECE2] border-t border-[#E6DDD0] py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#7A583B] mb-2">Get in Touch</p>
            <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2B1E16] leading-tight">
              Concierge &amp; Reservations
            </h2>
            <p className="mt-4 text-sm text-[#5C4F43] leading-relaxed">
              Questions regarding private events, family connecting suites, airport transfers, or extended stays? Our hospitality desk responds promptly every day.
            </p>

            <div className="mt-8 space-y-5 border-t border-[#D8CBB8] pt-6 text-sm">
              <div>
                <p className="text-xs text-[#6E6053] mb-1">Address</p>
                <p className="text-[#2B1E16]">{settings.contact_address}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053] mb-1">Telephone</p>
                <p className="text-[#2B1E16] tabular-nums">{settings.contact_phone}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053] mb-1">Email</p>
                <p className="text-[#2B1E16]">{settings.contact_email}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6053] mb-1">Arrival &amp; Departure</p>
                <p className="text-[#2B1E16]">
                  Check-in from {settings.check_in_time} · Check-out by {settings.check_out_time}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    placeholder="Reservation inquiry, private event..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How may we assist with your upcoming stay?"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
                />
              </div>

              <button
                type="submit"
                disabled={sendingContact}
                className="px-7 py-3 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60 transition-colors"
              >
                {sendingContact ? 'Sending Inquiry...' : 'Send Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Gallery Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-[#1E150F]/90 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxItem(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
        >
          <div
            className="max-w-4xl w-full bg-[#FAF7F2] border border-[#463428] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/10] bg-[#1E150F]">
              <SafeImage src={lightboxItem.src} alt={lightboxItem.title} className="w-full h-full object-cover" />
            </div>
            <div className="px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-2xl text-[#2B1E16]">{lightboxItem.title}</h3>
                <p className="text-xs text-[#6E6053]">{lightboxItem.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="p-2 text-[#2B1E16] hover:bg-[#EFE8DC] transition-colors"
                aria-label="Close gallery preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
