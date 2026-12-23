import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { User } from '../types';

export function ProfilePage() {
  const { user, isAuthenticated, updateUser } = useAuth();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  if (!isAuthenticated || !user) {
    return (
      <div className="bg-[#FAF7F2] min-h-[70vh] flex items-center justify-center px-5 py-20">
        <div className="bg-white border border-[#E6DDD0] p-8 text-center max-w-md w-full">
          <h1 className="font-serif text-3xl text-[#2B1E16]">Sign In Required</h1>
          <Link to="/login" className="inline-block mt-5 px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium">
            Login
          </Link>
        </div>
      </div>
    );
  }

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User; message: string }>('/api/auth/profile', {
        method: 'PUT',
        body: { fullName, phone, address },
      });
      updateUser(res.user);
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-12 sm:py-16">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-8">
        <header className="flex items-end justify-between gap-4 pb-6 border-b border-[#E6DDD0]">
          <div>
            <p className="text-xs font-medium text-[#7A583B] mb-2">Guest Account</p>
            <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">My Profile</h1>
          </div>
          <Link to="/my-bookings" className="text-xs font-medium text-[#2B1E16] underline underline-offset-2">
            Back to My Bookings
          </Link>
        </header>

        <form onSubmit={handleProfileSave} className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
          <h2 className="font-serif text-2xl text-[#2B1E16]">Personal Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-name" className="block text-xs font-medium text-[#6E6053] mb-1">Full Name</label>
              <input
                id="pf-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
            <div>
              <label htmlFor="pf-email" className="block text-xs font-medium text-[#6E6053] mb-1">Email Address</label>
              <input
                id="pf-email"
                type="email"
                disabled
                value={user.email}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F2ECE2] border border-[#DDD2C2] text-[#6E6053]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-phone" className="block text-xs font-medium text-[#6E6053] mb-1">Phone</label>
              <input
                id="pf-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
            <div>
              <label htmlFor="pf-addr" className="block text-xs font-medium text-[#6E6053] mb-1">Address</label>
              <input
                id="pf-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <form onSubmit={handlePasswordSave} className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
          <h2 className="font-serif text-2xl text-[#2B1E16]">Update Password</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pw-cur" className="block text-xs font-medium text-[#6E6053] mb-1">Current Password</label>
              <input
                id="pw-cur"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-[#6E6053] mb-1">New Password</label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="px-6 py-2.5 border border-[#2B1E16] text-[#2B1E16] text-sm font-medium hover:bg-[#2B1E16] hover:text-[#FAF7F2] transition-colors disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
