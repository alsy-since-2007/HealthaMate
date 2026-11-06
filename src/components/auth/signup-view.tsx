'use client';

import React, { useState } from 'react';
import { Activity, Mail, User, ShieldCheck, ArrowRight, AlertCircle, ArrowLeft, Check } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ALLOWED_DOMAIN } from '@/lib/auth';

export function SignUpView() {
  const { setViewStage, setAuthEmail } = useAppStore();
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [diet, setDiet] = useState<'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN'>('VEGETARIAN');
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.endsWith(`@${ALLOWED_DOMAIN}`)) {
      setError(`Only official @${ALLOWED_DOMAIN} email accounts are eligible for registration.`);
      return;
    }

    if (!agreedToTerms) {
      setError('Please agree to the privacy and campus mess nutrition policy to proceed.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, name, rollNumber, diet })
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error || 'Unable to connect to server. Please try again.');
      } else {
        setAuthEmail(cleanEmail);
        setViewStage('otp');
      }
    } catch {
      setError('Unable to connect to server. Please try again.');
    } finally {
      setIsLoading(false);
    }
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
            Registration
          </span>
        </div>
      </div>

      {/* Main Registration Card */}
      <div className="max-w-md mx-auto w-full my-6 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Create Your Account
          </h1>
          <p className="text-xs text-gray-400">
            Register with your official IIM Sambalpur email to access personalized dining intelligence.
          </p>
        </div>

        <div className="rounded-2xl bg-[#0c1015] border border-white/10 p-6 sm:p-8 space-y-5 shadow-2xl">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. A L Sri Yadav"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 focus:border-emerald-500 focus:outline-none text-xs text-white placeholder-gray-500"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                Student Roll Number / Faculty ID
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. BSDSAI25-012 or MBA25-142"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 focus:border-emerald-500 focus:outline-none text-xs text-white placeholder-gray-500 font-mono"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                Institutional Campus Email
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
                Only @{ALLOWED_DOMAIN} domains are authorized
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                Dietary Preference
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['VEGETARIAN', 'EGGETARIAN', 'NON_VEGETARIAN'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDiet(type)}
                    className={`py-2 px-2 rounded-xl text-center text-xs font-medium border transition-all cursor-pointer ${
                      diet === type
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 font-semibold'
                        : 'bg-white/[0.02] border-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    {type === 'VEGETARIAN' ? 'Vegetarian' : type === 'EGGETARIAN' ? 'Eggetarian' : 'Non-Veg'}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 text-xs text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 mt-0.5"
                />
                <span>
                  I agree to the HealthMate Data Privacy Policy, ICMR Nutritional Estimation Standards, and Mess Dining Charter of IIM Sambalpur.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <span>{isLoading ? 'Processing Registration...' : 'Create Account & Verify Email'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="text-center pt-2 text-xs text-gray-400">
            Already have an account?{' '}
            <button
              onClick={() => setViewStage('login')}
              className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="text-center text-[11px] text-gray-500 font-mono">
        Authorized for MBA & Executive Cohorts &bull; IIM Sambalpur Dining Network
      </div>
    </div>
  );
}
