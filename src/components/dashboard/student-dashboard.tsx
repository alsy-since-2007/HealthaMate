'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Camera,
  Activity,
  Flame,
  Scale,
  Calendar,
  Clock,
  ChevronRight,
  TrendingUp,
  Beef,
  Droplets,
  Layers
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { HealthScoreRing } from '@/components/widgets/health-score-ring';
import { MacroCard } from '@/components/widgets/macro-card';
import { HydrationTracker } from '@/components/widgets/hydration-tracker';
import { TodaysMenuWidget } from '@/components/widgets/todays-menu-widget';
import { RecommendationCard } from '@/components/widgets/recommendation-card';
import { InsightsFeed } from '@/components/widgets/insights-feed';
import { HealthInsight, MealUploadRecord, Profile, RecommendationItem } from '@/lib/types';
import { ProfileService } from '@/services/profile.service';
import { HealthService, HealthScoreData } from '@/services/health.service';
import { RecommendationService } from '@/services/recommendation.service';
import { HistoryService } from '@/services/history.service';
import { PlanningService, PlanningEventType, DailyPlanResponse } from '@/services/planning.service';
import { ShieldCheck, Dumbbell, PartyPopper, UtensilsCrossed, Moon, BookOpen, RotateCcw } from 'lucide-react';

interface StudentDashboardProps {
  onScanClick: () => void;
  onNavigateTab: (tab: string) => void;
  mealHistory?: MealUploadRecord[];
}

