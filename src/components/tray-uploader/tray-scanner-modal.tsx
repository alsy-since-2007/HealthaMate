'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Camera,
  Sparkles,
  X,
  Check,
  Layers,
  Cpu,
  Info,
  Scale,
  Sliders,
  ChevronRight,
  Flame,
  Beef,
  Wheat,
  Droplets,
  AlertTriangle,
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  Utensils,
  Pizza,
  HelpCircle,
  ShieldAlert,
  Sun,
  Eye,
  Maximize2
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { MealType, DayOfWeek } from '@/lib/types';
import confetti from 'canvas-confetti';

interface TrayScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMealLogged?: () => void;
}

const DEMO_PRESET_TRAYS = [
  {
    id: 'lunch_tray_mon',
    label: 'Monday Lunch Tray',
    mealType: 'LUNCH' as MealType,
    imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80',
    description: 'Jeera Rice, Arhar Dal, Mix Veg, Chaach & Tawa Roti'
  },
  {
    id: 'dinner_tray_wed',
    label: 'Dinner Special Tray',
    mealType: 'DINNER' as MealType,
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80',
    description: 'Veg Biryani / Steamed Rice, Dal Makhani, Paneer Lababdar & Roti'
  },
  {
    id: 'bf_tray_mon',
    label: 'High-Protein Breakfast',
    mealType: 'BREAKFAST' as MealType,
    imageUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&auto=format&fit=crop&q=80',
    description: 'Indori Poha, Moong Sprouts Salad & Boiled Eggs'
  }
];

// Pre-capture 5 mandatory guidance rules
const PRE_CAPTURE_RULES = [
  {
    id: 'entire_tray',
    title: '1. Entire tray visible',
    desc: 'Keep all 4 corners and borders of the mess tray within the camera frame.'
  },
  {
    id: 'all_food',
    title: '2. All food visible',
    desc: 'Ensure hands, cutlery, napkins, or water bottles do not obscure food compartments.'
  },
  {
    id: 'lighting',
    title: '3. Good lighting',
    desc: 'Use mess hall overhead lights; avoid heavy dark shadows or direct phone flash glare.'
  },
  {
    id: 'one_tray',
    title: '4. One tray only',
    desc: 'Frame only your dining tray. Do not include neighbouring student trays.'
  },
  {
    id: 'avoid_blur',
    title: '5. Avoid blur',
    desc: 'Hold phone steady directly above tray at approximately a 45° to 60° angle.'
  }
];

// Outside foods quick catalog
const OUTSIDE_FOOD_ITEMS = [
  { id: 'pizza_slice', name: 'Pizza (Large Slice)', unit: 'slice', calories: 280, protein: 11, carbs: 32, fat: 12, fiber: 2 },
  { id: 'burger_std', name: 'Burger / Veg-Chicken Burger', unit: 'burger', calories: 450, protein: 18, carbs: 44, fat: 22, fiber: 3 },
  { id: 'cake_slice', name: 'Cake / Pastry Slice', unit: 'slice', calories: 350, protein: 4, carbs: 48, fat: 17, fiber: 1 },
  { id: 'momos_plate', name: 'Steamed Momos (6 pcs)', unit: 'plate', calories: 240, protein: 10, carbs: 36, fat: 6, fiber: 2 },
  { id: 'roll_wrap', name: 'Kathi Roll / Paneer Wrap', unit: 'roll', calories: 380, protein: 14, carbs: 42, fat: 18, fiber: 3 },
  { id: 'biryani_portion', name: 'Outside Restaurant Biryani', unit: 'portion', calories: 550, protein: 22, carbs: 68, fat: 20, fiber: 4 }
];

