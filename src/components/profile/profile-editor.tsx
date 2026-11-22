'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User as UserIcon,
  Activity,
  Heart,
  Target,
  Check,
  AlertCircle,
  Save,
  Flame,
  Scale,
  Sparkles,
  ShieldAlert,
  Compass,
  Star,
  ThumbsDown,
  Plus,
  X
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ActivityLevel, DietPreference, Gender, GoalType, Profile } from '@/lib/types';
import { calculateHealthMetrics } from '@/lib/health-engine';
import { ProfileService } from '@/services/profile.service';

const AVAILABLE_CONDITIONS = [
  'Diabetes',
  'Hypertension',
  'Thyroid',
  'PCOS',
  'High Cholesterol',
  'Kidney Disease',
  'Heart Disease',
  'Digestive Disorders'
];

const AVAILABLE_ALLERGIES = [
  'Milk (Lactose)',
  'Gluten',
  'Soy',
  'Peanuts',
  'Egg',
  'Tree Nuts'
];

const RELIGIOUS_PREFERENCES = [
  { value: 'NONE', label: 'None / Standard Mess Menu' },
  { value: 'HINDU_FASTING_VRAT', label: 'Hindu Fasting / Vrat (Phalahari)' },
  { value: 'SATTVIC', label: 'Sattvic (No Onion, No Garlic)' },
  { value: 'JAIN_NO_ROOT', label: 'Jain (Strict: No Onion, Garlic, Potato, Root Veg)' },
  { value: 'HALAL', label: 'Halal Certified Preparation' },
];

const POPULAR_FAVORITE_SUGGESTIONS = [
  'Paneer Lababdar',
  'Dal Makhani',
  'Veg Biryani',
  'Chicken Curry',
  'Rajma Masala',
  'Indori Poha',
  'Aloo Paratha',
  'Gulab Jamun'
];

