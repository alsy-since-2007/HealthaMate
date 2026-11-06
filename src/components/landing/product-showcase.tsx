'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  LineChart,
  FileText,
  UserCircle,
  Smartphone,
  Check,
  Scale,
  Sparkles,
  Utensils,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function ProductShowcaseSection() {
  const { switchPersona } = useAppStore();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'menu' | 'analytics' | 'reports' | 'profile' | 'mobile'>('dashboard');

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu Management', icon: Calendar },
    { id: 'analytics', label: 'Analytics', icon: LineChart },
    { id: 'reports', label: 'Nutrition Reports', icon: FileText },
    { id: 'profile', label: 'Profile', icon: UserCircle },
    { id: 'mobile', label: 'Mobile Application', icon: Smartphone }
  ] as const;

  return (
    <section id="showcase" className="py-20 md:py-28 border-t border-white/[0.06] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-xs font-mono text-emerald-400">
            Interface Previews
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Realistic Product Experience
          </h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Engineered with a high-density, calm, institutional aesthetic inspired by Apple Health, Linear, and Stripe.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-xl bg-white/[0.03] border border-white/5 max-w-2xl mx-auto mb-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500 text-black font-semibold shadow-sm'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Preview Container */}
        <div className="rounded-2xl border border-white/10 bg-[#0c1015] p-4 sm:p-6 shadow-2xl max-w-5xl mx-auto">
          {/* Top Bar */}
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/5 text-xs text-gray-400">
            <div className="flex items-center gap-2">
              <span className="font-mono text-white text-xs font-semibold uppercase">
                {activeTab} Preview
              </span>
              <span className="text-gray-500">&bull;</span>
              <span className="text-emerald-400 font-mono text-[11px]">Production Build</span>
            </div>
            <button
              onClick={() => switchPersona('alsy')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>Launch Live Interactive System</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* TAB CONTENT: 1. DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 uppercase">Health Score</span>
                  <div className="text-2xl font-bold text-white">91 / 100</div>
                  <span className="text-[10px] text-emerald-400 font-mono">Top 12% in MBA Cohort</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 uppercase">Body Mass Index</span>
                  <div className="text-2xl font-bold text-white">24.8</div>
                  <span className="text-[10px] text-emerald-400 font-mono">Normal (Optimal Range)</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 uppercase">Daily Calorie Target</span>
                  <div className="text-2xl font-bold text-white">1,850 <span className="text-xs text-gray-400 font-normal">/ 2,600</span></div>
                  <span className="text-[10px] text-emerald-400 font-mono">750 kcal remaining for dinner</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 uppercase">Protein Deficit</span>
                  <div className="text-2xl font-bold text-amber-400">74g <span className="text-xs text-gray-400 font-normal">/ 120g</span></div>
                  <span className="text-[10px] text-amber-400 font-mono">Deficit: 46g</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="font-semibold text-emerald-400 flex items-center gap-1.5 text-xs">
                    <Sparkles className="w-3.5 h-3.5" />
                    Tomorrow&apos;s Menu Recommendation for Muscle Gain
                  </span>
                  <p className="text-gray-300 text-xs">
                    Tomorrow&apos;s dinner features Paneer Lababdar and lunch features Dal Makhani. Add +1 extra serving of Paneer and take 2 boiled eggs to hit your 120g target.
                  </p>
                </div>
                <span className="text-[10px] font-mono px-2 py-1 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 whitespace-nowrap ml-4">
                  High Priority
                </span>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 2. MENU MANAGEMENT */}
          {activeTab === 'menu' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-white">IIM Sambalpur 4-Week Cyclic Dining Roster</span>
                  <span className="text-gray-400 block text-[11px]">Cycle 3 &bull; Week 2 Active Roster</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/20">
                  Approved by Mess Committee
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 space-y-1.5">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold block">BREAKFAST (07:30 - 09:30)</span>
                  <div className="font-medium text-white">Indori Poha & Sprouts</div>
                  <div className="text-[11px] text-gray-400">Boiled Eggs, Milk, Tea, Papaya slices</div>
                  <div className="text-[10px] font-mono text-gray-400 pt-1 border-t border-white/5">330 kcal &bull; 12.6g Protein</div>
                </div>

                <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 space-y-1.5">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold block">LUNCH (12:30 - 14:30)</span>
                  <div className="font-medium text-white">Paneer Butter Masala & Dal Tadka</div>
                  <div className="text-[11px] text-gray-400">Jeera Rice, 3 Phulkas, Green Salad, Curd</div>
                  <div className="text-[10px] font-mono text-gray-400 pt-1 border-t border-white/5">745 kcal &bull; 27.5g Protein</div>
                </div>

                <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 space-y-1.5">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold block">SNACKS (17:00 - 18:30)</span>
                  <div className="font-medium text-white">Veg Sandwich & Masala Chai</div>
                  <div className="text-[11px] text-gray-400">Mint Chutney, Roasted Makhana</div>
                  <div className="text-[10px] font-mono text-gray-400 pt-1 border-t border-white/5">220 kcal &bull; 6.4g Protein</div>
                </div>

                <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 space-y-1.5">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold block">DINNER (20:00 - 22:00)</span>
                  <div className="font-medium text-white">Paneer Amritsari & Arhar Dal</div>
                  <div className="text-[11px] text-gray-400">Steamed Rice, Multigrain Roti, Kheer</div>
                  <div className="text-[10px] font-mono text-gray-400 pt-1 border-t border-white/5">680 kcal &bull; 24.8g Protein</div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 3. ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400">7-Day Calorie Adherence</span>
                  <div className="text-xl font-bold text-white">94.2%</div>
                  <span className="text-[10px] text-emerald-400 font-mono">Within ±5% of 2,600 kcal target</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400">Average Protein Ingestion</span>
                  <div className="text-xl font-bold text-white">114g / day</div>
                  <span className="text-[10px] text-emerald-400 font-mono">+18% increase from last cycle</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono text-gray-400">Weekly Nutrition Score</span>
                  <div className="text-xl font-bold text-white">86 / 100</div>
                  <span className="text-[10px] text-emerald-400 font-mono">+8 points clinical improvement</span>
                </div>
              </div>

              {/* Bar simulation */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2 text-xs">
                <div className="flex justify-between items-center text-gray-400 font-mono text-[11px]">
                  <span>Past 7 Days Caloric Tracking vs 2,600 kcal Target</span>
                  <span className="text-emerald-400">Target Line (2,600 kcal)</span>
                </div>
                <div className="grid grid-cols-7 gap-2 pt-2 items-end h-24">
                  {[2180, 2320, 2450, 2210, 2650, 2190, 1850].map((val, i) => {
                    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
                    const heightPct = Math.min(100, Math.round((val / 2800) * 100));
                    return (
                      <div key={days[i]} className="flex flex-col items-center gap-1 h-full justify-end">
                        <span className="text-[9px] font-mono text-gray-400">{val}</span>
                        <div
                          className="w-full bg-emerald-500/80 rounded-t hover:bg-emerald-400 transition-colors"
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[10px] font-mono text-gray-400">{days[i]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 4. NUTRITION REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <div>
                    <span className="font-bold text-white text-sm">HealthMate Clinical Nutrition Summary</span>
                    <span className="text-gray-400 block text-[11px]">Indian Institute of Management Sambalpur Dining Health Assessment</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-gray-300 border border-white/10">
                    PDF Export Ready
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-gray-400 block font-mono">Patient / Student</span>
                    <span className="font-bold text-white">ALSY (MBA Cohort 2025-27)</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block font-mono">Height / Weight</span>
                    <span className="font-bold text-white">178 cm / 78.5 kg</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block font-mono">BMI Status</span>
                    <span className="font-bold text-emerald-400">24.8 kg/m&sup2; (Normal)</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block font-mono">Daily Calorie Target</span>
                    <span className="font-bold text-white">2,600 kcal (Muscle Gain)</span>
                  </div>
                </div>

                <p className="text-xs text-gray-300 leading-relaxed pt-2 border-t border-white/5">
                  <strong>Clinical Assessment:</strong> Patient exhibits stable metabolic adherence. Protein ingestion is increasing toward the 1.5g/kg bodyweight standard (120g target). Recommended continuation of mess paneer and lentil pairings with supplemental hydration (3.0L).
                </p>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 5. PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-3 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-white/5">
                  <div className="font-bold text-white">Biometric Profile & Health Engine Configurations</div>
                  <span className="text-[10px] font-mono text-emerald-400">Mifflin-St Jeor Engine Active</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5">
                    <span className="text-[10px] text-gray-400 block font-mono">Age / Gender</span>
                    <span className="font-semibold text-white">24 Years &bull; Male</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5">
                    <span className="text-[10px] text-gray-400 block font-mono">Dietary Preference</span>
                    <span className="font-semibold text-white">Vegetarian</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5">
                    <span className="text-[10px] text-gray-400 block font-mono">Activity Level</span>
                    <span className="font-semibold text-white">Moderately Active</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5">
                    <span className="text-[10px] text-gray-400 block font-mono">Calculated BMR / TDEE</span>
                    <span className="font-semibold text-white">1,780 / 2,550 kcal</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 6. MOBILE APP */}
          {activeTab === 'mobile' && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-8 py-4">
              {/* Smartphone Chassis Mockup */}
              <div className="w-72 h-[420px] rounded-[36px] border-4 border-gray-700 bg-[#080c10] p-3 shadow-2xl relative flex flex-col justify-between">
                {/* Dynamic Island / Notch */}
                <div className="w-24 h-4 bg-gray-800 rounded-full mx-auto mb-2" />

                {/* Mobile Screen Mockup */}
                <div className="flex-1 space-y-2.5 overflow-hidden text-[10px]">
                  <div className="flex items-center justify-between pb-1 border-b border-white/5">
                    <span className="font-bold text-white">HealthMate Mobile</span>
                    <span className="text-emerald-400 font-mono">ALSY</span>
                  </div>

                  <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/20">
                    <div className="text-[9px] text-gray-400 font-mono">TODAY CONSUMED</div>
                    <div className="text-base font-bold text-white">1,850 kcal</div>
                    <div className="text-amber-400 font-mono">74g P (Deficit 46g)</div>
                  </div>

                  <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5 space-y-1">
                    <span className="font-semibold text-white text-[10px]">Today&apos;s Lunch Tray</span>
                    <div className="text-gray-400">Jeera Rice, Dal Tadka, Paneer Butter Masala, 3 Rotis</div>
                    <div className="text-emerald-400 font-mono text-[9px]">Verified AI 96% Match</div>
                  </div>
                </div>

                {/* Mobile Bottom Bar */}
                <div className="pt-2 border-t border-white/5 flex justify-around text-gray-400 text-[10px]">
                  <span className="text-emerald-400 font-bold">Home</span>
                  <span>Menu</span>
                  <span>Scan</span>
                  <span>Analytics</span>
                </div>
              </div>

              <div className="max-w-sm space-y-3 text-center sm:text-left">
                <span className="text-xs font-mono text-emerald-400 uppercase font-semibold">
                  Dual Ecosystem Experience
                </span>
                <h3 className="text-lg font-bold text-white">
                  Responsive Web & Mobile Shell
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Toggle seamlessly between desktop widescreen mode and native smartphone frame with full touch navigation, camera upload support, and push notifications.
                </p>
                <div className="pt-1">
                  <button
                    onClick={() => switchPersona('alsy')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 text-black cursor-pointer shadow-sm hover:bg-emerald-400"
                  >
                    Test Mobile Experience
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
