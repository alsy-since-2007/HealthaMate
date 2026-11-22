'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Camera,
  Activity,
  Scale,
  ChevronRight,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { HealthScoreRing } from '@/components/widgets/health-score-ring';
import { MacroCard } from '@/components/widgets/macro-card';
import { HydrationTracker } from '@/components/widgets/hydration-tracker';
import { TodaysMenuWidget } from '@/components/widgets/todays-menu-widget';
import { RecommendationCard } from '@/components/widgets/recommendation-card';
import { InsightsFeed } from '@/components/widgets/insights-feed';
import { ActivityLevel, Gender, GoalType, MealUploadRecord, Profile, RecommendationItem } from '@/lib/types';
import { calculateHealthMetrics } from '@/lib/health-engine';
import { ProfileService } from '@/services/profile.service';
import { HealthService, HealthScoreData } from '@/services/health.service';
import { RecommendationService } from '@/services/recommendation.service';
import { HistoryService } from '@/services/history.service';

interface StudentDashboardProps {
  onScanClick: () => void;
  onNavigateTab: (tab: string) => void;
  mealHistory?: MealUploadRecord[];
}

function hasRequiredHealthData(
  profile: Profile | null | undefined
): profile is Profile & {
  age: number;
  gender: Gender;
  height: number;
  weight: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
} {
  return Boolean(
    profile &&
    profile.age != null && Number.isFinite(profile.age) && profile.age > 0 &&
    profile.gender &&
    profile.height != null && Number.isFinite(profile.height) && profile.height > 0 &&
    profile.weight != null && Number.isFinite(profile.weight) && profile.weight > 0 &&
    profile.activityLevel &&
    profile.goalType
  );
}

