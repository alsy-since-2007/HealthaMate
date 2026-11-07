'use client';

import React from 'react';
import { Printer } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function ReportGenerator() {
  const { currentUser } = useAppStore();
  const profile = currentUser?.profile;

  if (!profile?.onboardingComplete) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center">
        <h2 className="text-xl font-semibold text-foreground">Profile Incomplete</h2>
        <p className="mt-2 text-sm text-muted-foreground">Complete onboarding before generating a health report.</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-muted p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-foreground">Health Profile Report</h1>
          <p className="mt-1 text-xs text-muted-foreground">A summary of the information saved to your profile.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
        >
          <Printer className="h-4 w-4" />
          <span>Print / Save as PDF</span>
        </button>
      </header>

      <section className="space-y-5 rounded-2xl border border-border bg-card p-6 text-foreground print:bg-white print:text-black">
        <div className="border-b border-border pb-4 print:border-gray-300">
          <h2 className="text-lg font-bold">HealthMate</h2>
          <p className="mt-1 text-sm text-muted-foreground print:text-gray-600">
            {currentUser?.name || 'Name not available'} · {currentUser?.email || 'Email not available'}
          </p>
        </div>

        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <ReportValue label="Age" value={profile.age == null ? 'Not available' : `${profile.age} years`} />
          <ReportValue label="Height" value={profile.height == null ? 'Not available' : `${profile.height} cm`} />
          <ReportValue label="Weight" value={profile.weight == null ? 'Not available' : `${profile.weight} kg`} />
          <ReportValue label="BMI" value={profile.bmi == null ? 'Not available' : `${profile.bmi} (${profile.bmiCategory || 'Category unavailable'})`} />
          <ReportValue label="BMR" value={profile.bmr == null ? 'Not available' : `${profile.bmr} kcal`} />
          <ReportValue label="TDEE" value={profile.tdee == null ? 'Not available' : `${profile.tdee} kcal`} />
          <ReportValue label="Daily calorie target" value={profile.targetCalories == null ? 'Not available' : `${profile.targetCalories} kcal`} />
          <ReportValue label="Health score" value={profile.healthScore == null ? 'Not available' : `${profile.healthScore}/100`} />
          <ReportValue label="Nutrition score" value={profile.nutritionScore == null ? 'Not available' : `${profile.nutritionScore}/100`} />
        </dl>

        <p className="border-t border-border pt-4 text-xs text-gray-500 print:border-gray-300 print:text-gray-600">
          This report contains only profile data saved for this account.
        </p>
      </section>
    </div>
  );
}

function ReportValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted p-4 print:border-gray-200">
      <dt className="text-xs text-muted-foreground print:text-gray-600">{label}</dt>
      <dd className="mt-2 font-semibold">{value}</dd>
    </div>
  );
}
