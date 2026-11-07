'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Upload,
  Download,
  Utensils,
  Check,
  X
} from 'lucide-react';
import { MonthlyMenu, DayOfWeek, MealType } from '@/lib/types';
import { useAppStore } from '@/lib/store';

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

function createEmptyMenu(): MonthlyMenu {
  const now = new Date();
  return {
    id: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    title: '',
    isActive: false,
    days: DAYS_OF_WEEK.map((day) => ({ id: day, dayOfWeek: day, meals: [] })),
  };
}

export function MonthlyMenuBoard({ onScanTrayRequested }: MonthlyMenuBoardProps) {
  const { currentUser } = useAppStore();
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'MESS_MANAGER';

  const [menu, setMenu] = useState<MonthlyMenu>(createEmptyMenu);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('MONDAY');
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [csvInput, setCsvInput] = useState('');
  const [selectedMenuFile, setSelectedMenuFile] = useState<File | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/menu', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.menu) {
          setMenu(data.menu);
          setBannerMessage(null);
          return;
        }
        throw new Error(data.error || 'Unable to load the published menu.');
      })
      .catch((error: unknown) => {
        console.error('[MonthlyMenuBoard] Menu load failed:', error);
        setBannerMessage(error instanceof Error ? error.message : 'Unable to load the published menu.');
      });
  }, []);

  const currentDayData = menu.days.find(d => d.dayOfWeek === selectedDay)
    || { id: selectedDay, dayOfWeek: selectedDay, meals: [] };

  const handleBulkCsvUpload = async () => {
    if (!selectedMenuFile && !csvInput.trim()) return;
    try {
      const requestBody = selectedMenuFile
        ? (() => {
            const formData = new FormData();
            formData.append('file', selectedMenuFile);
            formData.append('month', String(menu.month));
            formData.append('year', String(menu.year));
            return formData;
          })()
        : JSON.stringify({
          csvContent: csvInput,
          month: menu.month,
          year: menu.year
        });
      const res = await fetch('/api/menu/bulk-upload', {
        method: 'POST',
        ...(selectedMenuFile ? {} : { headers: { 'Content-Type': 'application/json' } }),
        body: requestBody,
      });
      const data = await res.json();
      const uploadedMenu = data.data?.menu || data.menu;
      if (!res.ok || !data.success || !uploadedMenu) {
        throw new Error(data.error || 'Menu upload failed.');
      }
      setMenu(uploadedMenu);
      setShowBulkUploadModal(false);
      setCsvInput('');
      setSelectedMenuFile(null);
      setBannerMessage('Menu uploaded successfully.');
    } catch (error) {
      console.error('[MonthlyMenuBoard] Menu upload failed:', error);
      setBannerMessage(error instanceof Error ? error.message : 'Menu upload failed.');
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-muted border border-border">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
              {menu.title || 'Mess Menu'}
              {menu.isActive && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                  Active
                </span>
              )}
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {menu.title ? `Schedule for ${menu.month}/${menu.year}.` : 'No menu has been published yet.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={handleExportCsv}
            disabled={!menu.days.some(day => day.meals.some(meal => meal.items.length > 0))}
            className="px-3 py-1.5 rounded-xl bg-muted hover:bg-muted text-theme-secondary transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => setShowBulkUploadModal(true)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Menu</span>
            </button>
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
                  : 'bg-muted hover:bg-muted text-muted-foreground border border-border'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      {/* 4 Meal Slots for the Selected Day */}
      {currentDayData.meals.length === 0 ? (
        <p className="rounded-2xl border border-border bg-muted p-6 text-sm text-muted-foreground">
          No menu has been published for {selectedDay}.
        </p>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {currentDayData.meals.map((meal) => {
          const slotCalories = meal.items.reduce((acc, it) => acc + it.foodItem.calories, 0);
          const slotProtein = meal.items.reduce((acc, it) => acc + it.foodItem.protein, 0);

          return (
            <div
              key={meal.id}
              className="p-5 rounded-2xl bg-muted border border-border hover:border-emerald-500/30 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div>
                {/* Meal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div>
                    <h3 className="text-sm font-bold text-foreground capitalize">
                      {meal.mealType.toLowerCase()}
                    </h3>
                    <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-emerald-400" />
                      {meal.startTime} - {meal.endTime}
                    </span>
                  </div>

                </div>

                {/* Items in Meal */}
                <div className="mt-4 space-y-2">
                  {meal.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-muted border border-border flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-foreground block truncate">
                          {item.foodItem.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {item.foodItem.calories} kcal &bull; {item.foodItem.protein}g protein
                        </span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground flex-shrink-0">
                        {item.foodItem.category}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Slot Nutrition Stats & Scan Shortcut */}
              <div className="pt-3 border-t border-border space-y-2.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-muted-foreground">
                  <span>Slot Total</span>
                  <span className="text-foreground font-bold">{Math.round(slotCalories)} kcal &bull; {Math.round(slotProtein)}g P</span>
                </div>

                <button
                  onClick={() => onScanTrayRequested && onScanTrayRequested(meal.mealType)}
                  className="w-full py-1.5 rounded-lg bg-muted hover:bg-emerald-500/20 hover:text-emerald-300 text-muted-foreground text-xs font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Utensils className="w-3 h-3" />
                  <span>Scan {meal.mealType.toLowerCase()} Tray</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Bulk CSV Upload Modal */}
      <AnimatePresence>
        {showBulkUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border rounded-2xl max-w-lg w-full p-6 text-foreground shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  Bulk CSV / Excel Menu Upload
                </h3>
                <button onClick={() => setShowBulkUploadModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-theme-secondary">
                Upload an Excel workbook (.xlsx or .xls) or paste CSV columns for day, meal type, category, and dish name.
              </p>

              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(event) => setSelectedMenuFile(event.target.files?.[0] || null)}
                className="w-full text-xs text-theme-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-3 file:py-2 file:text-emerald-300"
              />
              {selectedMenuFile && (
                <p className="text-xs text-emerald-300">{selectedMenuFile.name}</p>
              )}

              <textarea
                rows={6}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                placeholder="Day,MealType,Category,DishName"
                className="w-full bg-muted border border-border rounded-xl p-3 font-mono text-xs text-foreground placeholder-gray-500 focus:outline-none focus:border-emerald-500"
              />

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  onClick={() => setShowBulkUploadModal(false)}
                  className="px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkCsvUpload}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors cursor-pointer"
                >
                  Upload Menu
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