export function ProfileEditor() {
  const { currentUser, updateCurrentUserProfile } = useAppStore();
  const profile = currentUser?.profile;

  // Form State
  const [age, setAge] = useState(profile?.age ?? 0);
  const [gender, setGender] = useState<Gender | ''>(profile?.gender ?? '');
  const [height, setHeight] = useState(profile?.height ?? 0);
  const [weight, setWeight] = useState(profile?.weight ?? 0);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | ''>(profile?.activityLevel ?? '');
  const [goalType, setGoalType] = useState<GoalType | ''>(profile?.goalType ?? '');
  const [dietPreference, setDietPreference] = useState<DietPreference | ''>(profile?.dietPreference ?? '');
  const [religiousPreference, setReligiousPreference] = useState(profile?.religiousPreference ?? '');

  const [selectedConditions, setSelectedConditions] = useState<string[]>(
    profile?.conditions?.map((c: any) => c.name) || []
  );
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(
    profile?.allergies?.map((a: any) => a.name) || []
  );

  // Favorite & Disliked Foods
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>(
    (profile?.favoriteFoods || []).map((f: any) => (typeof f === 'string' ? f : f.foodName))
  );
  const [dislikedFoods, setDislikedFoods] = useState<string[]>(
    (profile?.dislikedFoods || []).map((f: any) => (typeof f === 'string' ? f : f.foodName))
  );
  const [newFavoriteInput, setNewFavoriteInput] = useState('');
  const [newDislikedInput, setNewDislikedInput] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Hydrate initial state from backend on mount
  useEffect(() => {
    let isMounted = true;
    setErrorMessage(null);
    ProfileService.getProfile()
      .then((data) => {
        if (isMounted && data.success && data.profile) {
          const p = data.profile;
          updateCurrentUserProfile(p);
          setAge(p.age ?? 0);
          if (p.gender) setGender(p.gender);
          setHeight(p.height ?? 0);
          setWeight(p.weight ?? 0);
          if (p.activityLevel) setActivityLevel(p.activityLevel);
          if (p.goalType) setGoalType(p.goalType);
          setDietPreference(p.dietPreference ?? '');
          setReligiousPreference(p.religiousPreference ?? '');
          if (p.conditions) {
            setSelectedConditions(p.conditions.map((c: any) => c.name));
          }
          if (p.allergies) {
            setSelectedAllergies(p.allergies.map((a: any) => a.name));
          }
          if (p.favoriteFoods) {
            setFavoriteFoods(p.favoriteFoods.map((f: any) => f.foodName || f));
          }
          if (p.dislikedFoods) {
            setDislikedFoods(p.dislikedFoods.map((f: any) => f.foodName || f));
          }
        }
      })
      .catch((err) => {
        console.warn('[ProfileEditor] Failed to fetch live profile from backend:', err);
        if (isMounted) {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to load your profile.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (!profile?.onboardingComplete) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center">
        {errorMessage && (
          <p role="alert" className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            {errorMessage}
          </p>
        )}
        <h2 className="text-xl font-semibold text-foreground">Profile Incomplete</h2>
        <p className="mt-2 text-sm text-muted-foreground">Complete onboarding before editing your profile.</p>
      </section>
    );
  }

  // Instant Live Recalculation for interactive preview
  const hasCompleteInputs =
    Number.isFinite(age) && age > 0 &&
    Number.isFinite(height) && height > 0 &&
    Number.isFinite(weight) && weight > 0 &&
    gender !== '' &&
    activityLevel !== '' &&
    goalType !== '';
  const liveMetrics = hasCompleteInputs
    ? calculateHealthMetrics({ age, gender, height, weight, activityLevel, goalType })
    : null;

  const isMinor = age > 0 && age < 18;
  const isUnderweight = liveMetrics != null && liveMetrics.bmi < 18.5;
  const isUnderweightAttemptingDeficit = isUnderweight && (goalType === 'FAT_LOSS' || goalType === 'WEIGHT_LOSS');

  const handleToggleCondition = (cond: string) => {
    setSelectedConditions(prev =>
      prev.includes(cond) ? prev.filter(c => c !== cond) : [...prev, cond]
    );
  };

  const handleToggleAllergy = (allergy: string) => {
    setSelectedAllergies(prev =>
      prev.includes(allergy) ? prev.filter(a => a !== allergy) : [...prev, allergy]
    );
  };

  const handleAddFavorite = (food: string) => {
    const trimmed = food.trim();
    if (!trimmed) return;
    if (favoriteFoods.length >= 15) {
      setErrorMessage('You can select a maximum of 15 favorite dishes.');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    if (!favoriteFoods.includes(trimmed)) {
      setFavoriteFoods(prev => [...prev, trimmed]);
      setDislikedFoods(prev => prev.filter(d => d !== trimmed));
    }
    setNewFavoriteInput('');
  };

  const handleRemoveFavorite = (food: string) => {
    setFavoriteFoods(prev => prev.filter(f => f !== food));
  };

  const handleAddDisliked = (food: string) => {
    const trimmed = food.trim();
    if (!trimmed) return;
    if (!dislikedFoods.includes(trimmed)) {
      setDislikedFoods(prev => [...prev, trimmed]);
      setFavoriteFoods(prev => prev.filter(f => f !== trimmed));
    }
    setNewDislikedInput('');
  };

  const handleRemoveDisliked = (food: string) => {
    setDislikedFoods(prev => prev.filter(d => d !== food));
  };

  const handleSaveProfile = async () => {
    if (!hasCompleteInputs || !liveMetrics) {
      setErrorMessage('Enter your age, gender, height, weight, activity level, and goal before saving your health profile.');
      return;
    }

    if (isMinor) {
      setErrorMessage(
        'HealthMate is designed for adults aged 18 and older. As a minor, your nutritional requirements during growth phases require personalized medical supervision.'
      );
      return;
    }

    if (isUnderweightAttemptingDeficit) {
      setErrorMessage('A weight-loss goal is not available while your BMI is below the healthy range.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const payload = {
        age,
        gender,
        height,
        weight,
        activityLevel,
        goalType,
        dietPreference: dietPreference || undefined,
        religiousPreference: religiousPreference || undefined,
        conditions: selectedConditions.map(name => ({ id: `cond_${name}`, name })),
        allergies: selectedAllergies.map(name => ({ id: `all_${name}`, name })),
        favoriteFoods: favoriteFoods.map(name => ({ foodName: name })),
        dislikedFoods: dislikedFoods.map(name => ({ foodName: name })),
      };

      const data = await ProfileService.updateProfile(payload);
      if (data.success && data.profile) {
        updateCurrentUserProfile(data.profile);
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 3500);
      }
    } catch (e: any) {
      console.error('[ProfileEditor] Save error:', e);
      setErrorMessage(e.response?.data?.message || e.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Toast Notifications */}
      <AnimatePresence>
        {savedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Health Engine successfully updated! BMI, BMR, TDEE, religious guidelines, and favorite food targets refreshed.</span>
          </motion.div>
        )}
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Safety Compliance Banners */}
      {isMinor && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-rose-300 block mb-0.5">Under-18 Safety Notice</span>
            <p className="text-theme-secondary leading-relaxed">
              HealthMate is designed for adults aged 18 and older. As a minor, your nutritional requirements during growth phases require personalized medical supervision.
            </p>
          </div>
        </div>
      )}

      {liveMetrics && isUnderweightAttemptingDeficit && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-amber-300 block mb-0.5">Safety Floor Notice (Underweight Protection)</span>
            <p className="text-theme-secondary leading-relaxed">
              Your calculated BMI is below 18.5 ({liveMetrics.bmi}). Caloric deficit and weight loss goals are disabled for your safety. Select a different goal to continue.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-muted border border-border">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-lg">
            {currentUser?.name?.substring(0, 2) || 'HM'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
              {currentUser?.name || 'Name not available'}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                {currentUser?.role || 'STUDENT'}
              </span>
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              {currentUser?.email || 'Email not available'}
            </span>
          </div>
        </div>

        <button
          onClick={handleSaveProfile}
          disabled={isSaving || isMinor}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-lg ${
            isMinor
              ? 'bg-muted text-gray-500 cursor-not-allowed'
              : 'bg-emerald-500 hover:bg-emerald-400 text-black cursor-pointer shadow-emerald-500/10'
          }`}
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Recalculating...' : 'Save & Update Targets'}</span>
        </button>
      </div>

      {/* Live Health Engine Recalculation Card */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-teal-950/30 to-sky-950/20 border border-emerald-500/30 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              Health Engine Dynamic Calculation (Mifflin-St Jeor)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-500/20">
            Realtime Reactive
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-muted border border-border">
            <span className="text-muted-foreground text-[10px] block">BMI Index</span>
            <span className="text-lg font-bold text-foreground block mt-0.5">{liveMetrics?.bmi ?? 'Not Available'}</span>
            <span className={`text-[10px] font-bold ${isUnderweight ? 'text-amber-400' : 'text-emerald-400'}`}>
              {liveMetrics?.bmiCategory ?? 'Not Available'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-muted border border-border">
            <span className="text-muted-foreground text-[10px] block">Basal BMR</span>
            <span className="text-lg font-bold text-foreground block mt-0.5">{liveMetrics?.bmr ?? 'Not Available'}</span>
            <span className="text-[10px] text-gray-500">kcal/day</span>
          </div>

          <div className="p-3 rounded-xl bg-muted border border-border">
            <span className="text-muted-foreground text-[10px] block">Active TDEE</span>
            <span className="text-lg font-bold text-foreground block mt-0.5">{liveMetrics?.tdee ?? 'Not Available'}</span>
            <span className="text-[10px] text-gray-500">kcal/day</span>
          </div>

          <div className="p-3 rounded-xl bg-muted border border-emerald-500/30">
            <span className="text-emerald-400 text-[10px] block font-bold">Target Calories</span>
            <span className="text-lg font-bold text-emerald-300 block mt-0.5">{liveMetrics?.targetCalories ?? 'Not Available'}</span>
            <span className="text-[10px] text-emerald-500/80">kcal goal</span>
          </div>

          <div className="p-3 rounded-xl bg-muted border border-border">
            <span className="text-muted-foreground text-[10px] block">Protein Target</span>
            <span className="text-lg font-bold text-emerald-400 block mt-0.5">
              {liveMetrics ? `${liveMetrics.targetProtein}g` : 'Not Available'}
            </span>
            <span className="text-[10px] text-gray-500">2.0g/kg</span>
          </div>

          <div className="p-3 rounded-xl bg-muted border border-border">
            <span className="text-muted-foreground text-[10px] block">Carbs & Fat</span>
            <span className="text-sm font-bold text-foreground block mt-1">
              {liveMetrics ? `${liveMetrics.targetCarbs}g C / ${liveMetrics.targetFat}g F` : 'Not Available'}
            </span>
            <span className="text-[10px] text-teal-400">
              {liveMetrics ? `${liveMetrics.targetFiber}g Fibre` : 'Not Available'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Settings Form Grid */}
      <div className="p-6 rounded-2xl bg-muted border border-border space-y-6 text-xs">
        {/* Section 1: Physical Metrics */}
        <div className="space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground pb-2 border-b border-border flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-emerald-400" />
            1. Physical Attributes & Vitals
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Age (Years)</label>
              <input
                type="number"
                min="14"
                max="80"
                value={age}
                onChange={(e) => setAge(parseInt(e.target.value) || 0)}
                className={`w-full bg-muted border rounded-xl px-3 py-2 text-foreground font-mono focus:outline-none ${
                  isMinor ? 'border-rose-500 focus:border-rose-400' : 'border-border focus:border-emerald-500'
                }`}
              />
              {isMinor && (
                <span className="text-[10px] text-rose-400 mt-1 block">Must be 18+ to save profile</span>
              )}
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender | '')}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
              >
                <option value="" className="bg-card">Select gender</option>
                <option value="MALE" className="bg-card">Male</option>
                <option value="FEMALE" className="bg-card">Female</option>
                <option value="OTHER" className="bg-card">Other</option>
              </select>
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Height (cm)</label>
              <input
                type="number"
                min="120"
                max="230"
                value={height}
                onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.5"
                min="35"
                max="200"
                value={weight}
                onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Goals, Activity & Lifestyle */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground pb-2 border-b border-border flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            2. Health Goals, Dietary & Religious Preferences
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Primary Goal</label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalType | '')}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
              >
                <option value="" className="bg-card">Select a goal</option>
                <option value="FAT_LOSS" className="bg-card">Fat Loss (High Protein)</option>
                <option value="WEIGHT_LOSS" className="bg-card">Weight Loss (-500 kcal)</option>
                <option value="MUSCLE_GAIN" className="bg-card">Muscle Hypertrophy (+350 kcal)</option>
                <option value="WEIGHT_GAIN" className="bg-card">Weight Gain (+450 kcal)</option>
              </select>
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Activity Multiplier</label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel | '')}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
              >
                <option value="" className="bg-card">Select activity level</option>
                <option value="SEDENTARY" className="bg-card">Sedentary (1.2x - Mostly study)</option>
                <option value="LIGHTLY_ACTIVE" className="bg-card">Lightly Active (1.375x - Walks)</option>
                <option value="MODERATELY_ACTIVE" className="bg-card">Moderately Active (1.55x - Gym/Sports 3-5d)</option>
                <option value="VERY_ACTIVE" className="bg-card">Very Active (1.725x - Daily sports)</option>
                <option value="EXTREMELY_ACTIVE" className="bg-card">Extremely Active (1.9x - Varsity Athlete)</option>
              </select>
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1">Dietary Preference</label>
              <select
                value={dietPreference}
                onChange={(e) => setDietPreference(e.target.value as DietPreference | '')}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
              >
                <option value="" className="bg-card">Not specified</option>
                <option value="VEGETARIAN" className="bg-card">Vegetarian</option>
                <option value="EGGETARIAN" className="bg-card">Eggetarian</option>
                <option value="NON_VEGETARIAN" className="bg-card">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label className="text-theme-secondary font-semibold block mb-1 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>Religious Preference</span>
              </label>
              <select
                value={religiousPreference}
                onChange={(e) => setReligiousPreference(e.target.value)}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
              >
                <option value="" className="bg-card">Not specified</option>
                {RELIGIOUS_PREFERENCES.map(r => (
                  <option key={r.value} value={r.value} className="bg-card">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Favorite Foods Management (Max 15) */}
        <div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-400" />
              3. Favorite Mess Dishes ({favoriteFoods.length}/15)
            </h4>
            <span className="text-[10px] text-gray-500 font-mono">Future Menu Priority Alerts</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {favoriteFoods.map((food) => (
              <span
                key={food}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium"
              >
                <span>{food}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveFavorite(food)}
                  className="hover:text-foreground transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          {/* Add input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newFavoriteInput}
              onChange={(e) => setNewFavoriteInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddFavorite(newFavoriteInput);
                }
              }}
              placeholder="Type dish name and press Enter..."
              disabled={favoriteFoods.length >= 15}
              className="flex-1 bg-muted border border-border rounded-xl px-3 py-2 text-foreground placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddFavorite(newFavoriteInput)}
              disabled={favoriteFoods.length >= 15 || !newFavoriteInput.trim()}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1 transition-all disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          {/* Quick Suggestions */}
          <div className="space-y-1">
            <span className="text-[10px] text-muted-foreground block">Popular Mess Dishes:</span>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_FAVORITE_SUGGESTIONS.map((sug) => {
                const isAdded = favoriteFoods.includes(sug);
                return (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => handleAddFavorite(sug)}
                    disabled={isAdded || favoriteFoods.length >= 15}
                    className={`px-2 py-0.5 rounded-lg text-[10px] transition-colors ${
                      isAdded
                        ? 'bg-muted text-gray-600 cursor-not-allowed'
                        : 'bg-muted hover:bg-muted text-theme-secondary cursor-pointer'
                    }`}
                  >
                    + {sug}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 4: Disliked Foods */}
        <div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ThumbsDown className="w-3.5 h-3.5 text-rose-400" />
              4. Disliked Foods (Excluded from Recommendations)
            </h4>
            <span className="text-[10px] text-gray-500 font-mono">Filtered out automatically</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {dislikedFoods.map((food) => (
              <span
                key={food}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium"
              >
                <span>{food}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveDisliked(food)}
                  className="hover:text-foreground transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newDislikedInput}
              onChange={(e) => setNewDislikedInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDisliked(newDislikedInput);
                }
              }}
              placeholder="e.g. Karela, Lauki, Baingan..."
              className="flex-1 bg-muted border border-border rounded-xl px-3 py-2 text-foreground placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddDisliked(newDislikedInput)}
              disabled={!newDislikedInput.trim()}
              className="px-4 py-2 rounded-xl bg-muted hover:bg-muted text-foreground font-bold text-xs flex items-center gap-1 transition-all disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Section 5: Medical Conditions Checklist */}
        <div className="space-y-3 pt-4 border-t border-border">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            5. Medical & Clinical Conditions
          </h4>
          <p className="text-[11px] text-muted-foreground">
            Enables the Personalization Engine to generate warnings for sodium, glycemic spikes, or digestive load.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {AVAILABLE_CONDITIONS.map((cond) => {
              const isChecked = selectedConditions.includes(cond);
              return (
                <button
                  key={cond}
                  type="button"
                  onClick={() => handleToggleCondition(cond)}
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    isChecked
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-semibold'
                      : 'bg-muted border-border hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <span className="text-xs">{cond}</span>
                  <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                    isChecked ? 'bg-rose-500 border-rose-400 text-black' : 'border-border'
                  }`}>
                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 6: Allergens */}
        <div className="space-y-3 pt-4 border-t border-border">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            6. Food Allergies & Intolerances
          </h4>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {AVAILABLE_ALLERGIES.map((allergy) => {
              const isChecked = selectedAllergies.includes(allergy);
              return (
                <button
                  key={allergy}
                  type="button"
                  onClick={() => handleToggleAllergy(allergy)}
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    isChecked
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-semibold'
                      : 'bg-muted border-border hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <span className="text-xs">{allergy}</span>
                  <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                    isChecked ? 'bg-amber-500 border-amber-400 text-black' : 'border-border'
                  }`}>
                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