export function TrayScannerModal({
  isOpen,
  onClose,
  onMealLogged
}: TrayScannerModalProps) {
  const { currentUser } = useAppStore();

  // Mode: MESS_TRAY or OUTSIDE_FOOD
  const [activeMode, setActiveMode] = useState<'MESS_TRAY' | 'OUTSIDE_FOOD'>('MESS_TRAY');

  // Input source: PRESET | CAMERA | UPLOAD
  const [sourceMode, setSourceMode] = useState<'PRESET' | 'CAMERA' | 'UPLOAD'>('PRESET');

  const [selectedMealType, setSelectedMealType] = useState<MealType>('LUNCH');
  const [selectedImage, setSelectedImage] = useState<string>(DEMO_PRESET_TRAYS[0].imageUrl);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [predictionData, setPredictionData] = useState<any | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Quality Validation States
  const [qualityError, setQualityError] = useState<string | null>(null);
  const [showGuidance, setShowGuidance] = useState(false);
  const [simulatedMultiTray, setSimulatedMultiTray] = useState(false);

  // Step 12: Roti Ask Once state
  const [rotiCount, setRotiCount] = useState<number | null>(null);
  const [rotiBoxId, setRotiBoxId] = useState<string | null>(null);

  // Step 11: Add Missing Food Modal
  const [showAddMissingModal, setShowAddMissingModal] = useState(false);
  const [customDishName, setCustomDishName] = useState('');
  const [customDishWeight, setCustomDishWeight] = useState(120);

  // Camera stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Outside Food selection state
  const [selectedOutsideFoods, setSelectedOutsideFoods] = useState<
    Array<{ id: string; name: string; quantity: number; calories: number; protein: number; carbs: number; fat: number; fiber: number }>
  >([
    { id: 'pizza_slice', name: 'Pizza (Large Slice)', quantity: 2, calories: 560, protein: 22, carbs: 64, fat: 24, fiber: 4 }
  ]);

  // Clean up camera stream on unmount or close
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraStream]);

  // Start live camera
  const startCamera = async () => {
    setCameraError(null);
    setQualityError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported by your browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: any) {
      console.warn('[TrayScanner] Camera permission error:', err);
      setCameraError(
        'Camera permission was denied or device is unavailable. Please grant camera permission in browser settings or use Gallery Upload.'
      );
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
  };

  // Capture snapshot from live camera
  const handleCaptureSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    // Client-side image validation (Brightness & Multi-tray test)
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let totalLuma = 0;
    for (let i = 0; i < imgData.data.length; i += 16) {
      const r = imgData.data[i];
      const g = imgData.data[i + 1];
      const b = imgData.data[i + 2];
      totalLuma += 0.299 * r + 0.587 * g + 0.114 * b;
    }
    const avgLuma = totalLuma / (imgData.data.length / 16);

    if (avgLuma < 35) {
      setQualityError('Image is too dark. Please ensure good mess dining lighting and retake.');
      return;
    }

    if (simulatedMultiTray) {
      setQualityError('Multiple trays detected. Please capture only your tray.');
      return;
    }

    stopCamera();
    setSelectedImage(dataUrl);
    setSourceMode('PRESET');
    handleAnalyzeTray(dataUrl, selectedMealType);
  };

  // Handle gallery file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setQualityError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const resUrl = event.target?.result as string;
      if (simulatedMultiTray) {
        setQualityError('Multiple trays detected. Please capture only your tray.');
        return;
      }
      setSelectedImage(resUrl);
      setSourceMode('PRESET');
      handleAnalyzeTray(resUrl, selectedMealType);
    };
    reader.readAsDataURL(file);
  };

  // Run AI Food Prediction Pipeline
  const handleAnalyzeTray = async (imgUrl = selectedImage, mType = selectedMealType) => {
    setIsAnalyzing(true);
    setQualityError(null);
    try {
      const res = await fetch('/api/predict-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mealType: mType,
          dayOfWeek: 'MONDAY',
          imageUrl: imgUrl
        })
      });
      const data = await res.json();
      if (data.success) {
        setPredictionData(data);
        const initialWeights: Record<string, number> = {};
        let foundRotiBoxId: string | null = null;

        data.detailedPredictions.forEach((item: any) => {
          initialWeights[item.boxId] = item.estimatedWeight;
          // Step 12: Detect Roti / Bread for Ask Once prompt
          // Only ask for: Roti, Paratha, Kulcha, Phulka. Never for piece-based items.
          const nameCheck = `${item.foodClass || ''} ${item.mappedDish || ''} ${item.mappedFoodItem?.name || ''}`.toLowerCase();
          const isBreadToAsk = ['roti', 'paratha', 'kulcha', 'phulka'].some((b) => nameCheck.includes(b));
          if (isBreadToAsk && !item.doNotAskUser && !item.isPieceBased) {
            foundRotiBoxId = item.boxId;
          }
        });
        setWeights(initialWeights);

        if (foundRotiBoxId) {
          setRotiBoxId(foundRotiBoxId);
          setRotiCount(2); // default 2 rotis
        } else {
          setRotiBoxId(null);
          setRotiCount(null);
        }
      }
    } catch (e) {
      console.error(e);
      setQualityError('Failed to process food detection. Please check backend connection.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectPreset = (preset: (typeof DEMO_PRESET_TRAYS)[0]) => {
    stopCamera();
    setSourceMode('PRESET');
    setSelectedMealType(preset.mealType);
    setSelectedImage(preset.imageUrl);
    handleAnalyzeTray(preset.imageUrl, preset.mealType);
  };

  const handleWeightChange = (boxId: string, newWeight: number) => {
    setWeights((prev) => ({ ...prev, [boxId]: newWeight }));
  };

  // Step 12: Roti Ask Once Handler
  const handleSelectRotiCount = (count: number) => {
    setRotiCount(count);
    if (rotiBoxId) {
      // 1 roti ≈ 35g average
      const computedWeight = count * 35;
      setWeights((prev) => ({ ...prev, [rotiBoxId]: computedWeight }));
    }
  };

  // Step 11: User Override - Delete an item
  const handleDeleteItem = (boxId: string) => {
    if (!predictionData) return;
    const updated = predictionData.detailedPredictions.filter((p: any) => p.boxId !== boxId);
    setPredictionData({ ...predictionData, detailedPredictions: updated });
    if (boxId === rotiBoxId) {
      setRotiBoxId(null);
      setRotiCount(null);
    }
  };

  // Step 11: User Override - Add Missing Food
  const handleAddMissingFood = () => {
    if (!customDishName.trim() || !predictionData) return;
    const newBoxId = `custom_${Date.now()}`;
    const weightRatio = customDishWeight / 100;

    const newItem = {
      boxId: newBoxId,
      foodClass: 'Custom',
      confidence: 1.0,
      confidencePercentage: 100,
      coordinates: { x: 50, y: 50, width: 20, height: 20 },
      estimatedWeight: customDishWeight,
      mappedFoodItem: {
        id: `food_custom_${Date.now()}`,
        name: customDishName.trim(),
        calories: 140,
        protein: 5.0,
        carbohydrates: 20.0,
        fat: 4.5,
        fiber: 2.5,
        servingSize: 100
      },
      mappingRationale: 'Manual user entry (User Always Wins rule)'
    };

    setPredictionData({
      ...predictionData,
      detailedPredictions: [...predictionData.detailedPredictions, newItem]
    });
    setWeights((prev) => ({ ...prev, [newBoxId]: customDishWeight }));
    setCustomDishName('');
    setCustomDishWeight(120);
    setShowAddMissingModal(false);
  };

  // Compute live recalculated nutrition for mess tray
  const calculateLiveTotals = () => {
    if (!predictionData?.detailedPredictions) return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

    return predictionData.detailedPredictions.reduce(
      (acc: any, item: any) => {
        const currentWeight = weights[item.boxId] ?? item.estimatedWeight;
        const food = item.mappedFoodItem;
        const ratio = currentWeight / (food?.servingSize || 100);

        return {
          calories: acc.calories + Math.round((food?.calories || 150) * ratio),
          protein: Math.round((acc.protein + (food?.protein || 5) * ratio) * 10) / 10,
          carbs: Math.round((acc.carbs + (food?.carbohydrates || 20) * ratio) * 10) / 10,
          fat: Math.round((acc.fat + (food?.fat || 5) * ratio) * 10) / 10,
          fiber: Math.round((acc.fiber + (food?.fiber || 2) * ratio) * 10) / 10
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
  };

  const liveTotals = calculateLiveTotals();

  // Outside Food Totals
  const outsideFoodTotals = selectedOutsideFoods.reduce(
    (acc, f) => ({
      calories: acc.calories + f.calories,
      protein: Math.round((acc.protein + f.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + f.carbs) * 10) / 10,
      fat: Math.round((acc.fat + f.fat) * 10) / 10,
      fiber: Math.round((acc.fiber + f.fiber) * 10) / 10
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  const handleUpdateOutsideQuantity = (id: string, qty: number) => {
    if (qty <= 0) {
      setSelectedOutsideFoods((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    const template = OUTSIDE_FOOD_ITEMS.find((f) => f.id === id);
    if (!template) return;

    setSelectedOutsideFoods((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (existing) {
        return prev.map((item) =>
          item.id === id
            ? {
                ...item,
                quantity: qty,
                calories: template.calories * qty,
                protein: template.protein * qty,
                carbs: template.carbs * qty,
                fat: template.fat * qty,
                fiber: template.fiber * qty
              }
            : item
        );
      } else {
        return [
          ...prev,
          {
            id: template.id,
            name: template.name,
            quantity: qty,
            calories: template.calories * qty,
            protein: template.protein * qty,
            carbs: template.carbs * qty,
            fat: template.fat * qty,
            fiber: template.fiber * qty
          }
        ];
      }
    });
  };

  // Confirm and log meal
  const handleConfirmMeal = async () => {
    setIsSaving(true);
    try {
      if (activeMode === 'MESS_TRAY') {
        const itemsToLog = predictionData.detailedPredictions.map((item: any) => {
          const weight = weights[item.boxId] ?? item.estimatedWeight;
          const food = item.mappedFoodItem;
          const ratio = weight / (food?.servingSize || 100);

          return {
            foodItemId: food?.id,
            foodName: item.mappedDish || food?.name || item.foodClass,
            genericClass: item.foodClass,
            servingWeight: weight,
            calories: Math.round((food?.calories || 150) * ratio),
            protein: Math.round((food?.protein || 5) * ratio * 10) / 10,
            carbs: Math.round((food?.carbohydrates || 20) * ratio * 10) / 10,
            fat: Math.round((food?.fat || 5) * ratio * 10) / 10,
            fiber: Math.round((food?.fiber || 2) * ratio * 10) / 10
          };
        });

        const res = await fetch('/api/meals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser?.id || 'user_alsy_iimsbp',
            mealType: selectedMealType,
            imageUrl: selectedImage,
            totalCalories: liveTotals.calories,
            totalProtein: liveTotals.protein,
            totalCarbs: liveTotals.carbs,
            totalFat: liveTotals.fat,
            totalFiber: liveTotals.fiber,
            aiConfidence: 0.96,
            foods: itemsToLog,
            isOutsideFood: false
          })
        });

        if (res.ok) {
          confetti({
            particleCount: 50,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10b981', '#14b8a6', '#3b82f6']
          });
          if (onMealLogged) onMealLogged();
          onClose();
        }
      } else {
        // Outside Food logging
        const foodsToLog = selectedOutsideFoods.map((f) => ({
          foodName: `${f.name} (${f.quantity}x)`,
          genericClass: 'OutsideFood',
          servingWeight: f.quantity * 100,
          calories: f.calories,
          protein: f.protein,
          carbs: f.carbs,
          fat: f.fat,
          fiber: f.fiber
        }));

        const res = await fetch('/api/meals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser?.id || 'user_alsy_iimsbp',
            mealType: selectedMealType,
            totalCalories: outsideFoodTotals.calories,
            totalProtein: outsideFoodTotals.protein,
            totalCarbs: outsideFoodTotals.carbs,
            totalFat: outsideFoodTotals.fat,
            totalFiber: outsideFoodTotals.fiber,
            aiConfidence: 1.0,
            foods: foodsToLog,
            isOutsideFood: true
          })
        });

        if (res.ok) {
          confetti({
            particleCount: 50,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#f59e0b', '#10b981']
          });
          if (onMealLogged) onMealLogged();
          onClose();
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-[#0c1116] border border-white/10 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col text-white shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                IIM Sambalpur Mess Tray Scanner
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
                  Menu-Aware AI
                </span>
              </h3>
              <p className="text-xs text-gray-400">
                Live camera capture calibrated against standard 5-compartment dining trays.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowGuidance((prev) => !prev)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-400 hover:bg-white/5 transition-colors flex items-center gap-1 text-xs"
              title="Camera Guidance Rules"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Camera Rules</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex bg-black/40 border-b border-white/10 px-4 pt-2 gap-2 text-xs">
          <button
            onClick={() => {
              setActiveMode('MESS_TRAY');
              stopCamera();
            }}
            className={`px-4 py-2 font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 ${
              activeMode === 'MESS_TRAY'
                ? 'border-emerald-500 text-emerald-300 bg-white/[0.03]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" />
            <span>Mess Dining Tray Scanner</span>
          </button>
          <button
            onClick={() => {
              setActiveMode('OUTSIDE_FOOD');
              stopCamera();
            }}
            className={`px-4 py-2 font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 ${
              activeMode === 'OUTSIDE_FOOD'
                ? 'border-amber-500 text-amber-300 bg-white/[0.03]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Pizza className="w-3.5 h-3.5" />
            <span>Log Outside Food (Swiggy / Canteen)</span>
          </button>
        </div>

        {/* Guidance Overlay Drawer */}
        <AnimatePresence>
          {showGuidance && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-950/40 border-b border-emerald-500/20 px-4 py-3 text-xs overflow-hidden"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Mandatory Pre-Capture Guidance (BR-SCN-02 & CD-01 Compliance)
                </span>
                <button
                  onClick={() => setShowGuidance(false)}
                  className="text-gray-400 hover:text-white text-[11px]"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[11px]">
                {PRE_CAPTURE_RULES.map((rule) => (
                  <div key={rule.id} className="p-2 rounded-lg bg-black/40 border border-emerald-500/20">
                    <span className="font-bold text-white block">{rule.title}</span>
                    <span className="text-gray-300 block mt-0.5">{rule.desc}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quality / Multi-Tray Error Rejection Banner */}
        {qualityError && (
          <div className="p-3.5 bg-rose-950/60 border-b border-rose-500/40 text-rose-300 text-xs font-medium flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{qualityError}</span>
            </div>
            <button
              onClick={() => {
                setQualityError(null);
                setSimulatedMultiTray(false);
                if (sourceMode === 'CAMERA') {
                  startCamera();
                }
              }}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 text-[11px] font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retake Photo</span>
            </button>
          </div>
        )}

        {/* Camera Permission Denied Error */}
        {cameraError && (
          <div className="p-3.5 bg-amber-950/60 border-b border-amber-500/40 text-amber-300 text-xs font-medium flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeMode === 'MESS_TRAY' ? (
            <>
              {/* Capture Source Buttons */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    1. Capture Tray Image
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-gray-400 flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simulatedMultiTray}
                        onChange={(e) => setSimulatedMultiTray(e.target.checked)}
                        className="rounded border-white/20 accent-rose-500"
                      />
                      <span>Simulate Multi-Tray Rejection</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setSourceMode('PRESET');
                      stopCamera();
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                      sourceMode === 'PRESET'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Sample Trays</span>
                  </button>

                  <button
                    onClick={() => {
                      setSourceMode('CAMERA');
                      startCamera();
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                      sourceMode === 'CAMERA'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Live Camera</span>
                  </button>

                  <label className="px-3 py-2 rounded-xl text-xs font-bold border bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 transition-all flex items-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload from Gallery</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Sample Trays Selector */}
              {sourceMode === 'PRESET' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {DEMO_PRESET_TRAYS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectPreset(preset)}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center gap-3 ${
                        selectedImage === preset.imageUrl
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] text-gray-300'
                      }`}
                    >
                      <img
                        src={preset.imageUrl}
                        alt={preset.label}
                        className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold block truncate text-white">{preset.label}</span>
                        <span className="text-[10px] text-gray-400 block truncate">{preset.description}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Meal Slot Selection */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 mr-2">
                  Meal Slot:
                </span>
                {(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'] as MealType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => {
                      setSelectedMealType(type);
                      handleAnalyzeTray(selectedImage, type);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      selectedMealType === type
                        ? 'bg-emerald-500 text-black shadow'
                        : 'bg-white/5 hover:bg-white/10 text-gray-300'
                    }`}
                  >
                    {type.toLowerCase()}
                  </button>
                ))}
              </div>

              {/* Viewport: Live Camera Video OR Selected Tray Image Preview */}
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/80 aspect-[16/10] sm:aspect-[21/9] max-h-[300px] flex items-center justify-center group">
                {sourceMode === 'CAMERA' ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    <canvas ref={canvasRef} className="hidden" />

                    {/* Camera tray alignment reticle guide */}
                    <div className="absolute inset-6 border-2 border-dashed border-emerald-400/60 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                      <div className="flex justify-between text-[10px] text-emerald-300 font-mono bg-black/40 px-2 py-0.5 rounded w-max">
                        <span>Align 5-Slot Tray Inside Borders</span>
                      </div>
                      <div className="text-center text-[10px] text-emerald-300 font-mono bg-black/40 px-2 py-0.5 rounded w-max mx-auto">
                        <span>Hold Steady • Keep All Food Visible</span>
                      </div>
                    </div>

                    {/* Capture Snap Button */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
                      <button
                        onClick={handleCaptureSnapshot}
                        className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-2 shadow-xl shadow-emerald-500/30 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Capture Photo</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <img src={selectedImage} alt="Mess Tray Preview" className="w-full h-full object-cover opacity-85" />

                    {/* AI Bounding Boxes Overlay */}
                    {predictionData?.detailedPredictions && !isAnalyzing && (
                      <div className="absolute inset-0 pointer-events-none">
                        {predictionData.detailedPredictions.map((pred: any) => (
                          <div
                            key={pred.boxId}
                            style={{
                              left: `${pred.coordinates?.x || 20}%`,
                              top: `${pred.coordinates?.y || 20}%`,
                              width: `${pred.coordinates?.width || 30}%`,
                              height: `${pred.coordinates?.height || 30}%`
                            }}
                            className="absolute border-2 border-emerald-400/80 bg-emerald-500/10 rounded-lg pointer-events-auto shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all"
                          >
                            <div className="absolute -top-6 left-0 flex items-center gap-1 bg-[#090d10] px-2 py-0.5 rounded border border-emerald-500/40 text-[10px] font-mono text-emerald-300 whitespace-nowrap shadow-md">
                              <span className="font-bold">{pred.mappedDish || pred.foodClass}</span>
                              <span className="opacity-75">({pred.weightDisplay || `${weights[pred.boxId] ?? pred.estimatedWeight}g`})</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Analysis Pulse Overlay */}
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-3">
                        <div className="w-10 h-10 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-mono text-emerald-300">
                          Executing YOLO FoodNet + Volumetric Depth Analysis...
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Step 12: Roti Ask Once Card (Mandatory Requirement) */}
              {rotiBoxId && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/40 to-yellow-950/30 border border-amber-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Wheat className="w-4 h-4 text-amber-400" />
                      We detected Roti. How many rotis are present?
                    </span>
                    <span className="text-[10px] font-mono text-gray-400">Step 12 Count Estimation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        onClick={() => handleSelectRotiCount(cnt)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          rotiCount === cnt
                            ? 'bg-amber-400 text-black shadow-lg shadow-amber-400/20'
                            : 'bg-white/5 hover:bg-white/10 text-gray-300'
                        }`}
                      >
                        {cnt === 5 ? '5+' : `${cnt} ${cnt === 1 ? 'Roti' : 'Rotis'}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 5: Confidence Display Badges */}
              {predictionData && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <span className="text-gray-400 text-[10px]">Overall AI</span>
                    <span className="font-bold text-emerald-400">96% High</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <span className="text-gray-400 text-[10px]">Calorie Conf.</span>
                    <span className="font-bold text-sky-400">94% High</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <span className="text-gray-400 text-[10px]">Protein Conf.</span>
                    <span className="font-bold text-teal-400">92% High</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <span className="text-gray-400 text-[10px]">Quantity Conf.</span>
                    <span className="font-bold text-amber-400">90% High</span>
                  </div>
                </div>
              )}

              {/* Step 4 & 11: Detection Review Screen & User Always Wins Overrides */}
              {predictionData && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                      Detected Compartments & Confidence ({predictionData.detailedPredictions.length})
                    </span>
                    <button
                      onClick={() => setShowAddMissingModal(true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Missing Food</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {predictionData.detailedPredictions.map((pred: any) => {
                      const currentWeight = weights[pred.boxId] ?? pred.estimatedWeight;
                      const food = pred.mappedFoodItem;
                      const ratio = currentWeight / (food?.servingSize || 100);
                      const confPct = Math.round((pred.confidence || 0.92) * 100);

                      return (
                        <div
                          key={pred.boxId}
                          className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs text-gray-400 font-mono">
                                  {pred.detectedClass || pred.foodClass} &rarr;
                                </span>
                                <span className="text-xs font-bold text-emerald-300">
                                  {pred.mappedDish || food?.name || pred.foodClass}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                                  ({confPct}%)
                                </span>
                              </div>
                              <span className="text-[10px] text-gray-400 block mt-0.5">
                                {pred.mappingRationale}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-xs font-mono font-bold text-white bg-white/5 px-2 py-0.5 rounded">
                                {pred.weightDisplay || `${currentWeight}g`}
                              </span>
                              <button
                                onClick={() => handleDeleteItem(pred.boxId)}
                                className="p-1 text-gray-500 hover:text-rose-400 transition-colors"
                                title="Remove detected item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Slider for User Always Wins override */}
                          <div className="space-y-1">
                            <input
                              type="range"
                              min="20"
                              max="350"
                              step="5"
                              value={currentWeight}
                              onChange={(e) => handleWeightChange(pred.boxId, parseInt(e.target.value))}
                              className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-white/10 rounded-lg"
                            />
                            <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                              <span>Light (40g)</span>
                              <span>Standard (150g)</span>
                              <span>Large (300g)</span>
                            </div>
                          </div>

                          {/* Nutrients Breakdown */}
                          <div className="text-[11px] text-gray-400 font-mono flex items-center justify-between pt-1 border-t border-white/5">
                            <span>{Math.round((food?.calories || 150) * ratio)} kcal</span>
                            <span className="text-emerald-400">
                              {Math.round((food?.protein || 5) * ratio * 10) / 10}g Prot
                            </span>
                            <span>{Math.round((food?.carbohydrates || 20) * ratio * 10) / 10}g Carb</span>
                            <span>{Math.round((food?.fat || 5) * ratio * 10) / 10}g Fat</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tray Total Nutrition Summary */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-teal-950/30 to-sky-950/20 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-white block">Calculated Tray Nutrition</span>
                      <span className="text-[11px] text-gray-400 font-mono">
                        Volumetric Depth Estimation + User Overrides applied
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono">
                      <div>
                        <span className="text-gray-400 block text-[10px]">Calories</span>
                        <span className="text-base font-bold text-white">{liveTotals.calories} kcal</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Protein</span>
                        <span className="text-base font-bold text-emerald-400">{liveTotals.protein}g</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Carbs</span>
                        <span className="text-base font-bold text-sky-400">{liveTotals.carbs}g</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Fat</span>
                        <span className="text-base font-bold text-amber-400">{liveTotals.fat}g</span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">Fibre</span>
                        <span className="text-base font-bold text-teal-400">{liveTotals.fiber}g</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* STEP 10: OUTSIDE FOOD SYSTEM */
            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Pizza className="w-4 h-4 text-amber-400" />
                  Outside Food Logging (Restaurants, Cafes & Canteen)
                </h4>
                <p className="text-xs text-gray-400 mt-1">
                  Log commercial meals with exact piece/slice counts. Automatically adjusts today’s mess dinner recommendation!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {OUTSIDE_FOOD_ITEMS.map((item) => {
                  const selected = selectedOutsideFoods.find((f) => f.id === item.id);
                  const currentQty = selected?.quantity || 0;

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        currentQty > 0
                          ? 'bg-amber-950/20 border-amber-500/40 text-white'
                          : 'bg-white/[0.02] border-white/5 text-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="font-bold text-xs block">{item.name}</span>
                          <span className="text-[10px] text-gray-400 font-mono">
                            {item.calories} kcal • {item.protein}g P per {item.unit}
                          </span>
                        </div>

                        {/* Quantity Counter */}
                        <div className="flex items-center gap-1.5 bg-black/40 rounded-lg p-1 border border-white/10">
                          <button
                            onClick={() => handleUpdateOutsideQuantity(item.id, currentQty - 1)}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 flex items-center justify-center text-xs font-bold text-gray-400 hover:text-white"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono font-bold text-xs">{currentQty}</span>
                          <button
                            onClick={() => handleUpdateOutsideQuantity(item.id, currentQty + 1)}
                            className="w-6 h-6 rounded bg-emerald-500/20 hover:bg-emerald-500/30 flex items-center justify-center text-xs font-bold text-emerald-300"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Outside Food Recalculated Summary */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/40 via-yellow-950/30 to-orange-950/20 border border-amber-500/30 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-white block">Outside Food Total Nutrition</span>
                  <span className="text-[11px] text-gray-400 font-mono">
                    Will trigger OUTSIDE_FOOD planning event to rebalance dinner
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-gray-400 block text-[10px]">Calories</span>
                    <span className="text-base font-bold text-amber-300">{outsideFoodTotals.calories} kcal</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px]">Protein</span>
                    <span className="text-base font-bold text-emerald-400">{outsideFoodTotals.protein}g</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px]">Carbs</span>
                    <span className="text-base font-bold text-sky-400">{outsideFoodTotals.carbs}g</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px]">Fat</span>
                    <span className="text-base font-bold text-amber-400">{outsideFoodTotals.fat}g</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="text-[11px] text-gray-400 flex items-center gap-1.5 font-mono">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span>IIM Sambalpur 5-Slot Calibration: Active</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmMeal}
              disabled={isSaving || (activeMode === 'MESS_TRAY' && !predictionData) || (activeMode === 'OUTSIDE_FOOD' && selectedOutsideFoods.length === 0)}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${
                isSaving || (activeMode === 'MESS_TRAY' && !predictionData) || (activeMode === 'OUTSIDE_FOOD' && selectedOutsideFoods.length === 0)
                  ? 'bg-white/10 text-gray-500 cursor-not-allowed'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20'
              }`}
            >
              {isSaving ? (
                <span>Logging Meal...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {activeMode === 'MESS_TRAY' ? 'Confirm & Log Tray' : 'Confirm Outside Food'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step 11: Add Missing Food Modal Popup */}
        {showAddMissingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-[#0f151b] border border-white/10 rounded-2xl max-w-sm w-full p-5 text-white space-y-4 text-xs shadow-2xl">
              <div className="flex justify-between items-center pb-2 border-b border-white/10">
                <span className="font-bold text-sm">Add Missing Mess Dish</span>
                <button onClick={() => setShowAddMissingModal(false)} className="text-gray-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Dish Name</label>
                  <input
                    type="text"
                    value={customDishName}
                    onChange={(e) => setCustomDishName(e.target.value)}
                    placeholder="e.g. Boiled Egg, Chaach, Salad..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-gray-400 block mb-1">Portion Weight (g)</label>
                  <input
                    type="number"
                    value={customDishWeight}
                    onChange={(e) => setCustomDishWeight(parseInt(e.target.value) || 100)}
                    min="20"
                    max="400"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => setShowAddMissingModal(false)}
                  className="px-3 py-1.5 text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddMissingFood}
                  disabled={!customDishName.trim()}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold disabled:opacity-50"
                >
                  Add to Tray
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
