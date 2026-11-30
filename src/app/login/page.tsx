'use client';

import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DEMO_ACCOUNTS } from '@/lib/constants';

function LoginFormContent() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setIsSubmitting(true);

    const res = await login(email, password);
    if (!res.ok) {
      setError(res.error || 'Invalid login details or inactive account');
      setIsSubmitting(false);
    }
  };

  const quickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(demoEmail === 'admin@agromedia.demo' ? 'admin123' : '123456');
    setError('');
  };

  return (
    <div className="min-h-screen grid place-items-center p-4 bg-gradient-to-br from-[#eaf4ed] to-[#f7f9f7]">
      <div className="w-full max-w-[440px] bg-white p-6 sm:p-7 rounded-2xl shadow-[0_16px_48px_rgba(20,60,38,.09)] border border-[#e4eae6]">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-[10px] bg-[#23875b] grid place-items-center text-white shrink-0">
            <Play className="w-4 h-4 fill-current" />
          </div>
          <div>
            <b className="block text-[15px] text-[#17231d] leading-tight">Agro Media Flow</b>
            <div className="text-xs text-[#67766e]">Video Production Workspace</div>
          </div>
        </div>

        <h1 className="text-[22px] font-bold text-[#17231d] mb-1">Welcome back</h1>
        <p className="text-[#67766e] text-sm mb-5">Sign in to continue.</p>

        {error && (
          <div className="mb-4 rounded-lg bg-[#fdebea] border border-[#f0b9b6] px-3 py-2 text-xs font-medium text-[#a23d38]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#47574e] mb-1">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@agromedia.demo"
              className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-sm outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#47574e] mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-sm outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-sm py-2.5 transition-colors"
          >
            {isSubmitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="bg-[#f7faf8] border border-[#e4eae6] rounded-[10px] p-3.5 mt-5 text-xs text-[#526158]">
          <b>Demo Accounts</b>{' '}
          <span className="text-[#67766e]">
            (password: <code className="text-[#16734c] font-semibold">123456</code>, admin:{' '}
            <code className="text-[#16734c] font-semibold">admin123</code>)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-[78px_1fr] gap-x-2 gap-y-2 sm:gap-y-1.5 mt-2.5 items-baseline">
            {DEMO_ACCOUNTS.map((group) => (
              <React.Fragment key={group.role}>
                <span className="font-semibold text-[#17231d]">{group.role}</span>
                <span className="flex flex-wrap gap-x-1.5 gap-y-1 min-w-0">
                  {group.emails.map((em, i) => (
                    <React.Fragment key={em}>
                      {i > 0 && <span className="text-[#9aa8a0]">·</span>}
                      <button
                        type="button"
                        onClick={() => quickFill(em)}
                        className="text-[#16734c] font-semibold hover:underline text-left font-mono break-all"
                        title="Click to fill credentials"
                      >
                        {em}
                      </button>
                    </React.Fragment>
                  ))}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginFormContent />
    </AuthProvider>
  );
}
