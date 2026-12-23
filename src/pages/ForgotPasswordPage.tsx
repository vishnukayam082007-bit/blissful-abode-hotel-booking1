import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';

export function ForgotPasswordPage() {
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setSubmittedMsg(res.message);
      notify('Reset request submitted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to process request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <Link to="/login" className="inline-flex items-center gap-2 text-xs text-[#6E6053] hover:text-[#2B1E16] mb-6">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </Link>

        <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Reset Password</h1>
        <p className="mt-2 text-sm text-[#6E6053]">
          Enter your registered email address and we will prepare password recovery instructions.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5">
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[#6E6053] mb-1.5">
              Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#DDD2C2] focus:outline-none focus:border-[#2B1E16]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Send Reset Instructions'}
          </button>

          {submittedMsg && (
            <p className="text-xs leading-relaxed text-[#5C4F43] bg-[#FAF7F2] border border-[#E6DDD0] p-3.5">
              {submittedMsg}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
