'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, LineChart } from 'lucide-react';
import { CalorieChart } from './calorie-chart';
import { MacroBreakdownChart } from './macro-breakdown-chart';
import { DailyAnalytics } from '@/lib/types';
import { HistoryService } from '@/services/history.service';
import { useAppStore } from '@/lib/store';

interface AnalyticsViewProps {
  onGenerateReport?: () => void;
}

export function AnalyticsView({ onGenerateReport }: AnalyticsViewProps) {
  const { currentUser } = useAppStore();
  const [data, setData] = useState<DailyAnalytics[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    HistoryService.getMealHistory(30)
      .then((response) => {
        if (!active) return;
        if (!response.success) {
          setError('Unable to load meal history.');
          return;
        }

        const profile = currentUser?.profile;
        setData(response.history.dailyRecords.map((record) => ({
          date: record.date,
          calories: record.totalCalories,
          targetCalories: profile?.targetCalories ?? null,
          protein: record.totalProtein,
          targetProtein: profile?.targetProtein ?? null,
          carbs: record.totalCarbs,
          targetCarbs: profile?.targetCarbs ?? null,
          fat: record.totalFat,
          targetFat: profile?.targetFat ?? null,
          fiber: record.totalFiber,
          targetFiber: profile?.targetFiber ?? null,
          waterIntakeMl: null,
          targetWaterMl: profile?.waterIntakeTarget ?? null,
          nutritionScore: null,
        })));
      })
      .catch((loadError: unknown) => {
        console.error('[AnalyticsView] Meal history fetch failed:', loadError);
        if (active) setError('Unable to load meal history. Please try again.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.profile]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-muted p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <LineChart className="h-5 w-5 text-emerald-400" />
            Nutrition Analytics
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">Charts are populated from your saved meal history.</p>
        </div>
        {onGenerateReport && (
          <button
            onClick={onGenerateReport}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
          >
            <span>Generate report</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </header>

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{error}</p>
      ) : isLoading ? (
        <p className="rounded-xl border border-border bg-muted p-6 text-sm text-muted-foreground">Loading meal history...</p>
      ) : data.length === 0 ? (
        <p className="rounded-xl border border-border bg-muted p-6 text-sm text-muted-foreground">No meal history has been recorded yet.</p>
      ) : (
        <div className="space-y-6">
          <CalorieChart data={data} />
          <MacroBreakdownChart data={data} />
        </div>
      )}
    </div>
  );
}