export function StudentDashboard({
  onScanClick,
  onNavigateTab,
  mealHistory: propMealHistory
}: StudentDashboardProps) {
  const { currentUser, updateCurrentUserProfile, setViewStage } = useAppStore();

  const [liveProfile, setLiveProfile] = useState<Profile | null>(currentUser?.profile || null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [healthScoreData, setHealthScoreData] = useState<HealthScoreData | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [todayConsumed, setTodayConsumed] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0
  });
  const [recentMeals, setRecentMeals] = useState<MealUploadRecord[]>(propMealHistory || []);

  useEffect(() => {
    let isMounted = true;

    const loadProfileAndDashboard = async () => {
      try {
        const profileResponse = await ProfileService.getProfile();
        if (!isMounted || !profileResponse.success || !profileResponse.profile) return;

        setProfileError(null);
        const fetchedProfile = profileResponse.profile;
        setLiveProfile(fetchedProfile);
        updateCurrentUserProfile(fetchedProfile);
        if (!fetchedProfile.onboardingComplete) return;

        const [scoreResult, recommendationResult, historyResult] = await Promise.allSettled([
          HealthService.getHealthScore(),
          RecommendationService.getRecommendations(),
          HistoryService.getMealHistory(7),
        ]);
        if (!isMounted) return;

        if (scoreResult.status === 'fulfilled' && scoreResult.value.success && scoreResult.value.healthScore) {
          setHealthScoreData(scoreResult.value.healthScore);
        }
        if (recommendationResult.status === 'fulfilled' && recommendationResult.value.success) {
          setRecommendations(recommendationResult.value.recommendations || []);
        }
        if (historyResult.status === 'fulfilled' && historyResult.value.success && historyResult.value.history) {
          const history = historyResult.value.history;
          if (history.todayTotals) {
            setTodayConsumed({
              calories: Math.round(history.todayTotals.calories || 0),
              protein: Math.round(history.todayTotals.protein || 0),
              carbs: Math.round(history.todayTotals.carbs || 0),
              fat: Math.round(history.todayTotals.fat || 0),
              fiber: Math.round(history.todayTotals.fiber || 0),
            });
          }
          if (!propMealHistory?.length) {
            const allMeals: MealUploadRecord[] = [];
            history.dailyRecords?.forEach((record) => {
              if (record.meals) allMeals.push(...record.meals);
            });
            setRecentMeals(allMeals.slice(0, 4));
          }
        }
      } catch (error) {
        console.error('[StudentDashboard] Profile fetch error:', error);
        if (isMounted) {
          setProfileError(error instanceof Error ? error.message : 'Unable to load your profile.');
        }
      } finally {
        if (isMounted) setIsLoadingProfile(false);
      }
    };

    void loadProfileAndDashboard();

    return () => {
      isMounted = false;
    };
  }, [propMealHistory, updateCurrentUserProfile]);

  const profile = liveProfile || currentUser?.profile;
  const effectiveMeals = propMealHistory && propMealHistory.length > 0 ? propMealHistory : recentMeals;
  const calculatedMetrics = hasRequiredHealthData(profile)
    ? calculateHealthMetrics(profile)
    : null;

  // Time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const studentFirstName = currentUser?.name?.split(' ')[0] || 'there';

  // Dynamic Date string
  const todayFormattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  if (isLoadingProfile) {
    return <div className="rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">Loading your profile...</div>;
  }

  if (!profile?.onboardingComplete) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center">
        {profileError && (
          <p role="alert" className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            {profileError}
          </p>
        )}
        <h1 className="text-xl font-semibold text-foreground">Profile Incomplete</h1>
        <p className="mt-2 text-sm text-muted-foreground">Complete onboarding to calculate and view your health metrics.</p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
          {[
            { label: 'BMI', value: 'Not Available' },
            { label: 'Nutrition Score', value: 'Not Available' },
            { label: 'Health Score', value: 'Not Available' },
            { label: 'TDEE', value: 'Not Available' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-border bg-muted p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
              <p className="mt-2 text-sm font-semibold text-foreground">{item.value}</p>
            </div>
          ))}
        </div>
        <button
          onClick={() => setViewStage('onboarding')}
          className="mt-5 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-black hover:bg-emerald-300"
        >
          Complete onboarding
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {profileError && (
        <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          Could not refresh your profile. Showing saved profile data. {profileError}
        </p>
      )}
      {/* Top Greeting & Campus Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-card border border-border relative overflow-hidden">
        <div className="space-y-1.5 relative z-10">
          <div className="flex items-center gap-2">
            <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-muted border border-border text-emerald-400 font-mono font-medium">
              IIM Sambalpur Dining Portal
            </span>
            <span className="text-[11px] text-gray-500 font-mono">
              {todayFormattedDate} &bull; Cyclic Mess Telemetry
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            {getGreeting()}, {studentFirstName}
          </h1>

          <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
            Complete your profile to view health metrics and personalized targets.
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

      {/* 4 Primary KPI Widgets Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Health Score */}
        {calculatedMetrics ? (
          <HealthScoreRing
            score={healthScoreData?.overallScore ?? calculatedMetrics.healthScore}
            title="Health Score"
            subtitle="Calculated from your profile"
            colorScheme="emerald"
          />
        ) : (
          <div className="rounded-2xl border border-border bg-muted p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Health Score</p>
            <p className="mt-4 text-lg font-semibold text-foreground">Not Available</p>
          </div>
        )}

        {/* Nutrition Score */}
        {calculatedMetrics && (healthScoreData?.subScores?.macroBalance != null || profile.nutritionScore != null) ? (
          <HealthScoreRing
            score={healthScoreData?.subScores?.macroBalance ?? profile.nutritionScore!}
            title="Nutrition Score"
            subtitle="Calculated from recorded meals"
            colorScheme="teal"
          />
        ) : (
          <div className="rounded-2xl border border-border bg-muted p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nutrition Score</p>
            <p className="mt-4 text-lg font-semibold text-foreground">Not Available</p>
          </div>
        )}

        {/* BMI Widget */}
        <div className="p-5 rounded-2xl bg-muted border border-border hover:border-border transition-all flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium tracking-wide uppercase flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-emerald-400" />
              Body Mass Index
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/30 text-emerald-300 font-bold">
              {calculatedMetrics?.bmiCategory ?? 'Not Available'}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-foreground tracking-tight">
              {calculatedMetrics?.bmi ?? 'Not Available'}
            </span>
            <span className="text-xs text-muted-foreground font-mono">kg/m&sup2;</span>
          </div>

          <div className="text-[11px] text-muted-foreground flex items-center justify-between font-mono pt-1 border-t border-border">
            <span>Height: {profile.height != null && profile.height > 0 ? profile.height : 'Not Available'} cm</span>
            <span>Weight: {profile.weight != null && profile.weight > 0 ? profile.weight : 'Not Available'} kg</span>
          </div>
        </div>

        {/* BMR / TDEE Widget */}
        <div className="p-5 rounded-2xl bg-muted border border-border hover:border-border transition-all flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium tracking-wide uppercase flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              Metabolic Output
            </span>
            <span className="text-[10px] font-mono text-muted-foreground">Mifflin-St Jeor</span>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-foreground tracking-tight">
                {calculatedMetrics?.tdee ?? 'Not Available'}
              </span>
              <span className="text-xs text-muted-foreground font-mono">kcal TDEE</span>
            </div>
            <span className="text-xs text-emerald-400 font-mono block mt-0.5">
              Base BMR: {calculatedMetrics?.bmr ?? 'Not Available'} kcal
            </span>
          </div>

          <div className="text-[11px] text-muted-foreground font-mono pt-1 border-t border-border flex justify-between">
            <span>Goal: {profile.goalType?.replace('_', ' ') || 'Not set'}</span>
            <span className="text-emerald-400 font-semibold">{calculatedMetrics?.targetCalories ?? 'Not Available'} kcal</span>
          </div>
        </div>
      </div>

      {/* Main Content Split: Left (Macros & Menu) / Right (Recommendations & Hydration) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personalized Clinical Directive Banner */}
          {recommendations.length > 0 && (
            <div className="p-4 rounded-xl bg-card border border-emerald-500/30 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-xs">{recommendations[0].title}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/20 text-emerald-300">
                    {recommendations[0].priority} Priority
                  </span>
                </div>
                <p className="text-theme-secondary text-xs leading-relaxed">
                  {recommendations[0].message}
                </p>
              </div>
            </div>
          )}

          {/* Macronutrient Tracking Card */}
          <MacroCard
            caloriesConsumed={todayConsumed.calories}
            caloriesTarget={calculatedMetrics?.targetCalories ?? null}
            proteinConsumed={todayConsumed.protein}
            proteinTarget={calculatedMetrics?.targetProtein ?? null}
            carbsConsumed={todayConsumed.carbs}
            carbsTarget={calculatedMetrics?.targetCarbs ?? null}
            fatConsumed={todayConsumed.fat}
            fatTarget={calculatedMetrics?.targetFat ?? null}
            fiberConsumed={todayConsumed.fiber}
            fiberTarget={calculatedMetrics?.targetFiber ?? null}
          />

          {/* Today's Live Mess Schedule Widget */}
          <TodaysMenuWidget onScanTrayClick={() => onScanClick()} />

          {/* Recent Meal History Carousel */}
          <div className="p-6 rounded-2xl bg-muted border border-border space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div>
                <h3 className="text-sm font-bold text-foreground">Recent Tray Logs</h3>
                <span className="text-xs text-muted-foreground">Verified AI detections from IIM Sambalpur Dining</span>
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
                  className="p-3.5 rounded-xl bg-muted border border-border hover:border-emerald-500/30 transition-all flex gap-3 text-xs group"
                >
                  {meal.imageUrl ? (
                    <img
                      src={meal.imageUrl}
                      alt={meal.mealType}
                      className="w-20 h-20 rounded-xl object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-muted flex-shrink-0" aria-label="Meal image unavailable" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground uppercase text-[11px] tracking-wide">
                        {meal.mealType}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">
                        {meal.aiConfidence != null && `${Math.round(meal.aiConfidence * 100)}% Match`}
                      </span>
                    </div>

                    <p className="text-[11px] text-theme-secondary truncate">
                      {meal.foods.map(f => f.foodName).join(', ')}
                    </p>

                    <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-2 pt-1 border-t border-border">
                      <span className="font-bold text-foreground">{Math.round(meal.totalCalories)} kcal</span>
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
          <HydrationTracker targetMl={profile.waterIntakeTarget ?? undefined} />

          {/* Directives / Personalized Recommendations */}
          <div className="p-6 rounded-2xl bg-muted border border-border">
            <RecommendationCard
              recommendations={recommendations}
              onActionClick={(rec) => {
                if (rec.category === 'PROTEIN_DEFICIT') onNavigateTab('menu');
                if (rec.category === 'CALORIE_ALERT') onScanClick();
              }}
            />
          </div>

          {/* AI Insights Module */}
          <InsightsFeed insights={[]} />
        </div>
      </div>
    </div>
  );
}
