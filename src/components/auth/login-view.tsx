'use client';

import React, { FormEvent, useState } from 'react';
import { Activity, ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { getAuthErrorMessage, validateIIMSEmail } from '@/lib/auth';
import { AuthService } from '@/services/auth.service';

export function LoginView() {
  const { setCurrentUser, setViewStage } = useAppStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showContactAdmin, setShowContactAdmin] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!validateIIMSEmail(email)) {
      setError('Use your @iimsambalpur.ac.in institute email.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await AuthService.login({ email: email.trim().toLowerCase(), password });
      const token = response.data?.token || response.token || response.sessionToken;
      const user = response.data?.user || response.user;
      if (!response.success || !token || !user) {
        setError(response.error || 'Unable to sign in. Please check your credentials.');
        return;
      }
      setCurrentUser(user, token);
    } catch (loginError) {
      setError(getAuthErrorMessage(loginError));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <section className="w-full max-w-md rounded-3xl border border-border bg-card p-7 shadow-2xl shadow-black/40 sm:p-9">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-xl font-semibold tracking-tight">HealthMate</span>
        </div>

        <div className="mb-7 text-center">
          <h1 className="text-2xl font-semibold">Sign In</h1>
          <p className="mt-2 text-sm text-slate-400">Use your IIM Sambalpur account.</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm text-slate-300">Institute Email</span>
            <span className="flex items-center gap-3 rounded-xl border border-border bg-input px-3.5 focus-within:border-emerald-400/60">
              <Mail className="h-4 w-4 shrink-0 text-slate-500" />
              <input
                autoComplete="email"
                className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@iimsambalpur.ac.in"
                required
                type="email"
                value={email}
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm text-slate-300">Password</span>
            <span className="flex items-center gap-3 rounded-xl border border-border bg-input px-3.5 focus-within:border-emerald-400/60">
              <LockKeyhole className="h-4 w-4 shrink-0 text-slate-500" />
              <input
                autoComplete="current-password"
                className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type="password"
                value={password}
              />
            </span>
          </label>

          {error && (
            <p aria-live="polite" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoading}
            type="submit"
          >
            {isLoading ? 'Signing in…' : 'Sign In'}
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            className="text-sm text-slate-400 transition hover:text-emerald-300"
            onClick={() => setShowContactAdmin((visible) => !visible)}
            type="button"
          >
            Forgot password?
          </button>
          {showContactAdmin && <p className="mt-2 text-sm text-slate-300">Contact administrator</p>}
        </div>

        <p className="mt-7 border-t border-border pt-6 text-center text-sm text-slate-400">
          Don&apos;t have an account?{' '}
          <button className="font-medium text-emerald-300 hover:text-emerald-200" onClick={() => setViewStage('signup')} type="button">
            Create Account
          </button>
        </p>
      </section>
    </main>
  );
}
