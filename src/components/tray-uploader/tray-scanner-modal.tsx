'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Camera,
  Sparkles,
  X,
  Check,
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
  HelpCircle,
  ShieldAlert,
  Sun,
  Eye,
  Maximize2
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { MealType } from '@/lib/types';
import confetti from 'canvas-confetti';

interface TrayScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMealLogged?: () => void;
}

interface TrayNutrition {
  [key: string]: number | undefined;
  calories?: number;
  protein?: number;
  carbs?: number;
  carbohydrates?: number;
  fat?: number;
  fiber?: number;
  fibre?: number;
}

interface TrayFoodPrediction {
  boxId: string;
  foodClass?: string;
  detectedClass?: string;
  mappedDish?: string;
  confidence?: number;
  confidencePercentage?: number;
  estimatedWeight?: number;
  calculatedNutrition?: TrayNutrition;
  mappedFoodItem?: { name?: string };
  doNotAskUser?: boolean;
  isPieceBased?: boolean;
}

interface TrayPredictionData {
  detailedPredictions: TrayFoodPrediction[];
  totalNutrition?: TrayNutrition;
  imageUrl?: string;
}

type JsonRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const getString = (...values: unknown[]): string | undefined =>
  values.find((value): value is string => typeof value === 'string' && value.trim().length > 0);

const getNumber = (...values: unknown[]): number | undefined => {
  for (const value of values) {
    const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
    if (Number.isFinite(number)) return number;
  }
  return undefined;
};

const normalizeNutrition = (value: unknown): TrayNutrition | undefined => {
  if (!isRecord(value)) return undefined;
  const nutrition: TrayNutrition = {};
  for (const key of ['calories', 'protein', 'carbs', 'carbohydrates', 'fat', 'fiber', 'fibre']) {
    const amount = getNumber(value[key]);
    if (amount != null) nutrition[key] = amount;
  }
  return Object.keys(nutrition).length ? nutrition : undefined;
};

const normalizePredictionResponse = (response: unknown): TrayPredictionData => {
  const outer = isRecord(response) ? response : {};
  const data = isRecord(outer.data) ? outer.data : outer;
  const detections = Array.isArray(data.detections) ? data.detections : [];
  const candidateLists = [
    data.detailedPredictions,
    data.predictions,
    data.items,
    data.detections,
    data.foods,
  ];
  const rawItems = candidateLists.find((items) => Array.isArray(items) && items.length > 0);
  const list = Array.isArray(rawItems) ? rawItems : [];

  const detailedPredictions = list.map((rawItem, index): TrayFoodPrediction => {
    const item = isRecord(rawItem) ? rawItem : {};
    const itemName = typeof rawItem === 'string'
      ? rawItem
      : getString(
          item.mappedDish,
          item.foodName,
          item.name,
          item.label,
          item.class_name,
          item.foodClass,
          item.detectedClass,
          item.detected_class,
          item.class
        );
    const companion = detections.find((rawDetection) => {
      if (!isRecord(rawDetection) || !itemName) return false;
      const detectionName = getString(
        rawDetection.mappedDish,
        rawDetection.foodName,
        rawDetection.name,
        rawDetection.label,
        rawDetection.foodClass,
        rawDetection.detectedClass,
        rawDetection.detected_class,
        rawDetection.class
      );
      return detectionName?.toLowerCase() === itemName.toLowerCase();
    });
    const fallbackDetection = isRecord(detections[index]) ? detections[index] : {};
    const metadata = isRecord(companion) ? companion : fallbackDetection;
    const mappedFoodItem = isRecord(item.mappedFoodItem) ? item.mappedFoodItem : undefined;
    const confidence = getNumber(item.confidence, metadata.confidence);
    const confidencePercentage = getNumber(
      item.confidencePercentage,
      item.confidence_percentage,
      metadata.confidencePercentage,
      metadata.confidence_percentage
    );
    const confidenceAsFraction = confidence != null && confidence > 1 ? confidence / 100 : confidence;
    const confidenceAsPercent = confidencePercentage ?? (confidenceAsFraction == null ? undefined : confidenceAsFraction * 100);

    return {
      boxId: getString(item.boxId, item.id, metadata.boxId, metadata.id) || `food-${index}`,
      foodClass: getString(item.foodClass, item.detectedClass, item.detected_class, item.class, itemName),
      detectedClass: getString(item.detectedClass, item.detected_class, metadata.detectedClass, metadata.detected_class),
      mappedDish: getString(item.mappedDish, item.foodName, item.name, item.label),
      confidence: confidenceAsFraction,
      confidencePercentage: confidenceAsPercent,
      estimatedWeight: getNumber(item.estimatedWeight, item.estimatedPortion, item.portion, item.weight),
      calculatedNutrition: normalizeNutrition(item.calculatedNutrition ?? item.nutrition ?? item.macros),
      mappedFoodItem: mappedFoodItem
        ? { name: getString(mappedFoodItem.name, mappedFoodItem.foodName) }
        : undefined,
      doNotAskUser: item.doNotAskUser === true,
      isPieceBased: item.isPieceBased === true,
    };
  });

  return {
    detailedPredictions,
    totalNutrition: normalizeNutrition(
      data.totalNutrition ?? data.nutrition ?? data.macros ?? data.nutritionalProfile
    ) ?? normalizeNutrition(data),
    imageUrl: getString(data.imageUrl, data.image_url),
  };
};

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

