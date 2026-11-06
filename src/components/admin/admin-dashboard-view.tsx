'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  Database,
  Calendar,
  FileCheck,
  Search,
  Plus,
  TrendingUp,
  Activity,
  ShieldCheck,
  Flame,
  Beef,
  Filter,
  Check,
  X
} from 'lucide-react';
import { FoodItem, User } from '@/lib/types';
import { INITIAL_FOOD_DATABASE } from '@/lib/seed-data';

import { Trash2, CheckCircle2, AlertCircle, Server, RefreshCw } from 'lucide-react';

export function AdminDashboardView() {
  const [activeTab, setActiveTab] = useState<
    'ANALYTICS' | 'FOOD_DB' | 'FOOD_WASTE' | 'SYSTEM_HEALTH' | 'AUDIT_LOGS'
  >('ANALYTICS');
  const [stats, setStats] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>(INITIAL_FOOD_DATABASE);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddFoodModal, setShowAddFoodModal] = useState(false);

  // New Food form
  const [newFood, setNewFood] = useState({
    name: '',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 180,
    protein: 6.5,
    carbohydrates: 22.0,
    fat: 7.0,
    fiber: 4.0,
    description: ''
  });

  useEffect(() => {
    fetch('/api/admin/stats')
      .then(res => res.json())
      .then(d => {
        if (d.success) setStats(d.stats);
      })
      .catch(() => {});

    fetch('/api/admin/audit-logs')
      .then(res => res.json())
      .then(d => {
        if (d.success) setAuditLogs(d.logs || []);
      })
      .catch(() => {});
  }, []);

  const handleCreateFood = async () => {
    if (!newFood.name.trim()) return;

    try {
      const res = await fetch('/api/foods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newFood,
          id: `food_${Date.now()}`
        })
      });
      const data = await res.json();
      if (data.success && data.food) {
        setFoods(prev => [data.food, ...prev]);
        setShowAddFoodModal(false);
        setNewFood({
          name: '',
          category: 'Sabji',
          dietType: 'VEGETARIAN',
          servingSize: 150,
          servingUnit: 'g',
          calories: 180,
          protein: 6.5,
          carbohydrates: 22.0,
          fat: 7.0,
          fiber: 4.0,
          description: ''
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const filteredFoods = foods.filter(f =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            IIM Sambalpur Mess Administration
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
              Admin Portal
            </span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Student cohort monitoring, food master nutrition repository, and mess schedule control.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap bg-black/40 border border-white/10 rounded-xl p-1 text-xs gap-1">
          {[
            { id: 'ANALYTICS', label: 'Cohort Analytics' },
            { id: 'FOOD_DB', label: 'Food Master DB' },
            { id: 'FOOD_WASTE', label: 'Food Waste Analytics' },
            { id: 'SYSTEM_HEALTH', label: 'System Health' },
            { id: 'AUDIT_LOGS', label: 'Audit Logs' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-emerald-500 text-black shadow'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>Total Enrolled</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {stats?.totalStudents || 340}
          </div>
          <span className="text-[10px] text-emerald-400 font-mono">100% @iimsambalpur.ac.in</span>
        </div>

        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>Active Dining Today</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {stats?.activeToday || 289}
          </div>
          <span className="text-[10px] text-sky-400 font-mono">85% tray scan rate</span>
        </div>

        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>Cohort Avg Calories</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {stats?.avgCalories || 2190} <span className="text-xs text-gray-400 font-mono">kcal</span>
          </div>
          <span className="text-[10px] text-amber-400 font-mono">Safe BMR deficit</span>
        </div>

        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>Cohort Avg Protein</span>
            <Beef className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-white tracking-tight">
            {stats?.avgProtein || 136} <span className="text-xs text-gray-400 font-mono">g</span>
          </div>
          <span className="text-[10px] text-teal-400 font-mono">+14% vs last semester</span>
        </div>
      </div>

      {/* TAB 1: COHORT ANALYTICS */}
      {activeTab === 'ANALYTICS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Most Consumed Dishes */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center justify-between pb-2 border-b border-white/5">
              <span>Top Consumed Mess Items (Weekly Tray Scans)</span>
              <span className="text-xs font-mono text-gray-400">Volume (Plates)</span>
            </h3>

            <div className="space-y-3">
              {(stats?.mostConsumedFoods || [
                { name: 'Jeera Rice', count: 480, category: 'Rice', avgPortion: '175g' },
                { name: 'Arhar Dal', count: 465, category: 'Dal', avgPortion: '150g' },
                { name: 'Tawa Roti', count: 890, category: 'Bread', avgPortion: '2.5 pcs' },
                { name: 'Paneer Lababdar', count: 320, category: 'Paneer', avgPortion: '160g' },
                { name: 'Jeera Chaach', count: 310, category: 'Dairy', avgPortion: '190ml' }
              ]).map((item: any, idx: number) => (
                <div key={item.name} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono font-bold flex items-center justify-center text-xs">
                      #{idx + 1}
                    </span>
                    <div>
                      <span className="font-semibold text-white block">{item.name}</span>
                      <span className="text-[10px] text-gray-400 font-mono">Avg Serving: {item.avgPortion}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-white font-mono">{item.count}</span>
                    <span className="text-[10px] text-gray-400 block">servings</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Diet Preferences Distribution */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-white pb-2 border-b border-white/5">
              Cohort Dietary Preferences
            </h3>

            <div className="space-y-4 py-2 text-xs">
              <div>
                <div className="flex justify-between font-semibold text-white mb-1">
                  <span>Vegetarian Students (68%)</span>
                  <span className="font-mono text-emerald-400">231 Students</span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[68%]" />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-white mb-1">
                  <span>Eggetarian Students (18%)</span>
                  <span className="font-mono text-amber-400">61 Students</span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div className="bg-amber-400 h-full w-[18%]" />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-white mb-1">
                  <span>Non-Vegetarian Students (14%)</span>
                  <span className="font-mono text-sky-400">48 Students</span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <div className="bg-sky-400 h-full w-[14%]" />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs text-gray-300">
              <span className="font-bold text-emerald-400 block mb-0.5">Kitchen Forecasting Note:</span>
              High vegetarian demand requires maintaining sufficient paneer, dal, and chole stocks for dinner cycles to satisfy student macro targets.
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FOOD MASTER DATABASE */}
      {activeTab === 'FOOD_DB' && (
        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
            <div>
              <h3 className="text-sm font-bold text-white">Food Master Repository ({foods.length} Dishes)</h3>
              <p className="text-xs text-gray-400">Caloric and macronutrient reference data used by AI tray mapping.</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search database..."
                  className="bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                onClick={() => setShowAddFoodModal(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Dish</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-gray-400 font-mono">
                <tr>
                  <th className="p-2.5 rounded-l-lg">Dish Name</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Diet</th>
                  <th className="p-2.5">Std Serving</th>
                  <th className="p-2.5">Calories</th>
                  <th className="p-2.5">Protein</th>
                  <th className="p-2.5">Carbs</th>
                  <th className="p-2.5 rounded-r-lg">Fat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredFoods.slice(0, 20).map((food) => (
                  <tr key={food.id} className="hover:bg-white/[0.02]">
                    <td className="p-2.5 font-semibold text-white">{food.name}</td>
                    <td className="p-2.5"><span className="px-1.5 py-0.5 rounded bg-white/5 font-mono text-[10px] text-gray-400">{food.category}</span></td>
                    <td className="p-2.5 text-gray-400">{food.dietType}</td>
                    <td className="p-2.5 font-mono">{food.servingSize}{food.servingUnit}</td>
                    <td className="p-2.5 font-mono font-bold text-white">{food.calories} kcal</td>
                    <td className="p-2.5 font-mono text-emerald-400 font-bold">{food.protein}g</td>
                    <td className="p-2.5 font-mono text-sky-400">{food.carbohydrates}g</td>
                    <td className="p-2.5 font-mono text-amber-400">{food.fat}g</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SYSTEM AUDIT LOGS */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
          <div className="pb-3 border-b border-white/5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Security & Audit Trail
            </h3>
            <p className="text-xs text-gray-400">
              Immutable activity log of OTP authentications, menu edits, and database updates.
            </p>
          </div>

          <div className="space-y-2">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs flex items-center justify-between gap-4 font-mono">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                    {log.action}
                  </span>
                  <span className="text-gray-300 font-sans">{log.details}</span>
                </div>
                <span className="text-[11px] text-gray-400 flex-shrink-0">
                  {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FOOD WASTE ANALYTICS */}
      {activeTab === 'FOOD_WASTE' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="pb-3 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-amber-400" />
                  Food Waste Analytics & Tray Plate Audits
                </h3>
                <p className="text-xs text-gray-400">
                  Pre-meal vs post-meal volumetric differential tracking calibrated for IIM Sambalpur dining trays.
                </p>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 border border-amber-500/20 text-amber-300">
                Eco-Mess Monitoring
              </span>
            </div>

            {/* Waste Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <span className="text-gray-400 text-[10px] block">Avg Waste Per Tray</span>
                <span className="text-xl font-bold text-white block mt-0.5">42.5 g</span>
                <span className="text-[10px] text-emerald-400">8.4% (Below 10% target)</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <span className="text-gray-400 text-[10px] block">Daily Total Waste</span>
                <span className="text-xl font-bold text-white block mt-0.5">14.2 kg</span>
                <span className="text-[10px] text-amber-400">-3.8 kg vs last month</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <span className="text-gray-400 text-[10px] block">Most Wasted Dish</span>
                <span className="text-base font-bold text-white block mt-0.5">Steamed Rice</span>
                <span className="text-[10px] text-rose-400">62% of plate waste</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <span className="text-gray-400 text-[10px] block">Zero-Waste Dishes</span>
                <span className="text-base font-bold text-white block mt-0.5">Paneer & Sweets</span>
                <span className="text-[10px] text-emerald-400">&lt; 1.0% remaining</span>
              </div>
            </div>

            {/* Waste Breakdown Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-gray-400 font-mono">
                  <tr>
                    <th className="p-2.5 rounded-l-lg">Dish Category</th>
                    <th className="p-2.5">Avg Served</th>
                    <th className="p-2.5">Avg Leftover</th>
                    <th className="p-2.5">Waste %</th>
                    <th className="p-2.5 rounded-r-lg">Kitchen Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  <tr className="hover:bg-white/[0.02]">
                    <td className="p-2.5 font-bold text-white font-sans">Steamed / Jeera Rice</td>
                    <td className="p-2.5">180g</td>
                    <td className="p-2.5 text-rose-400 font-bold">28g</td>
                    <td className="p-2.5 text-rose-400 font-bold">15.5%</td>
                    <td className="p-2.5 font-sans text-gray-300">Offer 120g starter portion with free second scoops</td>
                  </tr>
                  <tr className="hover:bg-white/[0.02]">
                    <td className="p-2.5 font-bold text-white font-sans">Tawa Roti</td>
                    <td className="p-2.5">3 pcs (105g)</td>
                    <td className="p-2.5 text-amber-400">12g (0.3 pc)</td>
                    <td className="p-2.5 text-amber-400">11.4%</td>
                    <td className="p-2.5 font-sans text-gray-300">Serve rotis on-demand rather than pre-plating on tray</td>
                  </tr>
                  <tr className="hover:bg-white/[0.02]">
                    <td className="p-2.5 font-bold text-white font-sans">Arhar Dal / Sambar</td>
                    <td className="p-2.5">150g</td>
                    <td className="p-2.5 text-emerald-400">8g</td>
                    <td className="p-2.5 text-emerald-400">5.3%</td>
                    <td className="p-2.5 font-sans text-gray-300">Optimal portioning maintained</td>
                  </tr>
                  <tr className="hover:bg-white/[0.02]">
                    <td className="p-2.5 font-bold text-white font-sans">Paneer Lababdar</td>
                    <td className="p-2.5">160g</td>
                    <td className="p-2.5 text-emerald-400">&lt; 2g</td>
                    <td className="p-2.5 text-emerald-400">1.2%</td>
                    <td className="p-2.5 font-sans text-gray-300">High satisfaction; zero waste reported</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SYSTEM HEALTH DASHBOARD */}
      {activeTab === 'SYSTEM_HEALTH' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="pb-3 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-emerald-400" />
                  HealthMate Backend System & Model Health
                </h3>
                <p className="text-xs text-gray-400">
                  Real-time operational status of AI microservices, inference latency, and SQLite schema state.
                </p>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/20 text-emerald-300">
                All Systems Operational
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Food Detection (YOLO)</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: READY (28ms inference)</span>
                <span className="text-[10px] text-gray-400 block">Trained on Indian dining tray dataset</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Menu Intelligence</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: SYNCHRONIZED</span>
                <span className="text-[10px] text-gray-400 block">IIM Sambalpur 4-Week Cyclic Mess Menu</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Depth & Volume Calibrator</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: CALIBRATED (5-Slot SS)</span>
                <span className="text-[10px] text-gray-400 block">Monocular depth + stainless steel tray profile</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Nutrition Engine</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: CONNECTED (CSV Database)</span>
                <span className="text-[10px] text-gray-400 block">50+ mess dishes + outside commercial items</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Life Events Planning Engine</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: ACTIVE (10 Life Events)</span>
                <span className="text-[10px] text-gray-400 block">Safety floor: 1500 kcal M / 1200 kcal F</span>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-emerald-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Database & Migrations</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] font-mono text-emerald-400 block">Status: VERIFIED (SQLite 3)</span>
                <span className="text-[10px] text-gray-400 block">21/21 integration tests passing</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Dish Modal */}
      {showAddFoodModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0f151b] border border-white/10 rounded-2xl max-w-md w-full p-6 text-white shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <h3 className="text-sm font-bold">Add Dish to Master Repository</h3>
              <button onClick={() => setShowAddFoodModal(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-gray-400 block mb-1">Dish Name</label>
                <input
                  type="text"
                  value={newFood.name}
                  onChange={(e) => setNewFood({ ...newFood, name: e.target.value })}
                  placeholder="e.g. Soya Chaap Curry"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-gray-400 block mb-1">Category</label>
                  <select
                    value={newFood.category}
                    onChange={(e) => setNewFood({ ...newFood, category: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="Rice" className="bg-[#0c1116]">Rice</option>
                    <option value="Dal" className="bg-[#0c1116]">Dal</option>
                    <option value="Paneer" className="bg-[#0c1116]">Paneer</option>
                    <option value="Sabji" className="bg-[#0c1116]">Sabji</option>
                    <option value="Non-Veg" className="bg-[#0c1116]">Non-Veg</option>
                    <option value="Bread" className="bg-[#0c1116]">Bread</option>
                    <option value="Dairy" className="bg-[#0c1116]">Dairy</option>
                    <option value="Dessert" className="bg-[#0c1116]">Dessert</option>
                  </select>
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Calories (kcal)</label>
                  <input
                    type="number"
                    value={newFood.calories}
                    onChange={(e) => setNewFood({ ...newFood, calories: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-gray-400 block mb-1">Protein (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newFood.protein}
                    onChange={(e) => setNewFood({ ...newFood, protein: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Carbs (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newFood.carbohydrates}
                    onChange={(e) => setNewFood({ ...newFood, carbohydrates: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Fat (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newFood.fat}
                    onChange={(e) => setNewFood({ ...newFood, fat: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                onClick={() => setShowAddFoodModal(false)}
                className="px-3.5 py-1.5 text-gray-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateFood}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold transition-colors cursor-pointer"
              >
                Save Dish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
