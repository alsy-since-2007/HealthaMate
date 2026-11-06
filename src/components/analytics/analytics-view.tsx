'use client';

import React from 'react';
import { CalorieChart } from './calorie-chart';
import { MacroBreakdownChart } from './macro-breakdown-chart';
import { LineChart, Sparkles, TrendingUp, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data';

interface AnalyticsViewProps {
  onGenerateReport?: () => void;
}

export function AnalyticsView({ onGenerateReport }: AnalyticsViewProps) {
  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            Nutritional Analytics & Long-Term Trends
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
              Biometric Telemetry
            </span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Historical macro adherence, caloric deficits, and micronutrient screening for IIM Sambalpur students.
          </p>
        </div>

        {onGenerateReport && (
          <button
            onClick={onGenerateReport}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/10"
          >
            <span>Export Official PDF Report</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Primary Calorie Chart */}
      <CalorieChart data={SEED_WEEKLY_ANALYTICS} />

      {/* Macro Breakdown & Micronutrient Radar */}
      <MacroBreakdownChart data={SEED_WEEKLY_ANALYTICS} />
    </div>
  );
}
