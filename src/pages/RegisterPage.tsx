import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SafeImage } from '../components/SafeImage';

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      notify('Password must be at least 8 characters.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      notify('Passwords do not match.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register({ fullName, email, phone, password, address });
      notify(`Welcome to Blissful Abode, ${user.full_name}.`, 'success');
      navigate('/my-bookings');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Registration failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[82vh] grid grid-cols-1 lg:grid-cols-12">
      <div className="hidden lg:block lg:col-span-5 relative bg-[#2B1E16]">
        <SafeImage
          src="/src/assets/images/room_executive_suite_1797990463509.jpg"
          alt="Blissful Abode Executive Suite"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#1E150F]/45" aria-hidden="true" />
        <div className="relative z-10 h-full flex flex-col justify-end p-14 text-[#FAF7F2]">
          <p className="font-serif italic text-xl text-[#E6DDD0]">Guest Membership</p>
          <h2 className="mt-2 font-serif text-4xl font-medium leading-tight">
            Faster reservations and a unified history of every stay.
          </h2>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center px-5 sm:px-10 py-14">
        <div className="w-full max-w-lg">
          <p className="text-xs font-medium text-[#7A583B] mb-2">Create Account</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Register</h1>
          <p className="mt-2 text-sm text-[#6E6053]">
            Join Blissful Abode to manage bookings, view receipts, and share stay reviews.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#6E6053] mb-1">Full Name</label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-[#6E6053] mb-1">Phone Number</label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#6E6053] mb-1">Email Address</label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>

            <div>
              <label htmlFor="reg-address" className="block text-xs font-medium text-[#6E6053] mb-1">City / Address (Optional)</label>
              <input
                id="reg-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="San Francisco, CA"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#6E6053] mb-1">Password</label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#6E6053] mb-1">Confirm Password</label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 mt-2 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-sm text-[#6E6053] text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-[#2B1E16] font-medium underline underline-offset-2">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
