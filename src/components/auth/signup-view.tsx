'use client';

import React, { FormEvent, useState } from 'react';
import { Activity, ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { getAuthErrorMessage, validateIIMSEmail } from '@/lib/auth';
import { AuthService } from '@/services/auth.service';

export function SignUpView() {
  const { setCurrentUser, setViewStage } = useAppStore();
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!validateIIMSEmail(email)) {
      setError('Use your @iimsambalpur.ac.in institute email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!rollNumber.trim()) {
      setError('Roll number is required.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await AuthService.register({
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      const token = response.data?.token || response.token || response.sessionToken;
      const user = response.data?.user || response.user;
      if (!response.success || !token || !user) {
        setError(response.error || 'Unable to create your account.');
        return;
      }
      setCurrentUser(user, token, 'onboarding');
    } catch (registerError) {
      setError(getAuthErrorMessage(registerError));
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
          <h1 className="text-2xl font-semibold">Create Account</h1>
          <p className="mt-2 text-sm text-slate-400">Register with your IIM Sambalpur details.</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <AuthField icon={<UserRound className="h-4 w-4" />} label="Name">
            <input autoComplete="name" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600" onChange={(event) => setName(event.target.value)} placeholder="Your full name" required value={name} />
          </AuthField>
          <AuthField icon={<UserRound className="h-4 w-4" />} label="Roll Number">
            <input className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600" onChange={(event) => setRollNumber(event.target.value)} placeholder="Your institute roll number" required value={rollNumber} />
          </AuthField>
          <AuthField icon={<Mail className="h-4 w-4" />} label="Institute Email">
            <input autoComplete="email" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600" onChange={(event) => setEmail(event.target.value)} placeholder="name@iimsambalpur.ac.in" required type="email" value={email} />
          </AuthField>
          <AuthField icon={<LockKeyhole className="h-4 w-4" />} label="Password">
            <input autoComplete="new-password" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600" onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required type="password" value={password} />
          </AuthField>
          <AuthField icon={<LockKeyhole className="h-4 w-4" />} label="Confirm Password">
            <input autoComplete="new-password" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-600" onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter password again" required type="password" value={confirmPassword} />
          </AuthField>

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
            {isLoading ? 'Creating account…' : 'Create Account'}
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-7 border-t border-border pt-6 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <button className="font-medium text-emerald-300 hover:text-emerald-200" onClick={() => setViewStage('login')} type="button">
            Sign In
          </button>
        </p>
      </section>
    </main>
  );
}

function AuthField({ children, icon, label }: { children: React.ReactNode; icon: React.ReactNode; label: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-slate-300">{label}</span>
      <span className="flex items-center gap-3 rounded-xl border border-border bg-input px-3.5 focus-within:border-emerald-400/60">
        <span className="shrink-0 text-slate-500">{icon}</span>
        {children}
      </span>
    </label>
  );
}
