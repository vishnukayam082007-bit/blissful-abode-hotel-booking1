import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BedDouble,
  CalendarCheck2,
  Users,
  CreditCard,
  FileBarChart2,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowLeft,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/rooms', label: 'Rooms', icon: BedDouble },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck2 },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/admin/settings', label: 'Settings & Inbox', icon: Settings },
];

export function AdminLayout() {
  const { user, isAuthenticated, isAdmin, login, setupAdmin, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Setup / Login form state
  const [fullName, setFullName] = useState('Hotel Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAdmin) {
      setCheckingSetup(false);
      return;
    }
    let active = true;
    apiRequest<{ needsSetup: boolean }>('/api/auth/admin-status')
      .then((res) => {
        if (active) setNeedsSetup(res.needsSetup);
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });
    return () => { active = false; };
  }, [isAdmin]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await setupAdmin({ fullName, email, password });
      setNeedsSetup(false);
      notify('Admin account created and unlocked.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create admin account.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const signedIn = await login(email, password);
      if (signedIn.role !== 'admin') {
        notify('This account does not have administrator privileges.', 'error');
      } else {
        notify('Signed in to Blissful Abode Admin Console.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Admin sign-in failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingSetup) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-sm text-[#6E6053]">
        Loading admin console...
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-center items-center px-5 py-16">
        <div className="w-full max-w-md">
          <Link to="/" className="inline-flex items-center gap-2 text-xs text-[#6E6053] hover:text-[#2B1E16] mb-6">
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Hotel Website
          </Link>

          <p className="font-serif text-3xl text-[#2B1E16]">Blissful Abode</p>
          <p className="text-xs font-medium text-[#7A583B] mt-1">
            {needsSetup ? 'First-Run Admin Setup' : 'Administrator Sign In'}
          </p>

          {needsSetup ? (
            <form onSubmit={handleSetup} className="mt-6 bg-white border border-[#E6DDD0] p-7 space-y-4">
              <p className="text-sm text-[#5C4F43] leading-relaxed">
                No administrator account exists yet. Create your secure admin login below. Once saved, this setup screen locks automatically.
              </p>
              <div>
                <label htmlFor="adm-name" className="block text-xs font-medium text-[#6E6053] mb-1">Full Name</label>
                <input
                  id="adm-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <div>
                <label htmlFor="adm-email" className="block text-xs font-medium text-[#6E6053] mb-1">Admin Email</label>
                <input
                  id="adm-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@blissfulabode.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <div>
                <label htmlFor="adm-pass" className="block text-xs font-medium text-[#6E6053] mb-1">Password</label>
                <input
                  id="adm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
              >
                {submitting ? 'Creating Admin...' : 'Claim Admin Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 bg-white border border-[#E6DDD0] p-7 space-y-4">
              {isAuthenticated && !isAdmin && (
                <p className="text-xs text-[#9B2C2C] bg-[#FFF5F5] border border-[#E8C5C5] p-3">
                  You are signed in as {user?.email} (customer). Sign in with an administrator account to continue.
                </p>
              )}
              <div>
                <label htmlFor="adm-l-email" className="block text-xs font-medium text-[#6E6053] mb-1">Admin Email</label>
                <input
                  id="adm-l-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@blissfulabode.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <div>
                <label htmlFor="adm-l-pass" className="block text-xs font-medium text-[#6E6053] mb-1">Password</label>
                <input
                  id="adm-l-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
              >
                {submitting ? 'Signing In...' : 'Sign In to Console'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#2B1E16] text-[#E6DDD0]">
      <div className="px-6 py-6 border-b border-[#463428]">
        <Link to="/" className="font-serif text-2xl font-semibold text-[#FAF7F2] block whitespace-nowrap">
          Blissful Abode
        </Link>
        <p className="text-xs text-[#C2B2A0] mt-1">Admin Management Console</p>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Admin navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#3F2C20] text-[#FAF7F2]'
                  : 'text-[#CFC1B0] hover:text-[#FAF7F2] hover:bg-[#37261C]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-[#463428] space-y-2 text-xs">
        <p className="px-2 text-[#FAF7F2] truncate">{user?.full_name}</p>
        <p className="px-2 text-[#B7A695] truncate">{user?.email}</p>
        <div className="flex items-center justify-between pt-2">
          <Link to="/" className="px-2 py-1.5 text-[#CFC1B0] hover:text-[#FAF7F2]">
            View Website
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 text-[#CFC1B0] hover:text-[#FAF7F2]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-[#1E150F]/60" onClick={() => setSidebarOpen(false)}>
            <button
              type="button"
              className="m-4 p-2 bg-[#FAF7F2] text-[#2B1E16]"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 bg-[#FAF7F2] border-b border-[#E6DDD0] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 text-[#2B1E16]"
            aria-label="Open admin menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-serif text-xl text-[#2B1E16]">Blissful Abode Admin</span>
          <Link to="/" className="text-xs text-[#7A583B]">Site</Link>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
