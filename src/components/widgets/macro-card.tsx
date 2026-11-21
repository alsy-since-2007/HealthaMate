'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Beef, Wheat, Droplets, Leaf } from 'lucide-react';

interface MacroCardProps {
  caloriesConsumed: number;
  caloriesTarget: number | null;
  proteinConsumed: number;
  proteinTarget: number | null;
  carbsConsumed: number;
  carbsTarget: number | null;
  fatConsumed: number;
  fatTarget: number | null;
  fiberConsumed: number;
  fiberTarget: number | null;
}

export function MacroCard({
  caloriesConsumed,
  caloriesTarget,
  proteinConsumed,
  proteinTarget,
  carbsConsumed,
  carbsTarget,
  fatConsumed,
  fatTarget,
  fiberConsumed,
  fiberTarget
}: MacroCardProps) {
  const hasCalorieTarget = caloriesTarget != null && caloriesTarget > 0;
  const calPercent = hasCalorieTarget
    ? Math.min(100, Math.round((caloriesConsumed / caloriesTarget) * 100))
    : null;
  const remainingCals = hasCalorieTarget ? Math.max(0, caloriesTarget - caloriesConsumed) : null;

  const macros = [
    {
      name: 'Protein',
      consumed: proteinConsumed,
      target: proteinTarget,
      unit: 'g',
      icon: Beef,
      color: 'bg-emerald-500',
      textColor: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/20'
    },
    {
      name: 'Carbs',
      consumed: carbsConsumed,
      target: carbsTarget,
      unit: 'g',
      icon: Wheat,
      color: 'bg-sky-500',
      textColor: 'text-sky-400',
      bgColor: 'bg-sky-500/10',
      borderColor: 'border-sky-500/20'
    },
    {
      name: 'Fat',
      consumed: fatConsumed,
      target: fatTarget,
      unit: 'g',
      icon: Droplets,
      color: 'bg-amber-500',
      textColor: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/20'
    },
    {
      name: 'Fibre',
      consumed: fiberConsumed,
      target: fiberTarget,
      unit: 'g',
      icon: Leaf,
      color: 'bg-teal-400',
      textColor: 'text-teal-400',
      bgColor: 'bg-teal-500/10',
      borderColor: 'border-teal-500/20'
    }
  ];

  return (
    <div className="p-6 rounded-2xl bg-muted border border-border space-y-6">
      {/* Top Calorie Intake Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 text-emerald-400">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold block">
              Daily Calorie Target
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground tracking-tight">
                {Math.round(caloriesConsumed).toLocaleString()}
              </span>
              <span className="text-sm text-muted-foreground font-mono">
                    / {hasCalorieTarget ? `${Math.round(caloriesTarget).toLocaleString()} kcal` : 'Not Available'}
              </span>
            </div>
          </div>
        </div>

        <div className="sm:text-right">
          <span className="text-xs text-emerald-400 font-mono font-medium block">
            {remainingCals == null
              ? 'Target Not Available'
              : remainingCals > 0
                ? `${Math.round(remainingCals)} kcal remaining`
                : 'Target reached'}
          </span>
          <span className="text-xs text-muted-foreground block mt-0.5">
            {calPercent == null ? 'Not Available' : `${calPercent}% of daily budget`}
          </span>
        </div>
      </div>

      {/* Calorie Bar */}
      <div className="w-full bg-muted h-2.5 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${calPercent ?? 0}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 rounded-full"
        />
      </div>

      {/* 4 Macro Bars Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {macros.map((macro) => {
          const hasTarget = macro.target != null && macro.target > 0;
          const percent = hasTarget
            ? Math.min(100, Math.round((macro.consumed / (macro.target ?? 1)) * 100))
            : null;
          const Icon = macro.icon;

          return (
            <div
              key={macro.name}
              className={`p-3.5 rounded-xl bg-muted border ${macro.borderColor} space-y-2.5`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-theme-secondary flex items-center gap-1.5">
                  <Icon className={`w-3.5 h-3.5 ${macro.textColor}`} />
                  {macro.name}
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {percent == null ? 'Not Available' : `${percent}%`}
                </span>
              </div>

              <div>
                <span className="text-lg font-bold text-foreground tracking-tight">
                  {Math.round(macro.consumed)}
                </span>
                <span className="text-xs text-muted-foreground ml-1">
                  /{macro.target == null ? 'Not Available' : `${macro.target}${macro.unit}`}
                </span>
              </div>

              <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percent ?? 0}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={`h-full ${macro.color} rounded-full`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
