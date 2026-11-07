'use client';

import React, { useState, useEffect } from 'react';
import { Utensils, Clock, ChevronRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { MonthlyMenu, MealType, DayOfWeek } from '@/lib/types';
import { MenuService, TodayMenuResponse } from '@/services/menu.service';

interface TodaysMenuProps {
  menu?: MonthlyMenu;
  onScanTrayClick?: (mealType: MealType) => void;
}

export function TodaysMenuWidget({
  menu,
  onScanTrayClick
}: TodaysMenuProps) {
  const [liveMenu, setLiveMenu] = useState<TodayMenuResponse | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<MealType>('LUNCH');

  useEffect(() => {
    let isMounted = true;
    MenuService.getTodayMenu()
      .then((data) => {
        if (isMounted && data.success && data.meals && data.meals.length > 0) {
          setLiveMenu(data);
        }
      })
      .catch((err) => {
        console.warn('[TodaysMenuWidget] Backend fetch error:', err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Determine active meals either from live backend or passed menu prop
  const currentDayOfWeek = liveMenu?.dayOfWeek || (menu ? menu.days[0]?.dayOfWeek : 'MONDAY');
  const cycleTitle = liveMenu?.menuCycle || `${currentDayOfWeek} Cycle`;

  const availableMeals = liveMenu?.meals || (menu ? (menu.days.find(d => d.dayOfWeek === currentDayOfWeek) || menu.days[0])?.meals : []);
  const selectedMeal = availableMeals?.find(m => m.mealType === selectedMealType) || availableMeals?.[0] || { mealType: selectedMealType, items: [] };

  const mealTabs: Array<{ type: MealType; time: string }> = [
    { type: 'BREAKFAST', time: '07:30 - 09:30' },
    { type: 'LUNCH', time: '12:30 - 14:30' },
    { type: 'SNACKS', time: '17:00 - 18:15' },
    { type: 'DINNER', time: '19:30 - 21:30' }
  ];

  return (
    <div className="p-6 rounded-2xl bg-muted border border-border space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Utensils className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              Today&apos;s Mess Schedule
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                {cycleTitle}
              </span>
            </h3>
            <span className="text-xs text-muted-foreground">IIM Sambalpur Dining Hall</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 self-start sm:self-auto font-mono">
          <Clock className="w-3.5 h-3.5" />
          <span>Active Mess Window</span>
        </div>
      </div>

      {/* Meal Selection Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {mealTabs.map((tab) => {
          const isActive = selectedMealType === tab.type;
          return (
            <button
              key={tab.type}
              onClick={() => setSelectedMealType(tab.type)}
              className={`px-3 py-2 rounded-xl text-xs font-medium text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'bg-muted hover:bg-muted text-muted-foreground border border-transparent'
              }`}
            >
              <div className="font-semibold capitalize text-foreground">{tab.type.toLowerCase()}</div>
              <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{tab.time}</div>
            </button>
          );
        })}
      </div>

      {/* Items List in current meal */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
          <span>Scheduled Dishes ({selectedMeal.items.length})</span>
          <span className="text-[11px] font-mono text-muted-foreground">Standard Mess Portion</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {selectedMeal.items.map((item) => {
            const food = item.foodItem;
            return (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-muted border border-border hover:border-emerald-500/30 transition-all flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground truncate group-hover:text-emerald-300 transition-colors">
                      {food.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-mono flex-shrink-0">
                      {food.category}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-1 font-mono">
                    <span>{food.calories} kcal</span>
                    <span>&bull;</span>
                    <span className="text-emerald-400">{food.protein}g P</span>
                    <span>&bull;</span>
                    <span>{food.carbohydrates}g C</span>
                  </div>
                </div>

                <div className="w-2 h-2 rounded-full bg-emerald-500/50 flex-shrink-0" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Action footer: AI Menu-Aware Mapping note & Scan button */}
      <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 bg-emerald-950/20 p-3.5 rounded-xl border border-emerald-500/20 text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Sparkles className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>
            AI auto-maps your tray scan to these exact {selectedMealType.toLowerCase()} dishes.
          </span>
        </div>

        <button
          onClick={() => onScanTrayClick && onScanTrayClick(selectedMealType)}
          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/10"
        >
          <span>Scan Tray Now</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
