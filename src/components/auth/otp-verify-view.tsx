'use client';

import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function OtpVerifyView() {
  const { setViewStage } = useAppStore();

  useEffect(() => {
    setViewStage('login');
  }, [setViewStage]);

  return (
    <div className="min-h-screen bg-[#0b0f13] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111827] p-6 text-center shadow-[0_20px_60px_rgba(2,6,23,0.8)]">
        <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-slate-400">Google Only</p>
        <h1 className="text-2xl font-semibold tracking-tight text-white">OTP verification is disabled</h1>
        <p className="mt-3 text-sm text-slate-300">HealthMate now authenticates through Google only. Sign in with your official IIM Sambalpur account.</p>
        <button
          type="button"
          onClick={() => setViewStage('login')}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-100"
        >
          Continue with Google
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setViewStage('landing')}
          className="mt-3 inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </button>
      </div>
    </div>
  );
}
