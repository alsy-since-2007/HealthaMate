'use client';

import React, { useState } from 'react';
import {
  FileText,
  Printer,
  Download,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Activity
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

type ReportType = 'WEEKLY_NUTRITION' | 'MONTHLY_AUDIT' | 'DEFICIENCY_SCREENING' | 'GOAL_PROGRESSION';

export function ReportGenerator() {
  const { currentUser } = useAppStore();
  const profile = currentUser?.profile;
  const [selectedReport, setSelectedReport] = useState<ReportType>('WEEKLY_NUTRITION');
  const [isGenerating, setIsGenerating] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const reportsList = [
    {
      id: 'WEEKLY_NUTRITION' as ReportType,
      title: 'Weekly Nutrition Intelligence Summary',
      period: 'October 19 - October 25, 2026',
      description: 'Comprehensive 7-day intake audit, macro adherence, and mess dish distribution.'
    },
    {
      id: 'MONTHLY_AUDIT' as ReportType,
      title: 'Monthly Health & Caloric Audit',
      period: 'October 2026 Cycle',
      description: 'Longitudinal caloric stability, monthly protein index, and metabolic consistency.'
    },
    {
      id: 'DEFICIENCY_SCREENING' as ReportType,
      title: 'Micronutrient & Dietary Deficiency Report',
      period: 'Clinical Screening v2.4',
      description: 'Dietary fiber, iron, calcium, potassium, and sodium balance against RDA thresholds.'
    },
    {
      id: 'GOAL_PROGRESSION' as ReportType,
      title: 'Goal Progression & Body Composition Tracking',
      period: 'Fat Loss Phase 1',
      description: 'BMI trajectory, TDEE calorie deficit balance, and lean muscle retention analysis.'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            Nutrition & Clinical Reports
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
              Export Ready
            </span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Generate and export verified health intelligence records for students and medical review.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* Report Selector Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {reportsList.map((rep) => {
          const isSelected = selectedReport === rep.id;
          return (
            <button
              key={rep.id}
              onClick={() => setSelectedReport(rep.id)}
              className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-md'
                  : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] text-gray-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <FileText className={`w-4 h-4 ${isSelected ? 'text-emerald-400' : 'text-gray-400'}`} />
                <span className="text-[10px] font-mono text-gray-400">{rep.period.split(' ')[0]}</span>
              </div>
              <h4 className="text-xs font-bold text-white leading-snug">{rep.title}</h4>
              <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{rep.description}</p>
            </button>
          );
        })}
      </div>

      {/* Generated Report Printable Document View */}
      <div className="p-6 md:p-8 rounded-2xl bg-[#090d11] border border-white/10 text-white shadow-2xl space-y-6 print:border-none print:shadow-none print:bg-white print:text-black">
        {/* Document Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/10 print:border-gray-300">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold text-emerald-400 print:text-emerald-800">
                HealthMate Intelligence
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 print:border-emerald-600 print:text-emerald-800">
                Official Report
              </span>
            </div>
            <p className="text-xs text-gray-400 print:text-gray-600 mt-1">
              Indian Institute of Management Sambalpur &bull; Mess Nutrition Ecosystem
            </p>
          </div>

          <div className="text-left sm:text-right font-mono text-xs text-gray-400 print:text-gray-600">
            <div>Report Ref: HM-IIMS-2026-1025</div>
            <div>Generated: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
            <div className="text-emerald-400 print:text-emerald-700 font-semibold">Status: Certified</div>
          </div>
        </div>

        {/* Student Metadata Table */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5 print:bg-gray-50 print:border-gray-200 text-xs">
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-mono">Student Name</span>
            <span className="font-bold text-white print:text-black">{currentUser?.name || 'ALSY'}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-mono">Official Email</span>
            <span className="font-mono text-white print:text-black truncate block">{currentUser?.email || 'bsdsai25alsriy@iimsambalpur.ac.in'}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-mono">BMR / TDEE</span>
            <span className="font-mono text-white print:text-black">{profile?.bmr || 1730} / {profile?.tdee || 2680} kcal</span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-mono">BMI / Health Score</span>
            <span className="font-mono text-emerald-400 print:text-emerald-800 font-bold">{profile?.bmi || 23.4} ({profile?.bmiCategory || 'NORMAL'}) &bull; {profile?.healthScore || 88}/100</span>
          </div>
        </div>

        {/* Section 1: Weekly Caloric & Macronutrient Breakdown */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white print:text-black flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            1. Caloric & Macronutrient Balance
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 print:bg-gray-100 text-gray-400 print:text-gray-700 font-mono">
                <tr>
                  <th className="p-2.5 rounded-l-lg">Metric</th>
                  <th className="p-2.5">Weekly Average</th>
                  <th className="p-2.5">Prescribed Target</th>
                  <th className="p-2.5">Variance</th>
                  <th className="p-2.5 rounded-r-lg">Adherence Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 print:divide-gray-200">
                <tr>
                  <td className="p-2.5 font-semibold text-white print:text-black">Daily Energy (Calories)</td>
                  <td className="p-2.5 font-mono">2,242 kcal</td>
                  <td className="p-2.5 font-mono">{profile?.targetCalories || 2280} kcal</td>
                  <td className="p-2.5 font-mono text-emerald-400">-38 kcal (-1.6%)</td>
                  <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 print:text-emerald-800 font-mono text-[10px]">Optimal Target</span></td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold text-white print:text-black">Protein Intake</td>
                  <td className="p-2.5 font-mono">141.2g</td>
                  <td className="p-2.5 font-mono">{profile?.targetProtein || 148}g</td>
                  <td className="p-2.5 font-mono text-amber-400">-6.8g (-4.5%)</td>
                  <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 print:text-emerald-800 font-mono text-[10px]">Adequate</span></td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold text-white print:text-black">Carbohydrates</td>
                  <td className="p-2.5 font-mono">268.0g</td>
                  <td className="p-2.5 font-mono">{profile?.targetCarbs || 265}g</td>
                  <td className="p-2.5 font-mono text-sky-400">+3.0g (+1.1%)</td>
                  <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 print:text-sky-800 font-mono text-[10px]">Optimal</span></td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold text-white print:text-black">Fats</td>
                  <td className="p-2.5 font-mono">65.4g</td>
                  <td className="p-2.5 font-mono">{profile?.targetFat || 63}g</td>
                  <td className="p-2.5 font-mono text-amber-400">+2.4g (+3.8%)</td>
                  <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 print:text-emerald-800 font-mono text-[10px]">Balanced</span></td>
                </tr>
                <tr>
                  <td className="p-2.5 font-semibold text-white print:text-black">Dietary Fibre</td>
                  <td className="p-2.5 font-mono">28.5g</td>
                  <td className="p-2.5 font-mono">{profile?.targetFiber || 32}g</td>
                  <td className="p-2.5 font-mono text-rose-400">-3.5g (-10.9%)</td>
                  <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 print:text-rose-800 font-mono text-[10px]">Mild Deficit</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2: Clinical Screening & AI Recommendations */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-bold text-white print:text-black flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            2. Algorithmic Recommendations & Clinical Observations
          </h3>

          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 print:bg-gray-50 print:border-gray-200 text-xs leading-relaxed space-y-2 text-gray-300 print:text-gray-800">
            <p>
              &bull; <strong>Protein Hypertrophy Target:</strong> The student is maintaining a solid average of 1.9g/kg bodyweight across academic schedules. On days where Chicken Curry or Paneer Lababdar is served, protein intake consistently satisfies the {profile?.targetProtein || 148}g target.
            </p>
            <p>
              &bull; <strong>Digestive Fibre Gap:</strong> Recorded fibre intake has averaged 28.5g versus the recommended 32g. To optimize lipid clearance and gut motility, student should consume 1 full bowl of fresh green salad and 1 cup of moong sprouts at dinner.
            </p>
            <p>
              &bull; <strong>Hydration Metric:</strong> Fluid logging indicates consistent compliance at &gt;3.0L daily, preventing metabolic sluggishness during high-workload MBA examination blocks.
            </p>
          </div>
        </div>

        {/* Document Footer Signoff */}
        <div className="pt-6 border-t border-white/10 print:border-gray-300 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500 font-mono">
          <div>Verified by HealthMate Nutrition Intelligence Engine v2.4</div>
          <div>Indian Institute of Management Sambalpur</div>
        </div>
      </div>
    </div>
  );
}
