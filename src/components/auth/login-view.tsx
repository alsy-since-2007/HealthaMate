'use client';

import React, { useState } from 'react';
import { Activity, Mail, ArrowRight, ShieldCheck, AlertCircle, ArrowLeft, UserCheck, Globe } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ALLOWED_DOMAIN } from '@/lib/auth';

export function LoginView() {
  const { setViewStage, setAuthEmail } = useAppStore();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth_error');
    if (authError) {
      setError(decodeURIComponent(authError));
      const url = new URL(window.location.href);
      url.searchParams.delete('auth_error');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const clean = email.trim().toLowerCase();
    if (!clean.endsWith(`@${ALLOWED_DOMAIN}`)) {
      setError(`Access restricted: Please enter an official @${ALLOWED_DOMAIN} email address.`);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, purpose: 'LOGIN' })
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error || 'Failed to send OTP. Please try again.');
      } else {
        setAuthEmail(clean);
        setViewStage('otp');
      }
    } catch {
      setError('Unable to connect to server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const backendBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');
    window.location.href = `${backendBase}/auth/google/login`;
  };

  return (
    <div className="min-h-screen bg-[#080c10] text-gray-100 flex flex-col justify-between p-4 sm:p-6 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between max-w-5xl mx-auto w-full">
        <button
          onClick={() => setViewStage('landing')}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-sm text-white">HealthMate</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500/30 text-emerald-300">
            IIM Sambalpur
          </span>
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md mx-auto w-full my-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Sign In to HealthMate
          </h1>
          <p className="text-xs text-gray-400">
            Enter your official IIM Sambalpur student or faculty email address to receive a secure login code.
          </p>
        </div>

        <div className="rounded-2xl bg-[#0c1015] border border-white/10 p-6 sm:p-8 space-y-6 shadow-2xl">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-3 rounded-xl border border-white/10 bg-white/[0.03] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-white font-medium text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Globe className="w-4 h-4 text-emerald-400" />
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-gray-500">
              <span className="h-px flex-1 bg-white/10" />
              <span>or use campus email</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-300 block">
                  Official Campus Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="rollnumber@iimsambalpur.ac.in"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 focus:border-emerald-500 focus:outline-none text-xs text-white placeholder-gray-500 font-mono"
                    required
                  />
                </div>
                <span className="text-[10px] text-gray-500 font-mono block">
                  Allowed domain: @{ALLOWED_DOMAIN}
                </span>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <span>{isLoading ? 'Sending Security Code...' : 'Send Verification OTP'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          <div className="text-center pt-2 text-xs text-gray-400">
            Don&apos;t have an account yet?{' '}
            <button
              onClick={() => setViewStage('signup')}
              className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="text-center text-[11px] text-gray-500 font-mono">
        Secured with Resend OTP Verification &bull; IIM Sambalpur Dining Network
      </div>
    </div>
  );
}
