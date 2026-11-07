'use client';

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid
} from 'recharts';
import { Flame, TrendingUp, Calendar } from 'lucide-react';
import { DailyAnalytics } from '@/lib/types';

interface CalorieChartProps {
  data?: DailyAnalytics[];
}

export function CalorieChart({ data = [] }: CalorieChartProps) {
  const [timeframe, setTimeframe] = useState<'WEEKLY' | 'MONTHLY'>('WEEKLY');
  const [activeMetric, setActiveMetric] = useState<'calories' | 'protein'>('calories');

  const chartData = data.map((d) => ({
    name: d.date.split(',')[0],
    fullName: d.date,
    calories: d.calories,
    targetCalories: d.targetCalories,
    protein: d.protein,
    targetProtein: d.targetProtein,
    fiber: d.fiber,
    water: d.waterIntakeMl
  }));

  const targetLine = activeMetric === 'calories' ? chartData[0]?.targetCalories : chartData[0]?.targetProtein;
  const averageCalories = data.length
    ? Math.round(data.reduce((total, item) => total + item.calories, 0) / data.length)
    : null;
  const averageProtein = data.length
    ? Math.round(data.reduce((total, item) => total + item.protein, 0) / data.length)
    : null;
  const adherenceRate = data.length && data[0].targetCalories != null && data[0].targetCalories > 0
    ? Math.round((data.filter((item) => item.targetCalories != null && Math.abs(item.calories - item.targetCalories) <= 150).length / data.length) * 100)
    : null;

  // Custom Dark Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-card/95 border border-border rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs space-y-1.5 font-mono">
          <p className="font-bold text-foreground mb-1">{item.fullName}</p>
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Calories:</span>
            <span className="text-foreground font-bold">{item.calories} kcal</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-emerald-400">Protein:</span>
            <span className="text-emerald-300 font-bold">{item.protein}g</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-teal-400">Fiber:</span>
            <span className="text-teal-300 font-bold">{item.fiber}g</span>
          </div>
          <div className="pt-1 border-t border-border text-[10px] text-gray-500">
            Target: {item.targetCalories == null ? 'Not available' : `${item.targetCalories} kcal`}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-6 rounded-2xl bg-muted border border-border space-y-5">
      {/* Chart Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              {activeMetric === 'calories' ? 'Calorie Intake Trends' : 'Protein Adherence Trends'}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                {timeframe}
              </span>
            </h3>
            <span className="text-xs text-muted-foreground">
              Evaluated against personalized BMR/TDEE targets
            </span>
          </div>
        </div>

        {/* Metric and Timeframe Switcher */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex bg-muted border border-border rounded-lg p-0.5">
            <button
              onClick={() => setActiveMetric('calories')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeMetric === 'calories' ? 'bg-emerald-500 text-black font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Calories
            </button>
            <button
              onClick={() => setActiveMetric('protein')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeMetric === 'protein' ? 'bg-emerald-500 text-black font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Protein
            </button>
          </div>

          <button
            onClick={() => setTimeframe(t => t === 'WEEKLY' ? 'MONTHLY' : 'WEEKLY')}
            className="px-2.5 py-1 rounded-lg bg-muted hover:bg-muted border border-border text-theme-secondary transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{timeframe === 'WEEKLY' ? '7 Days' : '30 Days'}</span>
          </button>
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="calorieGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="proteinGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />

            <XAxis
              dataKey="name"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />

            <YAxis
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              domain={['auto', 'auto']}
            />

            <Tooltip content={<CustomTooltip />} />

            {targetLine != null && targetLine > 0 && (
              <ReferenceLine
                y={targetLine}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: `Target (${targetLine}${activeMetric === 'calories' ? ' kcal' : 'g'})`,
                  fill: '#f59e0b',
                  fontSize: 10,
                  position: 'top'
                }}
              />
            )}

            <Area
              type="monotone"
              dataKey={activeMetric}
              stroke={activeMetric === 'calories' ? '#10b981' : '#06b6d4'}
              strokeWidth={2.5}
              fillOpacity={1}
              fill={`url(#${activeMetric === 'calories' ? 'calorieGradient' : 'proteinGradient'})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Summary Footer */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border text-xs font-mono">
        <div>
          <span className="text-muted-foreground block text-[10px]">Weekly Average</span>
          <span className="text-sm font-bold text-foreground">{averageCalories == null ? 'Not available' : `${averageCalories} kcal`}</span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px]">Protein Average</span>
          <span className="text-sm font-bold text-emerald-400">{averageProtein == null ? 'Not available' : `${averageProtein}g / day`}</span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px]">Adherence Rate</span>
          <span className="text-sm font-bold text-sky-400">{adherenceRate == null ? 'Not available' : `${adherenceRate}%`}</span>
        </div>
        <div>
          <span className="text-muted-foreground block text-[10px]">Progress Status</span>
          <span className="text-sm font-bold text-amber-400">Based on logged meals</span>
        </div>
      </div>
    </div>
  );
}
