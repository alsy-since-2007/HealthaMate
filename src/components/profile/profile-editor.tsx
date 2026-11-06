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
  const [age, setAge] = useState(profile?.age || 24);
  const [gender, setGender] = useState<Gender>(profile?.gender || 'MALE');
  const [height, setHeight] = useState(profile?.height || 178);
  const [weight, setWeight] = useState(profile?.weight || 74);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile?.activityLevel || 'MODERATELY_ACTIVE');
  const [goalType, setGoalType] = useState<GoalType>(profile?.goalType || 'FAT_LOSS');
  const [dietPreference, setDietPreference] = useState<DietPreference>(profile?.dietPreference || 'VEGETARIAN');
  const [religiousPreference, setReligiousPreference] = useState(profile?.religiousPreference || 'NONE');
  const [waterIntakeTarget, setWaterIntakeTarget] = useState(profile?.waterIntakeTarget || 3200);
  const [sleepDuration, setSleepDuration] = useState(profile?.sleepDuration || 7.5);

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
    ProfileService.getProfile()
      .then((data) => {
        if (isMounted && data.success && data.profile) {
          const p = data.profile;
          updateCurrentUserProfile(p);
          setAge(p.age || 24);
          setGender((p.gender as Gender) || 'MALE');
          setHeight(p.height || 178);
          setWeight(p.weight || 74);
          setActivityLevel((p.activityLevel as ActivityLevel) || 'MODERATELY_ACTIVE');
          setGoalType((p.goalType as GoalType) || 'FAT_LOSS');
          setDietPreference((p.dietPreference as DietPreference) || 'VEGETARIAN');
          setReligiousPreference((p.religiousPreference as string) || 'NONE');
          setWaterIntakeTarget(p.waterIntakeTarget || 3200);
          setSleepDuration(p.sleepDuration || 7.5);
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
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Instant Live Recalculation for interactive preview
  const liveMetrics = calculateHealthMetrics({
    age,
    gender,
    height,
    weight,
    activityLevel,
    goalType,
    sleepDuration,
    waterIntakeTarget
  });

  const isMinor = age < 18;
  const isUnderweight = liveMetrics.bmi < 18.5;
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
    if (isMinor) {
      setErrorMessage(
        'HealthMate is designed for adults aged 18 and older. As a minor, your nutritional requirements during growth phases require personalized medical supervision.'
      );
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    // Auto-adjust goal if underweight attempting deficit
    const effectiveGoal = isUnderweightAttemptingDeficit ? 'MAINTENANCE' : goalType;

    try {
      const payload = {
        age,
        gender,
        height,
        weight,
        activityLevel,
        goalType: effectiveGoal,
        dietPreference,
        religiousPreference,
        waterIntakeTarget,
        sleepDuration,
        conditions: selectedConditions.map(name => ({ id: `cond_${name}`, name })),
        allergies: selectedAllergies.map(name => ({ id: `all_${name}`, name })),
        favoriteFoods: favoriteFoods.map(name => ({ foodName: name })),
        dislikedFoods: dislikedFoods.map(name => ({ foodName: name })),
      };

      const data = await ProfileService.updateProfile(payload);
      if (data.success && data.profile) {
        updateCurrentUserProfile(data.profile);
        if (isUnderweightAttemptingDeficit) {
          setGoalType('MAINTENANCE');
        }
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
            <p className="text-gray-300 leading-relaxed">
              HealthMate is designed for adults aged 18 and older. As a minor, your nutritional requirements during growth phases require personalized medical supervision.
            </p>
          </div>
        </div>
      )}

      {isUnderweightAttemptingDeficit && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-amber-300 block mb-0.5">Safety Floor Notice (Underweight Protection)</span>
            <p className="text-gray-300 leading-relaxed">
              Your calculated BMI is below 18.5 ({liveMetrics.bmi}). Caloric deficit and weight loss goals are strictly disabled for your physiological safety. Goal will be automatically clamped to <strong>Maintenance</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-lg">
            {currentUser?.name?.substring(0, 2) || 'AL'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              {currentUser?.name || 'ALSY'}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                {currentUser?.role || 'STUDENT'}
              </span>
            </h2>
            <span className="text-xs text-gray-400 font-mono">
              {currentUser?.email || 'bsdsai25alsriy@iimsambalpur.ac.in'}
            </span>
          </div>
        </div>

        <button
          onClick={handleSaveProfile}
          disabled={isSaving || isMinor}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-lg ${
            isMinor
              ? 'bg-white/10 text-gray-500 cursor-not-allowed'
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
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Health Engine Dynamic Calculation (Mifflin-St Jeor)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-500/20">
            Realtime Reactive
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-black/40 border border-white/5">
            <span className="text-gray-400 text-[10px] block">BMI Index</span>
            <span className="text-lg font-bold text-white block mt-0.5">{liveMetrics.bmi}</span>
            <span className={`text-[10px] font-bold ${isUnderweight ? 'text-amber-400' : 'text-emerald-400'}`}>
              {liveMetrics.bmiCategory}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5">
            <span className="text-gray-400 text-[10px] block">Basal BMR</span>
            <span className="text-lg font-bold text-white block mt-0.5">{liveMetrics.bmr}</span>
            <span className="text-[10px] text-gray-500">kcal/day</span>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5">
            <span className="text-gray-400 text-[10px] block">Active TDEE</span>
            <span className="text-lg font-bold text-white block mt-0.5">{liveMetrics.tdee}</span>
            <span className="text-[10px] text-gray-500">kcal/day</span>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-emerald-500/30">
            <span className="text-emerald-400 text-[10px] block font-bold">Target Calories</span>
            <span className="text-lg font-bold text-emerald-300 block mt-0.5">{liveMetrics.targetCalories}</span>
            <span className="text-[10px] text-emerald-500/80">kcal goal</span>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5">
            <span className="text-gray-400 text-[10px] block">Protein Target</span>
            <span className="text-lg font-bold text-emerald-400 block mt-0.5">{liveMetrics.targetProtein}g</span>
            <span className="text-[10px] text-gray-500">2.0g/kg</span>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5">
            <span className="text-gray-400 text-[10px] block">Carbs & Fat</span>
            <span className="text-sm font-bold text-white block mt-1">{liveMetrics.targetCarbs}g C &bull; {liveMetrics.targetFat}g F</span>
            <span className="text-[10px] text-teal-400">{liveMetrics.targetFiber}g Fibre</span>
          </div>
        </div>
      </div>

      {/* Main Settings Form Grid */}
      <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-6 text-xs">
        {/* Section 1: Physical Metrics */}
        <div className="space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 pb-2 border-b border-white/5 flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-emerald-400" />
            1. Physical Attributes & Vitals
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-gray-300 font-semibold block mb-1">Age (Years)</label>
              <input
                type="number"
                min="14"
                max="80"
                value={age}
                onChange={(e) => setAge(parseInt(e.target.value) || 0)}
                className={`w-full bg-white/5 border rounded-xl px-3 py-2 text-white font-mono focus:outline-none ${
                  isMinor ? 'border-rose-500 focus:border-rose-400' : 'border-white/10 focus:border-emerald-500'
                }`}
              />
              {isMinor && (
                <span className="text-[10px] text-rose-400 mt-1 block">Must be 18+ to save profile</span>
              )}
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
              <label className="text-gray-300 font-semibold block mb-1">Height (cm)</label>
              <input
                type="number"
                min="120"
                max="230"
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
                min="35"
                max="200"
                value={weight}
                onChange={(e) => setWeight(parseFloat(e.target.value) || 70)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Goals, Activity & Lifestyle */}
        <div className="space-y-4 pt-4 border-t border-white/5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 pb-2 border-b border-white/5 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            2. Health Goals, Dietary & Religious Preferences
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-gray-300 font-semibold block mb-1">Primary Goal</label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalType)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="FAT_LOSS" className="bg-[#0c1116]">Fat Loss (High Protein)</option>
                <option value="WEIGHT_LOSS" className="bg-[#0c1116]">Weight Loss (-500 kcal)</option>
                <option value="MUSCLE_GAIN" className="bg-[#0c1116]">Muscle Hypertrophy (+350 kcal)</option>
                <option value="WEIGHT_GAIN" className="bg-[#0c1116]">Weight Gain (+450 kcal)</option>
                <option value="MAINTENANCE" className="bg-[#0c1116]">Maintenance (TDEE balance)</option>
              </select>
            </div>

            <div>
              <label className="text-gray-300 font-semibold block mb-1">Activity Multiplier</label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="SEDENTARY" className="bg-[#0c1116]">Sedentary (1.2x - Mostly study)</option>
                <option value="LIGHTLY_ACTIVE" className="bg-[#0c1116]">Lightly Active (1.375x - Walks)</option>
                <option value="MODERATELY_ACTIVE" className="bg-[#0c1116]">Moderately Active (1.55x - Gym/Sports 3-5d)</option>
                <option value="VERY_ACTIVE" className="bg-[#0c1116]">Very Active (1.725x - Daily sports)</option>
                <option value="EXTREMELY_ACTIVE" className="bg-[#0c1116]">Extremely Active (1.9x - Varsity Athlete)</option>
              </select>
            </div>

            <div>
              <label className="text-gray-300 font-semibold block mb-1">Dietary Preference</label>
              <select
                value={dietPreference}
                onChange={(e) => setDietPreference(e.target.value as DietPreference)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="VEGETARIAN" className="bg-[#0c1116]">Vegetarian</option>
                <option value="EGGETARIAN" className="bg-[#0c1116]">Eggetarian</option>
                <option value="NON_VEGETARIAN" className="bg-[#0c1116]">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label className="text-gray-300 font-semibold block mb-1 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>Religious Preference</span>
              </label>
              <select
                value={religiousPreference}
                onChange={(e) => setReligiousPreference(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              >
                {RELIGIOUS_PREFERENCES.map(r => (
                  <option key={r.value} value={r.value} className="bg-[#0c1116]">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Favorite Foods Management (Max 15) */}
        <div className="space-y-4 pt-4 border-t border-white/5">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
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
                  className="hover:text-white transition-colors"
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
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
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
            <span className="text-[10px] text-gray-400 block">Popular Mess Dishes:</span>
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
                        ? 'bg-white/5 text-gray-600 cursor-not-allowed'
                        : 'bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer'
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
        <div className="space-y-4 pt-4 border-t border-white/5">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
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
                  className="hover:text-white transition-colors"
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
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddDisliked(newDislikedInput)}
              disabled={!newDislikedInput.trim()}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1 transition-all disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Section 5: Medical Conditions Checklist */}
        <div className="space-y-3 pt-4 border-t border-white/5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            5. Medical & Clinical Conditions
          </h4>
          <p className="text-[11px] text-gray-400">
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
                      : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] text-gray-400'
                  }`}
                >
                  <span className="text-xs">{cond}</span>
                  <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                    isChecked ? 'bg-rose-500 border-rose-400 text-black' : 'border-white/20'
                  }`}>
                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 6: Allergens */}
        <div className="space-y-3 pt-4 border-t border-white/5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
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
                      : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] text-gray-400'
                  }`}
                >
                  <span className="text-xs">{allergy}</span>
                  <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                    isChecked ? 'bg-amber-500 border-amber-400 text-black' : 'border-white/20'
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
