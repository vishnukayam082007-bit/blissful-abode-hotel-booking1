import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const location = useLocation();

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'About', to: '/#about' },
    { label: 'Rooms', to: '/rooms' },
    { label: 'Gallery', to: '/#gallery' },
    { label: 'Contact', to: '/#contact' },
    { label: 'Admin', to: '/admin' },
  ];

  const handleNavClick = (to: string) => {
    setMobileOpen(false);
    if (to.startsWith('/#') && location.pathname === '/') {
      const targetId = to.slice(2);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const firstName = user?.full_name.split(' ')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6DDD0]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark element */}
        <Link
          to="/"
          className="font-serif text-2xl font-semibold tracking-tight text-[#2B1E16] whitespace-nowrap shrink-0"
        >
          Blissful Abode
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#5C4F43]" aria-label="Main navigation">
          {navLinks.map((item) => {
            const active =
              item.to === '/'
                ? location.pathname === '/' && !location.hash
                : location.pathname.startsWith(item.to);
            return item.to.startsWith('/#') ? (
              <a
                key={item.label}
                href={item.to}
                onClick={() => handleNavClick(item.to)}
                className="whitespace-nowrap shrink-0 hover:text-[#2B1E16] transition-colors py-1 border-b border-transparent hover:border-[#7A583B]"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b ${
                  active
                    ? 'text-[#2B1E16] border-[#2B1E16]'
                    : 'border-transparent hover:text-[#2B1E16] hover:border-[#7A583B]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Account link & primary booking action */}
        <div className="hidden lg:flex items-center gap-5 shrink-0">
          {isAuthenticated ? (
            <Link
              to={isAdmin ? '/admin' : '/my-bookings'}
              className="text-sm font-medium text-[#5C4F43] hover:text-[#2B1E16] whitespace-nowrap shrink-0 transition-colors"
            >
              {isAdmin ? 'Admin Console' : firstName}
            </Link>
          ) : (
            <Link
              to="/login"
              className="text-sm font-medium text-[#5C4F43] hover:text-[#2B1E16] whitespace-nowrap shrink-0 transition-colors"
            >
              Login
            </Link>
          )}
          <Link
            to="/rooms"
            className="px-5 py-2.5 text-sm font-medium bg-[#2B1E16] text-[#FAF7F2] hover:bg-[#3F2C20] transition-colors whitespace-nowrap shrink-0"
          >
            Book Now
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2 -mr-2 text-[#2B1E16] hover:bg-[#F2ECE2] transition-colors"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E6DDD0] bg-[#FAF7F2] px-5 py-5">
          <nav className="flex flex-col gap-3 text-base text-[#2B1E16]">
            {navLinks.map((item) =>
              item.to.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={() => handleNavClick(item.to)}
                  className="py-1.5 border-b border-[#EFE8DC]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 border-b border-[#EFE8DC]"
                >
                  {item.label}
                </Link>
              )
            )}
            <Link to="/lookup-booking" onClick={() => setMobileOpen(false)} className="py-1.5 border-b border-[#EFE8DC]">
              Find Booking
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  to={isAdmin ? '/admin' : '/my-bookings'}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 border-b border-[#EFE8DC]"
                >
                  {isAdmin ? 'Admin Console' : 'My Bookings'}
                </Link>
                <Link to="/profile" onClick={() => setMobileOpen(false)} className="py-1.5 border-b border-[#EFE8DC]">
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="text-left py-1.5 text-[#7A583B]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-4 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 border border-[#2B1E16] text-sm font-medium"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium"
                >
                  Register
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
