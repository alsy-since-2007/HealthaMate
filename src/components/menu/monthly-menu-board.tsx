'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Upload,
  Download,
  Utensils,
  Check,
  X,
  Edit2,
  Trash2,
  RefreshCw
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

interface MenuImportRow {
  day: DayOfWeek;
  mealType: MealType;
  category: string;
  dishName: string;
  sourceDish?: string;
}

interface MenuParseDiagnostics {
  mealItemCounts?: Partial<Record<MealType, number>>;
  skippedCategories?: string[];
  skippedHeaders?: string[];
  skippedRows?: number;
}

interface MenuItemEdit {
  id: string;
  itemName: string;
  category: string;
  calories: string;
  protein: string;
  carbohydrates: string;
  fat: string;
  fiber: string;
  servingSize: string;
  nutritionAvailable: boolean;
}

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
  const { currentUser, sessionToken } = useAppStore();
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'MESS_MANAGER';

  const [menu, setMenu] = useState<MonthlyMenu>(createEmptyMenu);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('MONDAY');
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [csvInput, setCsvInput] = useState('');
  const [selectedMenuFile, setSelectedMenuFile] = useState<File | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [bannerIsError, setBannerIsError] = useState(false);
  const [previewRows, setPreviewRows] = useState<MenuImportRow[] | null>(null);
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([]);
  const [previewDiagnostics, setPreviewDiagnostics] = useState<MenuParseDiagnostics | null>(null);
  const [editingPreviewIndex, setEditingPreviewIndex] = useState<number | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemEdit | null>(null);
  const [isSavingItem, setIsSavingItem] = useState(false);

  useEffect(() => {
    fetch('/api/menu', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.menu) {
          setMenu(data.menu);
          setBannerMessage(null);
          setBannerIsError(false);
          return;
        }
        throw new Error(data.error || 'Unable to load the published menu.');
      })
      .catch((error: unknown) => {
        console.error('[MonthlyMenuBoard] Menu load failed:', error);
        setBannerIsError(true);
        setBannerMessage(error instanceof Error ? error.message : 'Unable to load the published menu.');
      });
  }, []);

  const currentDayData = menu.days.find(d => d.dayOfWeek === selectedDay)
    || { id: selectedDay, dayOfWeek: selectedDay, meals: [] };

  const createUploadRequest = () => {
    if (selectedMenuFile) {
      const formData = new FormData();
      formData.append('file', selectedMenuFile);
      formData.append('month', String(menu.month));
      formData.append('year', String(menu.year));
      return {
        body: formData as BodyInit,
        headers: {
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
      };
    }
    return {
      body: JSON.stringify({
        csvContent: csvInput,
        month: menu.month,
        year: menu.year,
      }),
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
      },
    };
  };

  const handlePreviewMenu = async () => {
    if (!selectedMenuFile && !csvInput.trim()) return;
    if (!sessionToken) {
      setBannerIsError(true);
      setBannerMessage('Sign in with an administrator account to upload a menu.');
      return;
    }
    setIsPreviewing(true);
    setBannerMessage(null);
    try {
      const request = createUploadRequest();
      const res = await fetch('/api/menu/bulk-upload?preview=true', {
        method: 'POST',
        headers: request.headers,
        body: request.body,
      });
      const data = await res.json();
      const result = data.data || data;
      if (!res.ok || !data.success || !Array.isArray(result.rows)) {
        throw new Error(data.error || 'Unable to preview this menu.');
      }
      setPreviewRows(result.rows);
      setPreviewWarnings(Array.isArray(result.warnings) ? result.warnings : []);
      setPreviewDiagnostics(result.diagnostics || null);
      setEditingPreviewIndex(null);
      setBannerIsError(false);
    } catch (error) {
      console.error('[MonthlyMenuBoard] Menu preview failed:', error);
      setBannerIsError(true);
      setBannerMessage(error instanceof Error ? error.message : 'Menu upload failed.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleBulkCsvUpload = async () => {
    if (!previewRows?.length || !sessionToken) return;
    setIsUploading(true);
    try {
      const res = await fetch('/api/menu/bulk-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          rows: previewRows,
          month: menu.month,
          year: menu.year,
        }),
      });
      const data = await res.json();
      const result = data.data || data;
      const uploadedMenu = result.menu;
      if (!res.ok || !data.success || !uploadedMenu) {
        throw new Error(data.error || 'Menu upload failed.');
      }
      setMenu(uploadedMenu);
      setShowBulkUploadModal(false);
      setCsvInput('');
      setSelectedMenuFile(null);
      setPreviewRows(null);
      setPreviewWarnings([]);
      setPreviewDiagnostics(null);
      setEditingPreviewIndex(null);
      const count = result.mealDaysImported || {};
      setBannerIsError(false);
      setBannerMessage(
        `Menu uploaded successfully. Breakfast Menus Imported: ${count.BREAKFAST || 0}; ` +
        `Lunch Menus Imported: ${count.LUNCH || 0}; Snacks Menus Imported: ${count.SNACKS || 0}; ` +
        `Dinner Menus Imported: ${count.DINNER || 0}; Total Food Items Imported: ${result.itemsStored || 0}.`
      );
    } catch (error) {
      console.error('[MonthlyMenuBoard] Menu upload failed:', error);
      setBannerIsError(true);
      setBannerMessage(error instanceof Error ? error.message : 'Menu upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const reloadMenu = async () => {
    const response = await fetch('/api/menu', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || !data.success || !data.menu) {
      throw new Error(data.error || 'Unable to refresh the menu.');
    }
    setMenu(data.menu);
  };

  const handleEditMenuItem = (item: MonthlyMenu['days'][number]['meals'][number]['items'][number]) => {
    setEditingItem({
      id: item.id,
      itemName: item.foodItem.name,
      category: item.category,
      calories: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.calories ?? ''),
      protein: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.protein ?? ''),
      carbohydrates: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.carbohydrates ?? ''),
      fat: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.fat ?? ''),
      fiber: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.fiber ?? ''),
      servingSize: item.foodItem.nutritionAvailable === false ? '' : String(item.foodItem.servingSize ?? 100),
      nutritionAvailable: item.foodItem.nutritionAvailable !== false,
    });
  };

  const handleSaveMenuItem = async () => {
    if (!editingItem || !sessionToken) return;
    const nutritionFields = [
      editingItem.calories,
      editingItem.protein,
      editingItem.carbohydrates,
      editingItem.fat,
      editingItem.fiber,
      editingItem.servingSize,
    ];
    if (editingItem.nutritionAvailable && nutritionFields.some((value) => value.trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0)) {
      setBannerIsError(true);
      setBannerMessage('Enter valid non-negative nutrition values or leave nutrition unavailable.');
      return;
    }
    setIsSavingItem(true);
    try {
      const { id, itemName, category, nutritionAvailable, ...nutrition } = editingItem;
      const body = {
        itemName,
        category,
        ...(nutritionAvailable ? {
          calories: Number(nutrition.calories),
          protein: Number(nutrition.protein),
          carbohydrates: Number(nutrition.carbohydrates),
          fat: Number(nutrition.fat),
          fiber: Number(nutrition.fiber),
          servingSize: Number(nutrition.servingSize),
        } : {}),
      };
      const response = await fetch(`/api/menu/items/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to update the menu item.');
      }
      await reloadMenu();
      setEditingItem(null);
      setBannerIsError(false);
      setBannerMessage('Menu item updated successfully.');
    } catch (error) {
      setBannerIsError(true);
      setBannerMessage(error instanceof Error ? error.message : 'Unable to update the menu item.');
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleRecalculateNutrition = async (itemId: string) => {
    if (!sessionToken) return;
    try {
      const response = await fetch(`/api/menu/items/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ recalculateNutrition: true }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Nutrition profile could not be recalculated.');
      }
      await reloadMenu();
      setBannerIsError(false);
      setBannerMessage('Nutrition recalculated from the food database.');
    } catch (error) {
      setBannerIsError(true);
      setBannerMessage(error instanceof Error ? error.message : 'Nutrition profile could not be recalculated.');
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    if (!sessionToken || !window.confirm('Delete this item from the menu?')) return;
    try {
      const response = await fetch(`/api/menu/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to delete the menu item.');
      }
      await reloadMenu();
      setBannerIsError(false);
      setBannerMessage('Menu item deleted successfully.');
    } catch (error) {
      setBannerIsError(true);
      setBannerMessage(error instanceof Error ? error.message : 'Unable to delete the menu item.');
    }
  };

  const handleExportCsv = () => {
    let csv = 'Day,MealType,FoodName,Category,Calories,Protein,Carbs,Fat\n';
    menu.days.forEach(d => {
      d.meals.forEach(m => {
        m.items.forEach(it => {
          const nutrition = it.foodItem.nutritionAvailable === false
            ? ['Not Available', 'Not Available', 'Not Available', 'Not Available']
            : [it.foodItem.calories, it.foodItem.protein, it.foodItem.carbohydrates, it.foodItem.fat];
          csv += `${d.dayOfWeek},${m.mealType},"${it.foodItem.name}",${it.foodItem.category},${nutrition.join(',')}\n`;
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
            className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
              bannerIsError
                ? 'bg-red-500/10 border border-red-500/30 text-red-300'
                : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
            }`}
          >
            {bannerIsError
              ? <X className="w-4 h-4 text-red-400" />
              : <Check className="w-4 h-4 text-emerald-400" />}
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
          const hasUnavailableNutrition = meal.items.some((it) => it.foodItem.nutritionAvailable === false);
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
                      className="p-2.5 rounded-xl bg-muted border border-border flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-foreground block truncate">
                          {item.foodItem.name}
                        </span>
                        {item.sourceDish && (
                          <span className="block truncate text-[10px] text-muted-foreground">
                            Part of: {item.sourceDish}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {item.foodItem.nutritionAvailable === false
                            ? 'Nutrition Not Available'
                            : `${item.foodItem.calories} kcal • ${item.foodItem.protein}g protein`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {item.foodItem.category}
                        </span>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => handleEditMenuItem(item)}
                              title="Edit menu item"
                              aria-label={`Edit ${item.foodItem.name}`}
                              className="p-1 text-muted-foreground hover:text-emerald-300"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleRecalculateNutrition(item.id)}
                              title="Recalculate nutrition"
                              aria-label={`Recalculate nutrition for ${item.foodItem.name}`}
                              className="p-1 text-muted-foreground hover:text-emerald-300"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteMenuItem(item.id)}
                              title="Delete menu item"
                              aria-label={`Delete ${item.foodItem.name}`}
                              className="p-1 text-muted-foreground hover:text-red-300"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Slot Nutrition Stats & Scan Shortcut */}
              <div className="pt-3 border-t border-border space-y-2.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-muted-foreground">
                  <span>Slot Total</span>
                  <span className="text-foreground font-bold">
                    {hasUnavailableNutrition
                      ? 'Nutrition Not Available'
                      : `${Math.round(slotCalories)} kcal • ${Math.round(slotProtein)}g P`}
                  </span>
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
                  {previewRows !== null ? 'Preview Parsed Menu' : 'Bulk CSV / Excel Menu Upload'}
                </h3>
                <button onClick={() => setShowBulkUploadModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-theme-secondary">
                {previewRows !== null
                  ? 'Review and edit extracted menu items before saving them.'
                  : 'Upload an Excel workbook (.xlsx or .xls) or paste CSV columns for day, meal type, category, and dish name.'}
              </p>

              {previewRows === null && (
                <>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(event) => {
                      setSelectedMenuFile(event.target.files?.[0] || null);
                      setPreviewRows(null);
                      setPreviewWarnings([]);
                      setPreviewDiagnostics(null);
                      setEditingPreviewIndex(null);
                    }}
                    className="w-full text-xs text-theme-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-3 file:py-2 file:text-emerald-300"
                  />
                  {selectedMenuFile && (
                    <p className="text-xs text-emerald-300">{selectedMenuFile.name}</p>
                  )}

                  <textarea
                    rows={6}
                    value={csvInput}
                    onChange={(e) => {
                      setCsvInput(e.target.value);
                      setPreviewRows(null);
                      setPreviewWarnings([]);
                      setPreviewDiagnostics(null);
                      setEditingPreviewIndex(null);
                    }}
                    placeholder="Day,MealType,Category,DishName"
                    className="w-full bg-muted border border-border rounded-xl p-3 font-mono text-xs text-foreground placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                  />
                </>
              )}

              {previewRows && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-emerald-300">
                    Preview: {previewRows.length} food items across{' '}
                    {new Set(previewRows.map((row) => `${row.day}-${row.mealType}`)).size} meals
                  </p>
                  {previewWarnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-200">
                      {previewWarnings.map((warning, index) => <p key={`${warning}-${index}`}>{warning}</p>)}
                    </div>
                  )}
                  {previewDiagnostics && (
                    <div className="space-y-1 rounded-lg border border-border bg-muted/50 p-2 text-[11px] text-muted-foreground">
                      <p>
                        Items imported — Breakfast: {previewDiagnostics.mealItemCounts?.BREAKFAST || 0},
                        {' '}Lunch: {previewDiagnostics.mealItemCounts?.LUNCH || 0},
                        {' '}Snacks: {previewDiagnostics.mealItemCounts?.SNACKS || 0},
                        {' '}Dinner: {previewDiagnostics.mealItemCounts?.DINNER || 0}
                      </p>
                      <p>Skipped rows: {previewDiagnostics.skippedRows || 0}</p>
                      {(previewDiagnostics.skippedCategories?.length || 0) > 0 && (
                        <p>Category labels (not imported as dishes): {previewDiagnostics.skippedCategories?.join(', ')}</p>
                      )}
                      {(previewDiagnostics.skippedHeaders?.length || 0) > 0 && (
                        <p>Section headers skipped: {previewDiagnostics.skippedHeaders?.join(' | ')}</p>
                      )}
                    </div>
                  )}
                  {previewRows.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No items were extracted. Add menu items below or cancel and upload another workbook.
                    </p>
                  )}
                  <button
                    onClick={() => {
                      const nextRows = [
                        ...(previewRows || []),
                        { day: selectedDay, mealType: 'BREAKFAST' as MealType, category: '', dishName: '' },
                      ];
                      setPreviewRows(nextRows);
                      setEditingPreviewIndex(nextRows.length - 1);
                    }}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs text-emerald-300 hover:bg-muted"
                  >
                    Add Dish
                  </button>
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
                    <table className="w-full text-left text-[11px]">
                      <thead className="sticky top-0 bg-muted text-muted-foreground">
                        <tr>
                          <th className="p-2">Day</th>
                          <th className="p-2">Meal</th>
                          <th className="p-2">Category</th>
                          <th className="p-2">Food</th>
                          <th className="p-2">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, index) => {
                          const isEditing = editingPreviewIndex === index;
                          return (
                            <tr key={`${row.day}-${row.mealType}-${index}`} className="border-t border-border">
                              <td className="p-2">
                                {isEditing ? (
                                  <select
                                    value={row.day}
                                    onChange={(event) => {
                                      const day = DAYS_OF_WEEK.find((value) => value === event.target.value);
                                      if (day) {
                                        setPreviewRows((rows) => rows?.map((item, rowIndex) =>
                                          rowIndex === index ? { ...item, day } : item
                                        ) ?? null);
                                      }
                                    }}
                                    className="rounded border border-border bg-card p-1"
                                  >
                                    {DAYS_OF_WEEK.map((day) => <option key={day}>{day}</option>)}
                                  </select>
                                ) : row.day}
                              </td>
                              <td className="p-2">
                                {isEditing ? (
                                  <select
                                    value={row.mealType}
                                    onChange={(event) => {
                                      const meals: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];
                                      const mealType = meals.find((value) => value === event.target.value);
                                      if (mealType) {
                                        setPreviewRows((rows) => rows?.map((item, rowIndex) =>
                                          rowIndex === index ? { ...item, mealType } : item
                                        ) ?? null);
                                      }
                                    }}
                                    className="rounded border border-border bg-card p-1"
                                  >
                                    {(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'] as MealType[]).map((meal) => (
                                      <option key={meal}>{meal}</option>
                                    ))}
                                  </select>
                                ) : row.mealType}
                              </td>
                              <td className="p-2">
                                {isEditing ? (
                                  <input
                                    value={row.category}
                                    onChange={(event) => setPreviewRows((rows) => rows?.map((item, rowIndex) =>
                                      rowIndex === index ? { ...item, category: event.target.value } : item
                                    ) ?? null)}
                                    className="w-24 rounded border border-border bg-card p-1"
                                  />
                                ) : row.category}
                              </td>
                              <td className="p-2">
                                {isEditing ? (
                                  <input
                                    value={row.dishName}
                                    onChange={(event) => setPreviewRows((rows) => rows?.map((item, rowIndex) =>
                                      rowIndex === index ? { ...item, dishName: event.target.value } : item
                                    ) ?? null)}
                                    className="w-36 rounded border border-border bg-card p-1"
                                  />
                                ) : row.dishName}
                                {row.sourceDish && !isEditing && (
                                  <span className="mt-0.5 block max-w-36 truncate text-[9px] text-muted-foreground">
                                    From: {row.sourceDish}
                                  </span>
                                )}
                              </td>
                              <td className="p-2">
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => setEditingPreviewIndex(isEditing ? null : index)}
                                    aria-label={`${isEditing ? 'Finish editing' : 'Edit'} ${row.dishName}`}
                                    className="rounded p-1 text-muted-foreground hover:text-emerald-300"
                                  >
                                    {isEditing ? <Check className="h-3 w-3" /> : <Edit2 className="h-3 w-3" />}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setPreviewRows((rows) => rows?.filter((_, rowIndex) => rowIndex !== index) ?? null);
                                      setEditingPreviewIndex(null);
                                    }}
                                    aria-label={`Delete ${row.dishName} from preview`}
                                    className="rounded p-1 text-muted-foreground hover:text-red-300"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  onClick={() => {
                    setShowBulkUploadModal(false);
                    setPreviewRows(null);
                    setPreviewWarnings([]);
                    setPreviewDiagnostics(null);
                    setEditingPreviewIndex(null);
                  }}
                  className="px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  onClick={previewRows ? handleBulkCsvUpload : handlePreviewMenu}
                  disabled={
                    isPreviewing ||
                    isUploading ||
                    (previewRows !== null && (
                      previewRows.length === 0 ||
                      previewRows.some((row) => !row.dishName.trim())
                    )) ||
                    (!previewRows && !selectedMenuFile && !csvInput.trim())
                  }
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold text-xs transition-colors cursor-pointer"
                >
                  {isPreviewing
                    ? 'Parsing menu...'
                    : isUploading
                      ? 'Saving menu...'
                      : previewRows
                        ? 'Save Menu'
                        : 'Preview Parsed Menu'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingItem && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border rounded-2xl max-w-md w-full p-6 text-foreground shadow-2xl space-y-4"
            >
              <h3 className="text-base font-bold">Edit Menu Item</h3>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={editingItem.nutritionAvailable}
                  onChange={(event) => setEditingItem({ ...editingItem, nutritionAvailable: event.target.checked })}
                  className="accent-emerald-500"
                />
                Nutrition values are available
              </label>
              <div className="grid grid-cols-2 gap-3">
                {([
                  ['itemName', 'Food name'],
                  ['category', 'Category'],
                  ['calories', 'Calories (kcal)'],
                  ['protein', 'Protein (g)'],
                  ['carbohydrates', 'Carbs (g)'],
                  ['fat', 'Fat (g)'],
                  ['fiber', 'Fibre (g)'],
                  ['servingSize', 'Serving size (g)'],
                ] as const).map(([field, label]) => (
                  <label key={field} className="space-y-1 text-[11px] text-muted-foreground">
                    <span>{label}</span>
                    <input
                      value={editingItem[field]}
                      onChange={(event) => setEditingItem({ ...editingItem, [field]: event.target.value })}
                      disabled={!editingItem.nutritionAvailable && field !== 'itemName' && field !== 'category'}
                      className="w-full rounded-lg border border-border bg-muted p-2 text-xs text-foreground"
                    />
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setEditingItem(null)}
                  disabled={isSavingItem}
                  className="px-3 py-1.5 text-xs text-muted-foreground"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveMenuItem}
                  disabled={isSavingItem || !editingItem.itemName.trim() || !editingItem.category.trim()}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 text-black font-semibold text-xs disabled:opacity-50"
                >
                  {isSavingItem ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