export function StudentDashboard({
  onScanClick,
  onNavigateTab,
  mealHistory: propMealHistory
}: StudentDashboardProps) {
  const { currentUser, updateCurrentUserProfile } = useAppStore();

  const [liveProfile, setLiveProfile] = useState<Profile | null>(currentUser?.profile || null);
  const [healthScoreData, setHealthScoreData] = useState<HealthScoreData | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [todayConsumed, setTodayConsumed] = useState({
    calories: 1850,
    protein: 74,
    carbs: 232,
    fat: 58,
    fiber: 24,
    hydrationMl: 2300
  });
  const [recentMeals, setRecentMeals] = useState<MealUploadRecord[]>(propMealHistory || []);
  const [activePlan, setActivePlan] = useState<any | null>(null);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);

  // Fetch all Phase 1 live data on mount
  useEffect(() => {
    let isMounted = true;

    // 1. Fetch Profile
    ProfileService.getProfile()
      .then((data) => {
        if (isMounted && data.success && data.profile) {
          setLiveProfile(data.profile);
          updateCurrentUserProfile(data.profile);
        }
      })
      .catch((err) => console.warn('[StudentDashboard] Profile fetch error:', err));

    // 2. Fetch Health Score
    HealthService.getHealthScore()
      .then((data) => {
        if (isMounted && data.success && data.healthScore) {
          setHealthScoreData(data.healthScore);
        }
      })
      .catch((err) => console.warn('[StudentDashboard] HealthScore fetch error:', err));

    // 3. Fetch Recommendations
    RecommendationService.getRecommendations()
      .then((data) => {
        if (isMounted && data.success && data.recommendations) {
          setRecommendations(data.recommendations);
        }
      })
      .catch((err) => console.warn('[StudentDashboard] Recommendations fetch error:', err));

    // 4. Fetch Meal History & Today Totals
    HistoryService.getMealHistory(7)
      .then((data) => {
        if (isMounted && data.success && data.history) {
          if (data.history.todayTotals) {
            setTodayConsumed((prev) => ({
              ...prev,
              calories: Math.round(data.history.todayTotals.calories || 0),
              protein: Math.round(data.history.todayTotals.protein || 0),
              carbs: Math.round(data.history.todayTotals.carbs || 0),
              fat: Math.round(data.history.todayTotals.fat || 0),
              fiber: Math.round(data.history.todayTotals.fiber || 0)
            }));
          }
          if (!propMealHistory || propMealHistory.length === 0) {
            const allMeals: MealUploadRecord[] = [];
            data.history.dailyRecords?.forEach((dr) => {
              if (dr.meals) allMeals.push(...dr.meals);
            });
            if (allMeals.length > 0) {
              setRecentMeals(allMeals.slice(0, 4));
            }
          }
        }
      })
    // 5. Fetch Daily Life Events Plan
    PlanningService.getTodayPlan()
      .then((data) => {
        if (isMounted && data.success && data.plan) {
          setActivePlan(data.plan);
        }
      })
      .catch((err) => console.warn('[StudentDashboard] Planning fetch error:', err));

    return () => {
      isMounted = false;
    };
  }, [propMealHistory]);

  const handleSetPlanningEvent = async (eventType: PlanningEventType) => {
    setIsUpdatingPlan(true);
    try {
      const data = await PlanningService.setPlanningEvent(eventType);
      if (data.success && data.plan) {
        setActivePlan(data.plan);
      }
    } catch (err) {
      console.error('[StudentDashboard] Error activating planning event:', err);
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  const handleClearPlanningEvent = async () => {
    setIsUpdatingPlan(true);
    try {
      const data = await PlanningService.clearPlanningEvent();
      if (data.success && data.plan) {
        setActivePlan(data.plan);
      }
    } catch (err) {
      console.error('[StudentDashboard] Error clearing planning event:', err);
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  const profile = liveProfile || currentUser?.profile;
  const effectiveMeals = propMealHistory && propMealHistory.length > 0 ? propMealHistory : recentMeals;

  // Time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const studentFirstName = currentUser?.name?.split(' ')[0] || 'ALSY';

  // Dynamic Date string
  const todayFormattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const insights: HealthInsight[] = healthScoreData?.improvementSuggestions && healthScoreData.improvementSuggestions.length > 0
    ? healthScoreData.improvementSuggestions.map((sug, idx) => ({
        id: `ins_live_${idx}`,
        metric: 'SCORE' as const,
        trend: 'UP' as const,
        percentageChange: 8,
        title: 'Nutritional Directive',
        description: sug,
        impact: 'POSITIVE' as const
      }))
    : [
        {
          id: 'ins_live_def_1',
          metric: 'PROTEIN' as const,
          trend: 'UP' as const,
          percentageChange: 14,
          title: 'Protein Density Optimization',
          description: 'Your tray logs indicate consistent selection of protein-rich legumes and paneer.',
          impact: 'POSITIVE' as const
        },
        {
          id: 'ins_live_def_2',
          metric: 'CALORIES' as const,
          trend: 'STABLE' as const,
          percentageChange: 0,
          title: 'Caloric Equilibrium Maintained',
          description: 'Tracking within target energy expenditure for your current MBA cohort schedule.',
          impact: 'POSITIVE' as const
        }
      ];

  return (
    <div className="space-y-6">
      {/* Top Greeting & Campus Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-[#0c1015] border border-white/10 relative overflow-hidden">
        <div className="space-y-1.5 relative z-10">
          <div className="flex items-center gap-2">
            <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-white/[0.03] border border-white/10 text-emerald-400 font-mono font-medium">
              IIM Sambalpur Dining Portal
            </span>
            <span className="text-[11px] text-gray-500 font-mono">
              {todayFormattedDate} &bull; Cyclic Mess Telemetry
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            {getGreeting()}, {studentFirstName}
          </h1>

          <p className="text-xs text-gray-400 max-w-xl leading-relaxed">
            Your dining tray telemetry is synchronized with today&apos;s IIM Sambalpur mess schedule. You are tracking against your <strong>{profile?.goalType?.replace('_', ' ') || 'HEALTH'}</strong> targets.
          </p>
        </div>

        {/* Scan Button CTA */}
        <div className="relative z-10 flex-shrink-0 flex items-center gap-2.5">
          <button
            onClick={onScanClick}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Today&apos;s Tray</span>
          </button>
        </div>
      </div>

      {/* STEP 7: LIFE EVENTS PLANNING BAR */}
      <div className="p-4 rounded-2xl bg-[#0c1015] border border-white/10 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Life Events Planning Engine
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/20 text-emerald-300">
              {activePlan?.activeEvent?.eventType
                ? `Active: ${activePlan.activeEvent.eventType}`
                : 'Standard Mess Cyclic Plan'}
            </span>
          </div>

          {activePlan?.activeEvent && (
            <button
              onClick={handleClearPlanningEvent}
              disabled={isUpdatingPlan}
              className="text-[11px] font-mono text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3 text-emerald-400" />
              <span>Reset to Standard Daily Plan</span>
            </button>
          )}
        </div>

        {/* Life Event Trigger Chips */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { type: 'SKIP_BREAKFAST' as PlanningEventType, label: 'Skip Breakfast', icon: Clock },
            { type: 'GYM_DAY' as PlanningEventType, label: 'Gym Day (+250 kcal, +25g P)', icon: Dumbbell },
            { type: 'PARTY_DAY' as PlanningEventType, label: 'Party Tonight (Calorie Banking)', icon: PartyPopper },
            { type: 'FASTING_DAY' as PlanningEventType, label: 'Fasting Today (Sattvic)', icon: Moon },
            { type: 'OUTSIDE_FOOD' as PlanningEventType, label: 'Outside Meal', icon: UtensilsCrossed },
            { type: 'EXAM_DAY' as PlanningEventType, label: 'Exam Day (Sustained Energy)', icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = activePlan?.activeEvent?.eventType === item.type;

            return (
              <button
                key={item.type}
                onClick={() => handleSetPlanningEvent(item.type)}
                disabled={isUpdatingPlan}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow'
                    : 'bg-white/[0.02] border-white/5 hover:bg-white/5 text-gray-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Trade-Off Explanation & Safety Floor Banner */}
        {activePlan?.activeEvent && (
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/30 to-teal-950/20 border border-emerald-500/20 text-xs text-gray-300 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-white block">
                Planning Trade-Off Directive (Target: {activePlan.dailyCalorieTarget} kcal • Safety Floor: {activePlan.safetyFloorCalories} kcal)
              </span>
              <p className="text-[11px] text-gray-300 leading-relaxed">
                {activePlan.tradeOffExplanation}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 4 Primary KPI Widgets Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Health Score */}
        <HealthScoreRing
          score={healthScoreData?.overallScore || profile?.healthScore || 88}
          title="Health Score"
          subtitle={healthScoreData?.cohortComparison || "Top 12% in MBA Cohort"}
          colorScheme="emerald"
        />

        {/* Nutrition Score */}
        <HealthScoreRing
          score={healthScoreData?.subScores?.macroBalance || profile?.nutritionScore || 84}
          title="Nutrition Score"
          subtitle="+8 points this week"
          colorScheme="teal"
        />

        {/* BMI Widget */}
        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span className="font-medium tracking-wide uppercase flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-emerald-400" />
              Body Mass Index
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/30 text-emerald-300 font-bold">
              {profile?.bmiCategory || 'NORMAL'}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {profile?.bmi || 23.4}
            </span>
            <span className="text-xs text-gray-400 font-mono">kg/m&sup2;</span>
          </div>

          <div className="text-[11px] text-gray-400 flex items-center justify-between font-mono pt-1 border-t border-white/5">
            <span>Height: {profile?.height || 178} cm</span>
            <span>Weight: {profile?.weight || 74} kg</span>
          </div>
        </div>

        {/* BMR / TDEE Widget */}
        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span className="font-medium tracking-wide uppercase flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              Metabolic Output
            </span>
            <span className="text-[10px] font-mono text-gray-400">Mifflin-St Jeor</span>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-white tracking-tight">
                {profile?.tdee || 2680}
              </span>
              <span className="text-xs text-gray-400 font-mono">kcal TDEE</span>
            </div>
            <span className="text-xs text-emerald-400 font-mono block mt-0.5">
              Base BMR: {profile?.bmr || 1730} kcal
            </span>
          </div>

          <div className="text-[11px] text-gray-400 font-mono pt-1 border-t border-white/5 flex justify-between">
            <span>Goal: {profile?.goalType?.replace('_', ' ') || 'FAT LOSS'}</span>
            <span className="text-emerald-400 font-semibold">{profile?.targetCalories || 2280} kcal</span>
          </div>
        </div>
      </div>

      {/* Main Content Split: Left (Macros & Menu) / Right (Recommendations & Hydration) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personalized Clinical Directive Banner */}
          {recommendations.length > 0 && (
            <div className="p-4 rounded-xl bg-[#0c1015] border border-emerald-500/30 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">{recommendations[0].title}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/20 text-emerald-300">
                    {recommendations[0].priority} Priority
                  </span>
                </div>
                <p className="text-gray-300 text-xs leading-relaxed">
                  {recommendations[0].message}
                </p>
              </div>
            </div>
          )}

          {/* Macronutrient Tracking Card */}
          <MacroCard
            caloriesConsumed={todayConsumed.calories}
            caloriesTarget={profile?.targetCalories || 2600}
            proteinConsumed={todayConsumed.protein}
            proteinTarget={profile?.targetProtein || 120}
            carbsConsumed={todayConsumed.carbs}
            carbsTarget={profile?.targetCarbs || 310}
            fatConsumed={todayConsumed.fat}
            fatTarget={profile?.targetFat || 70}
            fiberConsumed={todayConsumed.fiber}
            fiberTarget={profile?.targetFiber || 32}
          />

          {/* Today's Live Mess Schedule Widget */}
          <TodaysMenuWidget onScanTrayClick={() => onScanClick()} />

          {/* Recent Meal History Carousel */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/5">
              <div>
                <h3 className="text-sm font-bold text-white">Recent Tray Logs</h3>
                <span className="text-xs text-gray-400">Verified AI detections from IIM Sambalpur Dining</span>
              </div>
              <button
                onClick={() => onNavigateTab('analytics')}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>View Full History</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {effectiveMeals.map((meal) => (
                <div
                  key={meal.id}
                  className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-emerald-500/30 transition-all flex gap-3 text-xs group"
                >
                  <img
                    src={meal.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80'}
                    alt={meal.mealType}
                    className="w-20 h-20 rounded-xl object-cover flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white uppercase text-[11px] tracking-wide">
                        {meal.mealType}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">
                        {Math.round((meal.aiConfidence || 0.95) * 100)}% Match
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-300 truncate">
                      {meal.foods.map(f => f.foodName).join(', ')}
                    </p>

                    <div className="text-[10px] text-gray-400 font-mono flex items-center gap-2 pt-1 border-t border-white/5">
                      <span className="font-bold text-white">{Math.round(meal.totalCalories)} kcal</span>
                      <span>&bull;</span>
                      <span className="text-emerald-400 font-semibold">{Math.round(meal.totalProtein)}g P</span>
                      <span>&bull;</span>
                      <span>{Math.round(meal.totalCarbs)}g C</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 1 Column */}
        <div className="space-y-6">
          {/* Hydration Tracker */}
          <HydrationTracker targetMl={profile?.waterIntakeTarget || 3000} />

          {/* Directives / Personalized Recommendations */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5">
            <RecommendationCard
              recommendations={recommendations}
              onActionClick={(rec) => {
                if (rec.category === 'PROTEIN_DEFICIT') onNavigateTab('menu');
                if (rec.category === 'CALORIE_ALERT') onScanClick();
              }}
            />
          </div>

          {/* AI Insights Module */}
          <InsightsFeed insights={insights} />
        </div>
      </div>
    </div>
  );
}
