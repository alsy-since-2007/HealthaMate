'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  Plus,
  Edit2,
  Copy,
  Upload,
  Download,
  Utensils,
  Check,
  X,
  Search,
  Filter
} from 'lucide-react';
import { MonthlyMenu, DayOfWeek, MealType, FoodItem } from '@/lib/types';
import { useAppStore } from '@/lib/store';
import { INITIAL_MONTHLY_MENU, INITIAL_FOOD_DATABASE } from '@/lib/seed-data';

interface MonthlyMenuBoardProps {
  onScanTrayRequested?: (mealType: MealType) => void;
}

const DAYS_OF_WEEK: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY'
];

export function MonthlyMenuBoard({ onScanTrayRequested }: MonthlyMenuBoardProps) {
  const { currentUser } = useAppStore();
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'MESS_MANAGER';

  const [menu, setMenu] = useState<MonthlyMenu>(INITIAL_MONTHLY_MENU);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('MONDAY');
  const [editingMeal, setEditingMeal] = useState<{ day: DayOfWeek; mealType: MealType } | null>(null);
  const [searchFoodQuery, setSearchFoodQuery] = useState('');
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);
  const [isSavingMeal, setIsSavingMeal] = useState(false);
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [cloneToMonth, setCloneToMonth] = useState('11');
  const [cloneToYear, setCloneToYear] = useState('2026');
  const [csvInput, setCsvInput] = useState('');
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Fetch current menu from API
  useEffect(() => {
    fetch('/api/menu?month=10&year=2026')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.menu) {
          setMenu(data.menu);
        }
      })
      .catch(() => {});
  }, []);

  const currentDayData = menu.days.find(d => d.dayOfWeek === selectedDay) || menu.days[0];

  const handleOpenEditMeal = (mealType: MealType) => {
    const meal = currentDayData.meals.find(m => m.mealType === mealType);
    setSelectedFoodIds(meal ? meal.items.map(it => it.foodItemId) : []);
    setEditingMeal({ day: selectedDay, mealType });
  };

  const handleToggleFoodSelection = (foodId: string) => {
    setSelectedFoodIds(prev =>
      prev.includes(foodId) ? prev.filter(id => id !== foodId) : [...prev, foodId]
    );
  };

  const handleSaveMealEdit = async () => {
    if (!editingMeal) return;
    setIsSavingMeal(true);

    try {
      const res = await fetch('/api/menu', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month: menu.month,
          year: menu.year,
          dayOfWeek: editingMeal.day,
          mealType: editingMeal.mealType,
          foodItemIds: selectedFoodIds
        })
      });
      const data = await res.json();
      if (data.success && data.menu) {
        setMenu(data.menu);
        setEditingMeal(null);
        setBannerMessage(`Updated ${editingMeal.day} ${editingMeal.mealType} menu.`);
        setTimeout(() => setBannerMessage(null), 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingMeal(false);
    }
  };

  const handleCloneMonth = async () => {
    try {
      const res = await fetch('/api/menu/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromMonth: menu.month,
          fromYear: menu.year,
          toMonth: parseInt(cloneToMonth),
          toYear: parseInt(cloneToYear)
        })
      });
      const data = await res.json();
      if (data.success) {
        setShowCloneModal(false);
        setBannerMessage(`Cloned schedule to ${cloneToMonth}/${cloneToYear}!`);
        setTimeout(() => setBannerMessage(null), 3500);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleBulkCsvUpload = async () => {
    if (!csvInput.trim()) return;
    try {
      const res = await fetch('/api/menu/bulk-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: csvInput,
          month: menu.month,
          year: menu.year
        })
      });
      const data = await res.json();
      if (data.success && data.menu) {
        setMenu(data.menu);
        setShowBulkUploadModal(false);
        setBannerMessage('Bulk menu CSV uploaded and updated successfully.');
        setTimeout(() => setBannerMessage(null), 3500);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleExportCsv = () => {
    let csv = 'Day,MealType,FoodName,Category,Calories,Protein,Carbs,Fat\n';
    menu.days.forEach(d => {
      d.meals.forEach(m => {
        m.items.forEach(it => {
          csv += `${d.dayOfWeek},${m.mealType},"${it.foodItem.name}",${it.foodItem.category},${it.foodItem.calories},${it.foodItem.protein},${it.foodItem.carbohydrates},${it.foodItem.fat}\n`;
        });
      });
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `IIM_Sambalpur_Mess_Menu_${menu.year}_${menu.month}.csv`;
    a.click();
  };

  const filteredFoodsForSelector = INITIAL_FOOD_DATABASE.filter(f =>
    f.name.toLowerCase().includes(searchFoodQuery.toLowerCase()) ||
    f.category.toLowerCase().includes(searchFoodQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      <AnimatePresence>
        {bannerMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{bannerMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header & Admin Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              Monthly Mess Schedule
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                Recurring Cycle
              </span>
            </h2>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Official 7-day recurring menu for IIM Sambalpur Dining Hall (October 2026).
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {isAdmin && (
            <>
              <button
                onClick={() => setShowCloneModal(true)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Clone Month</span>
              </button>

              <button
                onClick={() => setShowBulkUploadModal(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Bulk CSV / Excel</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Day of Week Navigation Ribbon */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        {DAYS_OF_WEEK.map((day) => {
          const isActive = selectedDay === day;
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                isActive
                  ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 scale-102'
                  : 'bg-white/[0.03] hover:bg-white/[0.08] text-gray-400 border border-white/5'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      {/* 4 Meal Slots for the Selected Day */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {currentDayData.meals.map((meal) => {
          const slotCalories = meal.items.reduce((acc, it) => acc + it.foodItem.calories, 0);
          const slotProtein = meal.items.reduce((acc, it) => acc + it.foodItem.protein, 0);

          return (
            <div
              key={meal.id}
              className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-emerald-500/30 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div>
                {/* Meal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <div>
                    <h3 className="text-sm font-bold text-white capitalize">
                      {meal.mealType.toLowerCase()}
                    </h3>
                    <span className="text-[11px] text-gray-400 font-mono flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-emerald-400" />
                      {meal.startTime} - {meal.endTime}
                    </span>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => handleOpenEditMeal(meal.mealType)}
                      title="Edit this meal's items"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-gray-400 hover:text-emerald-300 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Items in Meal */}
                <div className="mt-4 space-y-2">
                  {meal.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-white block truncate">
                          {item.foodItem.name}
                        </span>
                        <span className="text-[10px] text-gray-400 font-mono">
                          {item.foodItem.calories} kcal &bull; {item.foodItem.protein}g protein
                        </span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-gray-400 flex-shrink-0">
                        {item.foodItem.category}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Slot Nutrition Stats & Scan Shortcut */}
              <div className="pt-3 border-t border-white/5 space-y-2.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-gray-400">
                  <span>Slot Total</span>
                  <span className="text-white font-bold">{Math.round(slotCalories)} kcal &bull; {Math.round(slotProtein)}g P</span>
                </div>

                <button
                  onClick={() => onScanTrayRequested && onScanTrayRequested(meal.mealType)}
                  className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 hover:text-emerald-300 text-gray-400 text-xs font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Utensils className="w-3 h-3" />
                  <span>Scan {meal.mealType.toLowerCase()} Tray</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Meal Modal for Admins */}
      <AnimatePresence>
        {editingMeal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f151b] border border-white/10 rounded-2xl max-w-lg w-full p-6 text-white shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-base font-bold">
                    Edit {editingMeal.day} {editingMeal.mealType}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Select dishes from the Food Master Database to serve in this slot.
                  </p>
                </div>
                <button
                  onClick={() => setEditingMeal(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search Food Database */}
              <div className="py-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchFoodQuery}
                    onChange={(e) => setSearchFoodQuery(e.target.value)}
                    placeholder="Search dishes (e.g. Jeera Rice, Paneer, Dal)..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Dishes Selection Checklist */}
              <div className="flex-1 overflow-y-auto space-y-2 py-2 pr-1">
                {filteredFoodsForSelector.map((food) => {
                  const isSelected = selectedFoodIds.includes(food.id);
                  return (
                    <div
                      key={food.id}
                      onClick={() => handleToggleFoodSelection(food.id)}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] text-gray-300'
                      }`}
                    >
                      <div>
                        <span className="font-semibold block text-white">{food.name}</span>
                        <span className="text-[10px] text-gray-400 font-mono">
                          {food.category} &bull; {food.calories} kcal &bull; {food.protein}g protein
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          isSelected ? 'bg-emerald-500 border-emerald-400 text-black' : 'border-white/20'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-white/10">
                <span className="text-xs font-mono text-gray-400">
                  {selectedFoodIds.length} dishes selected
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingMeal(null)}
                    className="px-3.5 py-1.5 text-xs text-gray-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveMealEdit}
                    disabled={isSavingMeal}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors cursor-pointer"
                  >
                    {isSavingMeal ? 'Saving...' : 'Save Meal Schedule'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clone Month Modal */}
      <AnimatePresence>
        {showCloneModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f151b] border border-white/10 rounded-2xl max-w-md w-full p-6 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Copy className="w-4 h-4 text-emerald-400" />
                  Clone Monthly Schedule
                </h3>
                <button onClick={() => setShowCloneModal(false)} className="text-gray-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-gray-300">
                Duplicate the full 7-day recurring cycle from {menu.month}/{menu.year} to a new calendar month.
              </p>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-gray-400 block mb-1">Target Month</label>
                  <select
                    value={cloneToMonth}
                    onChange={(e) => setCloneToMonth(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m.toString()} className="bg-[#0c1116]">
                        Month {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Target Year</label>
                  <input
                    type="number"
                    value={cloneToYear}
                    onChange={(e) => setCloneToYear(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  onClick={() => setShowCloneModal(false)}
                  className="px-3.5 py-1.5 text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCloneMonth}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors cursor-pointer"
                >
                  Clone Schedule
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk CSV Upload Modal */}
      <AnimatePresence>
        {showBulkUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f151b] border border-white/10 rounded-2xl max-w-lg w-full p-6 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  Bulk CSV / Excel Menu Upload
                </h3>
                <button onClick={() => setShowBulkUploadModal(false)} className="text-gray-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="text-xs text-gray-300 space-y-2">
                <p>
                  Paste CSV lines with format: <code className="text-emerald-400">Day,MealType,FoodName</code>
                </p>
                <div className="p-2.5 rounded-lg bg-white/5 font-mono text-[11px] text-gray-400 space-y-0.5">
                  <div>Day,MealType,FoodName</div>
                  <div>MONDAY,LUNCH,Jeera Rice</div>
                  <div>MONDAY,LUNCH,Arhar Dal</div>
                  <div>MONDAY,DINNER,Paneer Amritsari</div>
                </div>
              </div>

              <textarea
                rows={6}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                placeholder="Day,MealType,FoodName&#10;MONDAY,LUNCH,Jeera Rice&#10;MONDAY,LUNCH,Arhar Dal..."
                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 font-mono text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
              />

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => setShowBulkUploadModal(false)}
                  className="px-3.5 py-1.5 text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkCsvUpload}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors cursor-pointer"
                >
                  Import CSV Schedule
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
