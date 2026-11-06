'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Heart,
  Utensils,
  AlertCircle,
  Activity,
  Target,
  ChevronRight,
  ChevronLeft,
  Check,
  Sparkles,
  Scale
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ActivityLevel, DietPreference, Gender, GoalType } from '@/lib/types';
import { calculateHealthMetrics } from '@/lib/health-engine';
import { ProfileService } from '@/services/profile.service';
import confetti from 'canvas-confetti';

interface OnboardingWizardProps {
  onComplete: () => void;
}

const CONDITIONS_LIST = [
  'Diabetes',
  'Hypertension',
  'Thyroid',
  'PCOS',
  'High Cholesterol',
  'Kidney Disease',
  'Heart Disease',
  'Digestive Disorders'
];

const ALLERGIES_LIST = [
  'Milk (Lactose)',
  'Gluten',
  'Soy',
  'Peanuts',
  'Egg',
  'Tree Nuts'
];

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { currentUser, updateCurrentUserProfile } = useAppStore();
  const [step, setStep] = useState(1);
  const totalSteps = 6;

  // Step 1: Personal
  const [name, setName] = useState(currentUser?.name || 'ALSY');
  const [age, setAge] = useState(24);
  const [gender, setGender] = useState<Gender>('MALE');
  const [height, setHeight] = useState(178);
  const [weight, setWeight] = useState(74);

  // Step 2: Health Conditions
  const [conditions, setConditions] = useState<string[]>([]);

  // Step 3: Diet
  const [dietPreference, setDietPreference] = useState<DietPreference>('VEGETARIAN');

  // Step 4: Allergies
  const [allergies, setAllergies] = useState<string[]>([]);

  // Step 5: Lifestyle
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('MODERATELY_ACTIVE');
  const [waterIntakeTarget, setWaterIntakeTarget] = useState(3200);
  const [sleepDuration, setSleepDuration] = useState(7.5);

  // Step 6: Goal
  const [goalType, setGoalType] = useState<GoalType>('FAT_LOSS');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleCondition = (c: string) => {
    setConditions(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const toggleAllergy = (a: string) => {
    setAllergies(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    try {
      const payload = {
        age,
        gender,
        height,
        weight,
        activityLevel,
        goalType,
        dietPreference,
        waterIntakeTarget,
        sleepDuration,
        conditions: conditions.map(name => ({ id: `cond_${name}`, name })),
        allergies: allergies.map(name => ({ id: `all_${name}`, name }))
      };

      const data = await ProfileService.updateProfile(payload);
      if (data.success && data.profile) {
        updateCurrentUserProfile(data.profile);
        confetti({
          particleCount: 60,
          spread: 80,
          origin: { y: 0.6 }
        });
        onComplete();
      } else {
        onComplete();
      }
    } catch (e) {
      console.error('[OnboardingWizard] Profile save error:', e);
      onComplete();
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculatedMetrics = calculateHealthMetrics({
    age,
    gender,
    height,
    weight,
    activityLevel,
    goalType
  });

  return (
    <div className="min-h-screen bg-[#070a0d] flex items-center justify-center p-4 text-white">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl bg-[#0c1116] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
      >
        {/* Step Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-xs font-mono text-gray-400 mb-2">
            <span className="text-emerald-400 font-bold">HealthMate Onboarding</span>
            <span>Step {step} of {totalSteps}</span>
          </div>
          <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
            <div
              style={{ width: `${(step / totalSteps) * 100}%` }}
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-300"
            />
          </div>
        </div>

        {/* STEP 1: Personal Information */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-emerald-400" />
                Personal Information
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Calibrates your baseline metabolic calculations for IIM Sambalpur dining.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-gray-300 font-semibold block mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-gray-300 font-semibold block mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="MALE" className="bg-[#0c1116]">Male</option>
                  <option value="FEMALE" className="bg-[#0c1116]">Female</option>
                  <option value="OTHER" className="bg-[#0c1116]">Other</option>
                </select>
              </div>

              <div>
                <label className="text-gray-300 font-semibold block mb-1">Age (Years)</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(parseInt(e.target.value) || 20)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-gray-300 font-semibold block mb-1">Height (cm)</label>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(parseFloat(e.target.value) || 170)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-gray-300 font-semibold block mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  value={weight}
                  onChange={(e) => setWeight(parseFloat(e.target.value) || 70)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center p-3 rounded-xl bg-white/[0.02] border border-white/5">
                <div>
                  <span className="text-[10px] text-gray-400 font-mono block">Calculated BMI</span>
                  <span className="text-base font-bold text-emerald-400 font-mono">
                    {calculatedMetrics.bmi} ({calculatedMetrics.bmiCategory})
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Health Conditions */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-400" />
                Medical & Clinical Information
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Select any conditions so the AI can alert you regarding sodium, desserts, or allergens.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {CONDITIONS_LIST.map((cond) => {
                const isSelected = conditions.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => toggleCondition(cond)}
                    className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-semibold'
                        : 'bg-white/[0.02] border-white/5 text-gray-300'
                    }`}
                  >
                    <span>{cond}</span>
                    <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                      isSelected ? 'bg-rose-500 border-rose-400 text-black' : 'border-white/20'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: Diet Preference */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Utensils className="w-5 h-5 text-emerald-400" />
                Diet Preference
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Filters meal options and menu recommendations in the IIM Sambalpur mess.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                { type: 'VEGETARIAN' as DietPreference, label: 'Vegetarian', desc: 'Plant foods, grains, dals, paneer, and dairy.' },
                { type: 'EGGETARIAN' as DietPreference, label: 'Eggetarian', desc: 'Vegetarian diet plus whole boiled eggs and egg curry.' },
                { type: 'NON_VEGETARIAN' as DietPreference, label: 'Non-Vegetarian', desc: 'All mess foods including chicken, eggs, and mutton specials.' }
              ].map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setDietPreference(item.type)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                    dietPreference === item.type
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/[0.02] border-white/5 text-gray-300'
                  }`}
                >
                  <div>
                    <span className="text-sm font-bold text-white block">{item.label}</span>
                    <span className="text-xs text-gray-400 mt-0.5 block">{item.desc}</span>
                  </div>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    dietPreference === item.type ? 'bg-emerald-500 border-emerald-400 text-black' : 'border-white/20'
                  }`}>
                    {dietPreference === item.type && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 4: Allergies */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-400" />
                Food Allergies & Intolerances
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Cross-references the daily menu to flag dishes containing these ingredients.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {ALLERGIES_LIST.map((item) => {
                const isSelected = allergies.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleAllergy(item)}
                    className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-semibold'
                        : 'bg-white/[0.02] border-white/5 text-gray-300'
                    }`}
                  >
                    <span>{item}</span>
                    <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                      isSelected ? 'bg-amber-500 border-amber-400 text-black' : 'border-white/20'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5: Lifestyle Information */}
        {step === 5 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-sky-400" />
                Lifestyle & Activity Level
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Determines your Total Daily Energy Expenditure (TDEE).
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-gray-300 font-semibold block mb-1">Physical Activity</label>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="SEDENTARY" className="bg-[#0c1116]">Sedentary (1.2x - Desk study, little exercise)</option>
                  <option value="LIGHTLY_ACTIVE" className="bg-[#0c1116]">Lightly Active (1.375x - Walks & light gym 1-3d)</option>
                  <option value="MODERATELY_ACTIVE" className="bg-[#0c1116]">Moderately Active (1.55x - Sports / Gym 3-5d)</option>
                  <option value="VERY_ACTIVE" className="bg-[#0c1116]">Very Active (1.725x - Intense training 6-7d)</option>
                  <option value="EXTREMELY_ACTIVE" className="bg-[#0c1116]">Extremely Active (1.9x - College athlete)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-gray-300 font-semibold block mb-1">Daily Water Target (ml)</label>
                  <input
                    type="number"
                    step="100"
                    value={waterIntakeTarget}
                    onChange={(e) => setWaterIntakeTarget(parseInt(e.target.value) || 3000)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-gray-300 font-semibold block mb-1">Sleep Duration (Hours)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={sleepDuration}
                    onChange={(e) => setSleepDuration(parseFloat(e.target.value) || 7.5)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 6: Goals & Final Calculation */}
        {step === 6 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-emerald-400" />
                Select Your Health Goal
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                The Health Engine sets your calorie deficit/surplus and macro split based on this.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { type: 'FAT_LOSS' as GoalType, label: 'Fat Loss', badge: 'High Protein' },
                { type: 'WEIGHT_LOSS' as GoalType, label: 'Weight Loss', badge: '-500 kcal' },
                { type: 'MUSCLE_GAIN' as GoalType, label: 'Muscle Gain', badge: '+350 kcal' },
                { type: 'WEIGHT_GAIN' as GoalType, label: 'Weight Gain', badge: '+450 kcal' },
                { type: 'MAINTENANCE' as GoalType, label: 'Maintenance', badge: 'TDEE Match' }
              ].map((g) => (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => setGoalType(g.type)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                    goalType === g.type
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/[0.02] border-white/5 text-gray-300'
                  }`}
                >
                  <span className="text-xs font-bold text-white">{g.label}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-emerald-400">
                    {g.badge}
                  </span>
                </button>
              ))}
            </div>

            {/* Calculated Target Snapshot */}
            <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs font-mono space-y-2">
              <span className="font-bold text-emerald-300 block">Health Engine Prescription:</span>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-black/40">
                  <span className="text-[10px] text-gray-400 block">Daily Target</span>
                  <span className="text-sm font-bold text-white">{calculatedMetrics.targetCalories} kcal</span>
                </div>
                <div className="p-2 rounded-lg bg-black/40">
                  <span className="text-[10px] text-gray-400 block">Protein Goal</span>
                  <span className="text-sm font-bold text-emerald-400">{calculatedMetrics.targetProtein}g</span>
                </div>
                <div className="p-2 rounded-lg bg-black/40">
                  <span className="text-[10px] text-gray-400 block">Hydration</span>
                  <span className="text-sm font-bold text-sky-400">3.2L</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          {step > 1 ? (
            <button
              onClick={() => setStep(s => s - 1)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < totalSteps ? (
            <button
              onClick={() => setStep(s => s + 1)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1 transition-all cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isSubmitting ? 'Initializing Health Engine...' : 'Launch HealthMate'}</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
