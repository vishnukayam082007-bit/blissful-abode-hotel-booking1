import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';

export function Footer() {
  const { settings } = useSettings();

  return (
    <footer className="bg-[#2B1E16] text-[#E6DDD0]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#463428]">
          <div className="lg:col-span-1">
            <h2 className="font-serif text-3xl font-semibold text-[#FAF7F2] tracking-tight">
              {settings.hotel_name}
            </h2>
            <p className="mt-2 text-sm text-[#CFC1B0] italic font-serif text-base">
              {settings.tagline}
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#C9BAAB]">
              A quiet limestone sanctuary designed for unhurried stays, warm craftsmanship, and attentive hospitality.
            </p>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-[#FAF7F2] mb-4">Explore</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC1B0]">
              <li><Link to="/" className="hover:text-[#FAF7F2] transition-colors">Home</Link></li>
              <li><Link to="/rooms" className="hover:text-[#FAF7F2] transition-colors">Rooms & Suites</Link></li>
              <li><a href="/#about" className="hover:text-[#FAF7F2] transition-colors">About the Hotel</a></li>
              <li><a href="/#gallery" className="hover:text-[#FAF7F2] transition-colors">Gallery</a></li>
              <li><a href="/#contact" className="hover:text-[#FAF7F2] transition-colors">Contact</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-[#FAF7F2] mb-4">Guest Services</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC1B0]">
              <li><Link to="/login" className="hover:text-[#FAF7F2] transition-colors">Customer Login</Link></li>
              <li><Link to="/register" className="hover:text-[#FAF7F2] transition-colors">Create Account</Link></li>
              <li><Link to="/lookup-booking" className="hover:text-[#FAF7F2] transition-colors">Manage Reservation</Link></li>
              <li><Link to="/my-bookings" className="hover:text-[#FAF7F2] transition-colors">My Bookings</Link></li>
              <li><Link to="/admin" className="hover:text-[#FAF7F2] transition-colors">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-[#FAF7F2] mb-4">Reservations Desk</h3>
            <div className="space-y-2.5 text-sm text-[#CFC1B0]">
              <p>{settings.contact_address}</p>
              <p>{settings.contact_phone}</p>
              <p>{settings.contact_email}</p>
              <p className="pt-2 text-xs text-[#B7A695]">
                Check-in {settings.check_in_time} · Check-out {settings.check_out_time}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#B7A695]">
          <p>&copy; {new Date().getFullYear()} {settings.hotel_name}. All rights reserved.</p>
          <p>Free cancellation up to {settings.cancellation_hours} hours prior to check-in.</p>
        </div>
      </div>
    </footer>
  );
}
