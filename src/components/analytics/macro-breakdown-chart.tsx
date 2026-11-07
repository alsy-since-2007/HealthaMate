'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PieChart } from 'lucide-react';
import { DailyAnalytics } from '@/lib/types';

interface MacroBreakdownProps {
  data?: DailyAnalytics[];
}

export function MacroBreakdownChart({ data = [] }: MacroBreakdownProps) {
  const chartData = data.map((record) => ({
    name: record.date,
    Protein: record.protein,
    Carbs: record.carbs,
    Fat: record.fat,
  }));

  return (
    <section className="rounded-2xl border border-border bg-muted p-6">
      <header className="mb-4 flex items-center gap-3 border-b border-border pb-3">
        <span className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-2 text-sky-400">
          <PieChart className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-foreground">Logged Macronutrients</h2>
          <p className="text-xs text-muted-foreground">Calculated from your saved meal history.</p>
        </div>
      </header>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0c1116',
                borderColor: 'rgba(255,255,255,0.1)',
                borderRadius: '12px',
                fontSize: '11px',
                fontFamily: 'monospace',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
            <Bar dataKey="Protein" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Carbs" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Fat" fill="#fbbf24" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