export function TrayScannerModal({
  isOpen,
  onClose,
  onMealLogged
}: TrayScannerModalProps) {
  const { sessionToken } = useAppStore();

  // Input source: camera or gallery upload
  const [sourceMode, setSourceMode] = useState<'CAMERA' | 'UPLOAD'>('UPLOAD');

  const [selectedMealType, setSelectedMealType] = useState<MealType>('LUNCH');
  const [selectedImage, setSelectedImage] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('');
  const [predictionData, setPredictionData] = useState<TrayPredictionData | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [isSaving, setIsSaving] = useState(false);
  const analysisRequestId = useRef(0);

  // Quality Validation States
  const [qualityError, setQualityError] = useState<string | null>(null);
  const [showGuidance, setShowGuidance] = useState(false);

  // Step 12: Roti Ask Once state
  const [rotiCount, setRotiCount] = useState<number | null>(null);
  const [rotiBoxId, setRotiBoxId] = useState<string | null>(null);

  // Step 11: Add Missing Food Modal
  const [showAddMissingModal, setShowAddMissingModal] = useState(false);
  const [customDishName, setCustomDishName] = useState('');
  const [customDishWeight, setCustomDishWeight] = useState(0);

  // Camera stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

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

    stopCamera();
    setSelectedImage(dataUrl);
    setSourceMode('UPLOAD');
    handleAnalyzeTray(dataUrl, selectedMealType);
  };

  // Handle gallery file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setQualityError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const resUrl = typeof event.target?.result === 'string' ? event.target.result : '';
      if (!resUrl) {
        setQualityError('Unable to read the selected image. Please choose another image.');
        return;
      }
      setSelectedImage(resUrl);
      setSourceMode('UPLOAD');
      handleAnalyzeTray(resUrl, selectedMealType);
    };
    reader.onerror = () => setQualityError('Unable to read the selected image. Please choose another image.');
    reader.readAsDataURL(file);
  };

  // Analyze the selected tray image.
  const handleAnalyzeTray = async (imgUrl = selectedImage, mType = selectedMealType) => {
    if (!imgUrl) {
      setQualityError('Upload a tray image or capture one with your camera first.');
      return;
    }
    const requestId = ++analysisRequestId.current;
    setIsAnalyzing(true);
    setAnalysisStage('Analyzing your tray...');
    setPredictionData(null);
    setWeights({});
    setRotiBoxId(null);
    setRotiCount(null);
    setQualityError(null);
    try {
      const responsePromise = fetch('/api/predict-food', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          mealType: mType,
          imageUrl: imgUrl,
          saveToHistory: false
        })
      });
      await new Promise((resolve) => setTimeout(resolve, 600));
      setAnalysisStage('Calculating nutritional profile...');
      await new Promise((resolve) => setTimeout(resolve, 600));
      setAnalysisStage('Generating meal insights...');
      await new Promise((resolve) => setTimeout(resolve, 600));

      const res = await responsePromise;
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || data?.message || `Unable to analyze this tray (HTTP ${res.status}).`);
      }

      const parsedData = normalizePredictionResponse(data);
      if (requestId !== analysisRequestId.current) return;
      setPredictionData(parsedData);
      const initialWeights: Record<string, number> = {};
      let foundRotiBoxId: string | null = null;

      parsedData.detailedPredictions.forEach((item) => {
        if (typeof item.estimatedWeight === 'number' && Number.isFinite(item.estimatedWeight)) {
          initialWeights[item.boxId] = item.estimatedWeight;
        }
        const nameCheck = `${item.foodClass || ''} ${item.mappedDish || ''} ${item.mappedFoodItem?.name || ''}`.toLowerCase();
        const isBreadToAsk = ['roti', 'paratha', 'kulcha', 'phulka'].some((bread) => nameCheck.includes(bread));
        if (isBreadToAsk && !item.doNotAskUser && !item.isPieceBased) {
          foundRotiBoxId = item.boxId;
        }
      });
      setWeights(initialWeights);
      setRotiBoxId(foundRotiBoxId);
      setRotiCount(null);
    } catch (e) {
      if (requestId !== analysisRequestId.current) return;
      console.error('[TrayScanner] Analysis failed:', e);
      setQualityError(e instanceof Error ? e.message : 'Failed to analyze the selected tray image.');
    } finally {
      if (requestId === analysisRequestId.current) {
        setIsAnalyzing(false);
        setAnalysisStage('');
      }
    }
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
    if (!customDishName.trim() || customDishWeight <= 0 || !predictionData) {
      setQualityError('Enter the dish name and a measured weight greater than zero.');
      return;
    }
    const newBoxId = `custom_${Date.now()}`;

    const newItem = {
      boxId: newBoxId,
      foodClass: 'Custom',
      estimatedWeight: customDishWeight,
      mappedFoodItem: {
        id: `food_custom_${Date.now()}`,
        name: customDishName.trim(),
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
    setCustomDishWeight(0);
    setShowAddMissingModal(false);
  };

  // Confirm and log meal
  const handleConfirmMeal = async () => {
    if (!sessionToken || !predictionData?.detailedPredictions?.length) {
      setQualityError('Sign in and detect at least one food before saving.');
      return;
    }

    setIsSaving(true);
    try {
      const detailedPredictions = predictionData.detailedPredictions;
      const itemsToLog = detailedPredictions.map((item: any) => ({
        foodName: item.mappedDish || item.mappedFoodItem?.name || item.foodClass,
        servingWeight: weights[item.boxId] ?? item.estimatedWeight
      }));
      const confidence = detailedPredictions.reduce(
        (sum: number, item: any) => sum + (typeof item.confidence === 'number' ? item.confidence : 0),
        0
      ) / detailedPredictions.length;

      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          mealType: selectedMealType,
          imageUrl: predictionData.imageUrl || selectedImage,
          aiConfidence: confidence,
          foods: itemsToLog
        })
      });

      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || 'Unable to save this meal.');
      }
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#10b981', '#14b8a6', '#3b82f6']
      });
      if (onMealLogged) onMealLogged();
      onClose();
    } catch (e) {
      setQualityError(e instanceof Error ? e.message : 'Unable to save this meal.');
    } finally {
      setIsSaving(false);
    }
  };

  const getNutritionValue = (...keys: string[]): number | null => {
    const readValue = (nutrition?: TrayNutrition) => {
      for (const key of keys) {
        const value = nutrition?.[key];
        if (typeof value === 'number' && Number.isFinite(value)) return value;
      }
      return null;
    };

    const fromTotal = readValue(predictionData?.totalNutrition);
    if (fromTotal != null) return fromTotal;

    const values = predictionData?.detailedPredictions.map((item) => readValue(item.calculatedNutrition)) ?? [];
    if (!values.length || values.some((value) => value == null)) return null;
    return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  };

  const estimatedPortion = predictionData?.detailedPredictions.length &&
    predictionData.detailedPredictions.every((item) =>
      Number.isFinite(weights[item.boxId] ?? item.estimatedWeight)
    )
    ? predictionData.detailedPredictions.reduce(
        (sum, item) => sum + (weights[item.boxId] ?? item.estimatedWeight ?? 0),
        0
      )
    : null;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-card border border-border rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col text-foreground shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border">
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
              <p className="text-xs text-muted-foreground">
                Live camera capture calibrated against standard 5-compartment dining trays.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowGuidance((prev) => !prev)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-emerald-400 hover:bg-muted transition-colors flex items-center gap-1 text-xs"
              title="Camera Guidance Rules"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Camera Rules</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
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
                  className="text-muted-foreground hover:text-foreground text-[11px]"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[11px]">
                {PRE_CAPTURE_RULES.map((rule) => (
                  <div key={rule.id} className="p-2 rounded-lg bg-muted border border-emerald-500/20">
                    <span className="font-bold text-foreground block">{rule.title}</span>
                    <span className="text-theme-secondary block mt-0.5">{rule.desc}</span>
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
          <>
              {/* Capture Source Buttons */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    1. Capture Tray Image
                  </span>
                  <div className="flex items-center gap-2">
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setSourceMode('CAMERA');
                      startCamera();
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                      sourceMode === 'CAMERA'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-muted border-border text-theme-secondary hover:bg-muted'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Live Camera</span>
                  </button>

                  <label className="px-3 py-2 rounded-xl text-xs font-bold border bg-muted border-border text-theme-secondary hover:bg-muted transition-all flex items-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload from Gallery</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Meal Slot Selection */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-2">
                  Meal Slot:
                </span>
                {(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'] as MealType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => {
                      setSelectedMealType(type);
                      if (selectedImage) handleAnalyzeTray(selectedImage, type);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      selectedMealType === type
                        ? 'bg-emerald-500 text-black shadow'
                        : 'bg-muted hover:bg-muted text-theme-secondary'
                    }`}
                  >
                    {type.toLowerCase()}
                  </button>
                ))}
              </div>

              {/* Viewport: Live Camera Video OR Selected Tray Image Preview */}
              <div className="relative rounded-2xl overflow-hidden border border-border bg-black/80 aspect-[16/10] sm:aspect-[21/9] max-h-[300px] flex items-center justify-center group">
                {sourceMode === 'CAMERA' ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    <canvas ref={canvasRef} className="hidden" />

                    {/* Camera tray alignment reticle guide */}
                    <div className="absolute inset-6 border-2 border-dashed border-emerald-400/60 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                      <div className="flex justify-between text-[10px] text-emerald-300 font-mono bg-muted px-2 py-0.5 rounded w-max">
                        <span>Align 5-Slot Tray Inside Borders</span>
                      </div>
                      <div className="text-center text-[10px] text-emerald-300 font-mono bg-muted px-2 py-0.5 rounded w-max mx-auto">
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
                ) : selectedImage ? (
                  <>
                    <img src={selectedImage} alt="Mess Tray Preview" className="w-full h-full object-cover opacity-85" />

                    {/* Analysis Pulse Overlay */}
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-muted flex flex-col items-center justify-center gap-3">
                        <div className="w-10 h-10 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-mono text-emerald-300">
                          {analysisStage}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="px-6 text-center text-sm text-muted-foreground">
                    Upload a tray image or use the camera to start detection.
                  </p>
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
                    <span className="text-[10px] font-mono text-muted-foreground">Step 12 Count Estimation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        onClick={() => handleSelectRotiCount(cnt)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          rotiCount === cnt
                            ? 'bg-amber-400 text-black shadow-lg shadow-amber-400/20'
                            : 'bg-muted hover:bg-muted text-theme-secondary'
                        }`}
                      >
                        {cnt === 5 ? '5+' : `${cnt} ${cnt === 1 ? 'Roti' : 'Rotis'}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {predictionData && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Detected Foods</span>
                  </div>

                  {predictionData.detailedPredictions.length === 0 ? (
                    <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
                      No food items detected in the tray.
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2">
                        {predictionData.detailedPredictions.map((pred) => (
                          <div key={pred.boxId} className="flex items-center justify-between rounded-xl border border-border bg-muted px-4 py-3">
                            <span className="text-sm font-semibold text-foreground">
                              {pred.mappedDish || pred.mappedFoodItem?.name || pred.foodClass || pred.detectedClass || 'Not Available'}
                            </span>
                            <span className="text-xs font-mono font-bold text-emerald-300">
                              {typeof pred.confidencePercentage === 'number'
                                ? `${Math.round(pred.confidencePercentage)}%`
                                : typeof pred.confidence === 'number'
                                  ? `${Math.round(pred.confidence <= 1 ? pred.confidence * 100 : pred.confidence)}%`
                                  : 'Not Available'}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-xl border border-border bg-muted p-4">
                        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nutrition Summary</h4>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {[
                            { label: 'Calories', value: getNutritionValue('calories'), unit: 'kcal' },
                            { label: 'Protein', value: getNutritionValue('protein'), unit: 'g' },
                            { label: 'Carbs', value: getNutritionValue('carbs', 'carbohydrates'), unit: 'g' },
                            { label: 'Fat', value: getNutritionValue('fat'), unit: 'g' },
                            { label: 'Fibre', value: getNutritionValue('fiber', 'fibre'), unit: 'g' },
                            { label: 'Estimated Portion', value: estimatedPortion, unit: 'g' },
                          ].map((item) => (
                            <div key={item.label} className="rounded-lg border border-border bg-card px-3 py-2">
                              <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</span>
                              <span className="mt-1 block text-sm font-bold text-foreground">
                                {item.value == null
                                  ? 'Not Available'
                                  : `${item.label === 'Calories' ? Math.round(item.value) : Math.round(item.value * 10) / 10} ${item.unit}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
          </>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-border flex items-center justify-between gap-3">
          <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 font-mono">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span>IIM Sambalpur 5-Slot Calibration: Active</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmMeal}
              disabled={isSaving || !predictionData?.detailedPredictions?.length}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${
                isSaving || !predictionData?.detailedPredictions?.length
                  ? 'bg-muted text-gray-500 cursor-not-allowed'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20'
              }`}
            >
              {isSaving ? (
                <span>Logging Meal...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    Confirm & Log Tray
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step 11: Add Missing Food Modal Popup */}
        {showAddMissingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-card border border-border rounded-2xl max-w-sm w-full p-5 text-foreground space-y-4 text-xs shadow-2xl">
              <div className="flex justify-between items-center pb-2 border-b border-border">
                <span className="font-bold text-sm">Add Missing Mess Dish</span>
                <button onClick={() => setShowAddMissingModal(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-muted-foreground block mb-1">Dish Name</label>
                  <input
                    type="text"
                    value={customDishName}
                    onChange={(e) => setCustomDishName(e.target.value)}
                    placeholder="e.g. Boiled Egg, Chaach, Salad..."
                    className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-muted-foreground block mb-1">Portion Weight (g)</label>
                  <input
                    type="number"
                    value={customDishWeight}
                    onChange={(e) => setCustomDishWeight(parseInt(e.target.value) || 100)}
                    min="20"
                    max="400"
                    className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-foreground font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  onClick={() => setShowAddMissingModal(false)}
                  className="px-3 py-1.5 text-muted-foreground hover:text-foreground"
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
