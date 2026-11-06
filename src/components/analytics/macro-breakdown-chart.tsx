'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from 'recharts';
import { PieChart, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { DailyAnalytics } from '@/lib/types';
import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data';

interface MacroBreakdownProps {
  data?: DailyAnalytics[];
}

export function MacroBreakdownChart({ data = SEED_WEEKLY_ANALYTICS }: MacroBreakdownProps) {
  const chartData = data.map((d) => ({
    name: d.date.split(',')[0],
    Protein: d.protein,
    Carbs: d.carbs,
    Fat: d.fat
  }));

  const micronutrients = [
    { name: 'Dietary Fiber', current: '28.5g', target: '32g', status: 'DEFICIT', pct: 89, note: 'Green salad & lentils recommended' },
    { name: 'Calcium', current: '780mg', target: '800mg', status: 'OPTIMAL', pct: 98, note: 'Curd & paneer intake sufficient' },
    { name: 'Iron', current: '17.2mg', target: '18mg', status: 'OPTIMAL', pct: 95, note: 'Good legume & spinach diversity' },
    { name: 'Potassium', current: '2,900mg', target: '3,500mg', status: 'ATTENTION', pct: 82, note: 'Add banana/coconut water' },
    { name: 'Sodium', current: '2,100mg', target: '<2,300mg', status: 'OPTIMAL', pct: 91, note: 'Within safe cardiovascular limits' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 2 Cols: Stacked / Grouped Macro Bar Chart */}
      <div className="lg:col-span-2 p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Daily Macronutrient Distribution (g)</h4>
              <span className="text-xs text-gray-400">Protein, Carbohydrates, and Fats intake per day</span>
            </div>
          </div>
          <span className="text-xs font-mono text-gray-400">Grams / Day</span>
        </div>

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
                  fontFamily: 'monospace'
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar dataKey="Protein" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Carbs" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Fat" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 1 Col: Micronutrient Adherence & Deficiency Alerts */}
      <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Micronutrient Radar</h4>
              <span className="text-xs text-gray-400">Deficiency Detection</span>
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
          {micronutrients.map((item) => (
            <div key={item.name} className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white">{item.name}</span>
                <span className="font-mono text-gray-400">
                  {item.current} / {item.target}
                </span>
              </div>

              <div className="w-full bg-white/[0.05] h-1.5 rounded-full overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, item.pct)}%` }}
                  className={`h-full rounded-full ${
                    item.status === 'DEFICIT'
                      ? 'bg-rose-500'
                      : item.status === 'ATTENTION'
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                />
              </div>

              <div className="flex justify-between text-[10px] text-gray-400">
                <span>{item.note}</span>
                <span className={`font-mono font-medium ${
                  item.status === 'DEFICIT' ? 'text-rose-400' : item.status === 'ATTENTION' ? 'text-amber-400' : 'text-emerald-400'
                }`}>
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
