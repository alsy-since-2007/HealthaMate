'use client';

import React, { FormEvent, useState } from 'react';
import { Activity, HeartPulse, Ruler, Scale, Target, UserRound } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ActivityLevel, Gender, GoalType } from '@/lib/types';
import type { User } from '@/lib/types';
import { ProfileService } from '@/services/profile.service';

interface OnboardingWizardProps {
  onComplete: (user: User, sessionToken: string) => void;
}

const fieldClassName =
  'mt-2 h-12 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-emerald-400/60';

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | ''>('');
  const [goalType, setGoalType] = useState<GoalType | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await ProfileService.updateProfile({
        age: Number(age),
        gender,
        height: Number(height),
        weight: Number(weight),
        activityLevel,
        goalType,
        completeOnboarding: true,
      });

      if (!response.success || !response.profile?.onboardingComplete) {
        throw new Error(response.message || 'Unable to save your profile.');
      }

      const { currentUser, sessionToken } = useAppStore.getState();
      if (!currentUser || !sessionToken) {
        throw new Error('Your session expired. Please sign in again.');
      }
      const updatedUser = { ...currentUser, profile: response.profile };
      onComplete(updatedUser, sessionToken);
    } catch (saveError) {
      console.error('[OnboardingWizard] Profile save error:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'Unable to save your profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-card px-4 py-10 text-foreground">
      <section className="w-full max-w-2xl rounded-3xl border border-border bg-card p-6 shadow-2xl shadow-black/40 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
            <HeartPulse className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-emerald-300">HealthMate</p>
            <h1 className="text-xl font-semibold">Complete your profile</h1>
          </div>
        </div>

        <p className="mb-6 text-sm leading-6 text-slate-400">
          Add your details to calculate your health metrics. They are not calculated or shown before you submit this form.
        </p>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-300">
              <span className="flex items-center gap-2"><UserRound className="h-4 w-4 text-emerald-300" /> Age</span>
              <input className={fieldClassName} type="number" min="18" max="120" required value={age} onChange={(event) => setAge(event.target.value)} />
            </label>
            <label className="text-xs font-medium text-slate-300">
              Gender
              <select className={fieldClassName} required value={gender} onChange={(event) => setGender(event.target.value as Gender | '')}>
                <option value="">Select gender</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-300">
              <span className="flex items-center gap-2"><Ruler className="h-4 w-4 text-emerald-300" /> Height (cm)</span>
              <input className={fieldClassName} type="number" min="80" max="250" step="0.1" required value={height} onChange={(event) => setHeight(event.target.value)} />
            </label>
            <label className="text-xs font-medium text-slate-300">
              <span className="flex items-center gap-2"><Scale className="h-4 w-4 text-emerald-300" /> Weight (kg)</span>
              <input className={fieldClassName} type="number" min="20" max="500" step="0.1" required value={weight} onChange={(event) => setWeight(event.target.value)} />
            </label>
            <label className="text-xs font-medium text-slate-300">
              <span className="flex items-center gap-2"><Activity className="h-4 w-4 text-emerald-300" /> Activity level</span>
              <select className={fieldClassName} required value={activityLevel} onChange={(event) => setActivityLevel(event.target.value as ActivityLevel | '')}>
                <option value="">Select activity level</option>
                <option value="SEDENTARY">Sedentary</option>
                <option value="LIGHTLY_ACTIVE">Lightly active</option>
                <option value="MODERATELY_ACTIVE">Moderately active</option>
                <option value="VERY_ACTIVE">Very active</option>
                <option value="EXTREMELY_ACTIVE">Extremely active</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-300">
              <span className="flex items-center gap-2"><Target className="h-4 w-4 text-emerald-300" /> Health goal</span>
              <select className={fieldClassName} required value={goalType} onChange={(event) => setGoalType(event.target.value as GoalType | '')}>
                <option value="">Select a goal</option>
                <option value="WEIGHT_LOSS">Weight loss</option>
                <option value="FAT_LOSS">Fat loss</option>
                <option value="MUSCLE_GAIN">Muscle gain</option>
                <option value="WEIGHT_GAIN">Weight gain</option>
              </select>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-12 w-full rounded-xl bg-emerald-400 px-5 text-sm font-bold text-black transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Saving profile...' : 'Save and continue'}
          </button>
        </form>
      </section>
    </main>
  );
}
