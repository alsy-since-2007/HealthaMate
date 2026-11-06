'use client';

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { getGoogleAuthUrl } from '@/lib/auth';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path fill="#EA4335" d="M12 10.2v3.92h5.45c-.23 1.27-.96 2.35-2.05 3.07l3.31 2.57c1.93-1.78 3.04-4.41 3.04-7.56 0-.72-.07-1.41-.2-2.08H12Z" />
      <path fill="#34A853" d="M12 21.8c2.74 0 5.04-.9 6.72-2.45l-3.31-2.57c-.92.62-2.09.98-3.41.98-2.62 0-4.85-1.77-5.64-4.15H.96v2.66A9.8 9.8 0 0 0 12 21.8Z" />
      <path fill="#FBBC05" d="M6.36 18.06A5.96 5.96 0 0 1 5.96 15.5V12.84H2.76A9.8 9.8 0 0 0 2 12c0-1.57.38-3.05 1.05-4.35l3.31 2.57A5.99 5.99 0 0 1 6.36 12c0 .77.14 1.5.4 2.2l-.4 3.86Z" />
      <path fill="#4285F4" d="M12 4.3c1.47 0 2.79.51 3.84 1.51l2.84-2.83A9.8 9.8 0 0 0 12 2a9.8 9.8 0 0 0-8.69 5.33l3.31 2.57A5.98 5.98 0 0 1 12 4.3Z" />
    </svg>
  );
}

export function LoginView() {
  const { setViewStage } = useAppStore();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth_error');
    const storedAuthError = window.localStorage.getItem('healthmate_auth_error');
    if (authError || storedAuthError) {
      setError(authError ? decodeURIComponent(authError) : storedAuthError);
      window.localStorage.removeItem('healthmate_auth_error');
    }
    if (authError) {
      const url = new URL(window.location.href);
      url.searchParams.delete('auth_error');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleGoogleLogin = () => {
    setError(null);
    try {
      const authUrl = getGoogleAuthUrl();
      setIsLoading(true);
      window.location.assign(authUrl);
    } catch (loginError) {
      setIsLoading(false);
      setError(loginError instanceof Error ? loginError.message : 'Unable to start Google sign-in.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0f13] text-white flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <button
          onClick={() => setViewStage('landing')}
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-[0_20px_60px_rgba(2,6,23,0.8)] sm:p-8">
          <div className="mb-6 flex justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </div>

          <div className="mb-6 text-center">
            <p className="mb-2 text-xs uppercase tracking-[0.24em] text-slate-400">IIM Sambalpur</p>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Welcome to HealthMate</h1>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-700 bg-white px-4 py-3 text-sm font-medium text-slate-900 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <GoogleLogo />
            <span>{isLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="mt-6 flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
            <span className="h-px flex-1 bg-slate-700" />
            <span>Official sign-in</span>
            <span className="h-px flex-1 bg-slate-700" />
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">
            <Sparkles className="h-4 w-4" />
            Access restricted to @iimsambalpur.ac.in only
          </div>
        </div>
      </div>
    </div>
  );
}
