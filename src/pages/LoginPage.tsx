import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SafeImage } from '../components/SafeImage';

export function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      notify(`Welcome back, ${user.full_name}.`, 'success');
      navigate(user.role === 'admin' ? '/admin' : '/my-bookings');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh] grid grid-cols-1 lg:grid-cols-12">
      <div className="hidden lg:block lg:col-span-6 relative bg-[#2B1E16]">
        <SafeImage
          src="/src/assets/images/hero_blissful_abode_1797990464614.jpg"
          alt="Blissful Abode courtyard"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#1E150F]/45" aria-hidden="true" />
        <div className="relative z-10 h-full flex flex-col justify-end p-14 text-[#FAF7F2]">
          <p className="font-serif italic text-xl text-[#E6DDD0]">Your Comfort, Our Priority.</p>
          <h2 className="mt-2 font-serif text-4xl font-medium leading-tight max-w-md">
            Return to quiet rest and effortless hospitality.
          </h2>
        </div>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center px-5 sm:px-10 py-16">
        <div className="w-full max-w-md">
          <p className="text-xs font-medium text-[#7A583B] mb-2">Guest Portal</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Sign In</h1>
          <p className="mt-2 text-sm text-[#6E6053]">
            Access your reservations, stay history, and personal preferences.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#6E6053] mb-1.5">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-[#6E6053]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs text-[#7A583B] hover:text-[#2B1E16]">
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] text-[#2B1E16] focus:outline-none focus:border-[#2B1E16]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-sm text-[#6E6053] text-center">
            New to Blissful Abode?{' '}
            <Link to="/register" className="text-[#2B1E16] font-medium underline underline-offset-2">
              Create an Account
            </Link>
          </p>
          <p className="mt-3 text-xs text-[#6E6053] text-center">
            Hotel staff?{' '}
            <Link to="/admin" className="text-[#7A583B] font-medium hover:text-[#2B1E16] underline underline-offset-2">
              Open Admin Portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
