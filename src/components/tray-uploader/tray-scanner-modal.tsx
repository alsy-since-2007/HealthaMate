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
  [key: string]: number | string | boolean | undefined;
  calories?: number;
  protein?: number;
  carbs?: number;
  carbohydrates?: number;
  fat?: number;
  fiber?: number;
  fibre?: number;
  nutritionSource?: string;
  estimatedValuesUsed?: boolean;
  isEstimated?: boolean;
}

interface TrayFoodPrediction {
  boxId: string;
  foodClass?: string;
  detectedClass?: string;
  genericClass?: string;
  mappedDish?: string;
  detectedLabel?: string;
  matchedMenuItem?: string;
  confidence?: number;
  confidencePercentage?: number;
  quantity?: number;
  estimatedWeight?: number;
  estimatedVolume?: number;
  portionConfidence?: number;
  depthConfidence?: number;
  detectorConfidence?: number;
  calculatedNutrition?: TrayNutrition;
  mappedFoodItem?: {
    id?: string;
    name?: string;
    servingSize?: number;
    calories?: number;
    protein?: number;
    carbohydrates?: number;
    fat?: number;
    fiber?: number;
    nutritionAvailable?: boolean;
    nutritionSource?: string;
    estimatedValuesUsed?: boolean;
    isEstimated?: boolean;
  };
  menuItemId?: string;
  menuMatchFound?: boolean;
  menuContextAvailable?: boolean;
  candidateMenuItems?: Array<{
    id: string;
    name: string;
    category: string;
    correctionCount?: number;
    foodItem?: TrayFoodPrediction['mappedFoodItem'];
  }>;
  requiresMenuChoice?: boolean;
  userConfirmed?: boolean;
  nutritionSource?: string;
  estimatedValuesUsed?: boolean;
  nutritionAvailable?: boolean;
  reviewStatus?: 'pending' | 'confirmed';
  isChoosingMenuItem?: boolean;
  doNotAskUser?: boolean;
  isPieceBased?: boolean;
}

interface TrayPredictionData {
  detailedPredictions: TrayFoodPrediction[];
  totalNutrition?: TrayNutrition;
  imageUrl?: string;
  menuContextAvailable?: boolean;
  menuNotice?: string;
  depthMapOverlay?: string;
  portionEstimation?: {
    depthModelAvailable?: boolean;
    fallbackNotice?: string;
    fallbackReason?: string;
    trayBoundaryConfidence?: number;
    trayBoundaryRefined?: boolean;
  };
}

interface PortionSettings {
  trayLengthCm: number;
  trayWidthCm: number;
  trayDepthCm: number;
  fallbackFillRatio: number;
  densities: Array<{ key: string; label: string; densityGPerCm3: number }>;
}

type JsonRecord = Record<string, unknown>;

const SCANNER_REQUEST_TIMEOUT_MS = 15_000;
const MAX_SCAN_IMAGE_BYTES = 10 * 1024 * 1024;
const SCANNER_ERROR_MESSAGES: Record<string, string> = {
  YOLO_TIMEOUT: 'Food detection timed out.',
  DEPTH_TIMEOUT: 'Depth estimation timed out.',
  SCAN_TIMEOUT: 'Scan exceeded processing limit.',
  BACKEND_UNAVAILABLE: 'Backend unavailable. Please try again in a few moments.',
  YOLO_UNAVAILABLE: 'Backend unavailable. Please try again in a few moments.',
  YOLO_BUSY: 'Backend unavailable. Please try again in a few moments.',
  PROXY_FAILURE: 'Scanner service unavailable.',
  SCAN_FAILED: 'Unable to analyze this tray. Please try again.',
  INVALID_BACKEND_RESPONSE: 'Backend unavailable. Please try again in a few moments.',
  INVALID_IMAGE: 'Invalid image. Please upload a valid image file.',
  IMAGE_TOO_LARGE: 'Image too large. Please use an image under 10 MB.',
};

const dataUrlToBlob = (dataUrl: string): Blob => {
  const [header, encoded] = dataUrl.split(',', 2);
  if (!header?.startsWith('data:image/') || !encoded) {
    throw new Error(SCANNER_ERROR_MESSAGES.INVALID_IMAGE);
  }
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const mimeType = header.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/)?.[1];
  if (!mimeType) throw new Error(SCANNER_ERROR_MESSAGES.INVALID_IMAGE);
  return new Blob([bytes], { type: mimeType });
};

const compressTrayImage = async (source: Blob): Promise<Blob> => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source);
  } catch {
    throw new Error(SCANNER_ERROR_MESSAGES.INVALID_IMAGE);
  }

  try {
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to prepare the tray image.');
    context.drawImage(bitmap, 0, 0, width, height);

    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob
          ? resolve(blob)
          : reject(new Error('Unable to compress the tray image.')),
        'image/jpeg',
        0.75
      );
    });
    if (compressed.size > MAX_SCAN_IMAGE_BYTES) {
      throw new Error(SCANNER_ERROR_MESSAGES.IMAGE_TOO_LARGE);
    }
    console.info('[TrayScanner] Image compressed:', {
      originalBytes: source.size,
      compressedBytes: compressed.size,
      width,
      height,
      mimeType: compressed.type,
    });
    return compressed;
  } finally {
    bitmap.close();
  }
};

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error(SCANNER_ERROR_MESSAGES.INVALID_IMAGE));
    reader.onerror = () => reject(new Error(SCANNER_ERROR_MESSAGES.INVALID_IMAGE));
    reader.readAsDataURL(blob);
  });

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

const safeRound = (value: number | null | undefined, digits = 0): number | undefined => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

const normalizeNutrition = (value: unknown): TrayNutrition | undefined => {
  if (!isRecord(value)) return undefined;
  const nutrition: TrayNutrition = {};
  for (const key of ['calories', 'protein', 'carbs', 'carbohydrates', 'fat', 'fiber', 'fibre']) {
    const amount = getNumber(value[key]);
    if (amount != null) nutrition[key] = amount;
  }
  if (typeof value.nutritionSource === 'string') nutrition.nutritionSource = value.nutritionSource;
  if (typeof value.estimatedValuesUsed === 'boolean') nutrition.estimatedValuesUsed = value.estimatedValuesUsed;
  if (typeof value.isEstimated === 'boolean') nutrition.isEstimated = value.isEstimated;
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
    const rawCandidates = Array.isArray(item.candidateMenuItems) ? item.candidateMenuItems : [];
    const confidence = getNumber(item.confidence, metadata.confidence);
    const rawConfidencePercentage = getNumber(
      item.confidencePercentage,
      item.confidence_percentage,
      metadata.confidencePercentage,
      metadata.confidence_percentage
    );
    const confidenceAsFraction = confidence != null && confidence > 1 ? confidence / 100 : confidence;
    const confidenceAsPercent = rawConfidencePercentage == null
      ? (confidenceAsFraction == null ? undefined : confidenceAsFraction * 100)
      : rawConfidencePercentage <= 1
        ? rawConfidencePercentage * 100
        : rawConfidencePercentage;

    return {
      boxId: getString(item.boxId, item.id, metadata.boxId, metadata.id) || `food-${index}`,
      foodClass: getString(item.foodClass, item.detectedClass, item.detected_class, item.class, itemName),
      detectedClass: getString(item.detectedClass, item.detected_class, metadata.detectedClass, metadata.detected_class),
      genericClass: getString(item.genericClass, item.generic_class),
      detectedLabel: getString(item.detectedLabel, item.genericClass, item.generic_class, item.foodClass),
      matchedMenuItem: getString(item.matchedMenuItem),
      mappedDish: getString(item.mappedDish, item.foodName, item.name, item.label),
      confidence: confidenceAsFraction,
      confidencePercentage: confidenceAsPercent,
      quantity: getNumber(item.quantity, item.pieceCount, item.detectedCount),
      estimatedWeight: getNumber(item.estimatedWeight, item.estimatedPortion, item.portion, item.weight),
      estimatedVolume: getNumber(item.estimatedVolume, item.volumeCm3, item.volume_cm3),
      portionConfidence: getNumber(item.portionConfidence, item.portion_confidence),
      depthConfidence: getNumber(item.depthConfidence, item.depth_confidence),
      detectorConfidence: getNumber(item.detectorConfidence, item.detector_confidence),
      calculatedNutrition: normalizeNutrition(item.calculatedNutrition ?? item.nutrition ?? item.macros),
      mappedFoodItem: mappedFoodItem
        ? {
            id: getString(mappedFoodItem.id),
            name: getString(mappedFoodItem.name, mappedFoodItem.foodName),
            servingSize: getNumber(mappedFoodItem.servingSize, mappedFoodItem.serving_size),
            calories: getNumber(mappedFoodItem.calories),
            protein: getNumber(mappedFoodItem.protein),
            carbohydrates: getNumber(mappedFoodItem.carbohydrates),
            fat: getNumber(mappedFoodItem.fat),
            fiber: getNumber(mappedFoodItem.fiber),
            nutritionAvailable: mappedFoodItem.nutritionAvailable !== false,
            nutritionSource: getString(mappedFoodItem.nutritionSource),
            estimatedValuesUsed: mappedFoodItem.estimatedValuesUsed === true,
            isEstimated: mappedFoodItem.isEstimated === true,
          }
        : undefined,
      menuItemId: getString(item.menuItemId, item.menu_item_id),
      menuMatchFound: item.menuMatchFound === true,
      menuContextAvailable: item.menuContextAvailable === true,
      requiresMenuChoice: item.requiresMenuChoice === true,
      candidateMenuItems: rawCandidates.flatMap((rawCandidate) => {
        if (!isRecord(rawCandidate)) return [];
        const food = isRecord(rawCandidate.foodItem) ? rawCandidate.foodItem : undefined;
        const id = getString(rawCandidate.id);
        const name = getString(rawCandidate.name);
        if (!id || !name) return [];
        return [{
          id,
          name,
          category: getString(rawCandidate.category) || 'Food',
          correctionCount: getNumber(rawCandidate.correctionCount),
          foodItem: food
            ? {
                id: getString(food.id),
                name: getString(food.name),
                servingSize: getNumber(food.servingSize),
                calories: getNumber(food.calories),
                protein: getNumber(food.protein),
                carbohydrates: getNumber(food.carbohydrates),
                fat: getNumber(food.fat),
                fiber: getNumber(food.fiber),
                nutritionAvailable: food.nutritionAvailable !== false,
                nutritionSource: getString(food.nutritionSource),
                estimatedValuesUsed: food.estimatedValuesUsed === true,
                isEstimated: food.isEstimated === true,
              }
            : undefined,
        }];
      }),
      nutritionAvailable: item.nutritionAvailable === false ? false : true,
      reviewStatus:
        item.menuContextAvailable === true &&
        (item.menuMatchFound !== true || (confidenceAsPercent != null && confidenceAsPercent < 75))
          ? 'pending'
          : undefined,
      isChoosingMenuItem: item.requiresMenuChoice === true,
      userConfirmed: item.userConfirmed === true,
      nutritionSource: getString(item.nutritionSource),
      estimatedValuesUsed: item.estimatedValuesUsed === true,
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
    menuContextAvailable: typeof data.menuContextAvailable === 'boolean'
      ? data.menuContextAvailable
      : undefined,
    menuNotice: getString(data.menuNotice),
    depthMapOverlay: getString(data.debugDepthMapOverlay),
    portionEstimation: isRecord(data.portionEstimation)
      ? {
          depthModelAvailable: data.portionEstimation.depthModelAvailable === true,
          fallbackNotice: getString(data.portionEstimation.fallbackNotice),
          fallbackReason: getString(data.portionEstimation.fallbackReason),
          trayBoundaryConfidence: getNumber(data.portionEstimation.trayBoundaryConfidence),
          trayBoundaryRefined: data.portionEstimation.trayBoundaryRefined === true,
        }
      : undefined,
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
  const { sessionToken, currentUser } = useAppStore();
  const isPortionAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'MESS_MANAGER';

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
  const [portionDebugMode, setPortionDebugMode] = useState(false);
  const [portionSettings, setPortionSettings] = useState<PortionSettings | null>(null);
  const [portionSettingsOpen, setPortionSettingsOpen] = useState(false);
  const [portionSettingsSaving, setPortionSettingsSaving] = useState(false);
  const [portionSettingsError, setPortionSettingsError] = useState<string | null>(null);
  const [newDensityLabel, setNewDensityLabel] = useState('');
  const [newDensityValue, setNewDensityValue] = useState('');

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

  useEffect(() => {
    if (!isOpen || !isPortionAdmin || !sessionToken) return;
    let active = true;
    fetch('/api/detect/portion-settings', {
      headers: { Authorization: `Bearer ${sessionToken}` },
      cache: 'no-store',
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok || body?.success === false) {
          throw new Error(body?.error || 'Unable to load portion settings.');
        }
        return body.data;
      })
      .then((settings: unknown) => {
        if (!active || !isRecord(settings)) return;
        const densities = Array.isArray(settings.densities)
          ? settings.densities.flatMap((entry) => {
              if (!isRecord(entry)) return [];
              const key = getString(entry.key);
              const label = getString(entry.label);
              const density = getNumber(entry.densityGPerCm3);
              return key && label && density != null
                ? [{ key, label, densityGPerCm3: density }]
                : [];
            })
          : [];
        setPortionSettings({
          trayLengthCm: getNumber(settings.trayLengthCm) ?? 35,
          trayWidthCm: getNumber(settings.trayWidthCm) ?? 25,
          trayDepthCm: getNumber(settings.trayDepthCm) ?? 3.2,
          fallbackFillRatio: getNumber(settings.fallbackFillRatio) ?? 0.25,
          densities,
        });
      })
      .catch((error: unknown) => {
        if (active) {
          setPortionSettingsError(
            error instanceof Error ? error.message : 'Unable to load portion settings.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, isPortionAdmin, sessionToken]);

  const savePortionSettings = async () => {
    if (!portionSettings || !sessionToken) return;
    setPortionSettingsSaving(true);
    setPortionSettingsError(null);
    try {
      const response = await fetch('/api/detect/portion-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(portionSettings),
      });
      const body = await response.json();
      if (!response.ok || body?.success === false) {
        throw new Error(body?.error || 'Unable to save portion settings.');
      }
      setPortionSettings(body.data);
    } catch (error) {
      setPortionSettingsError(
        error instanceof Error ? error.message : 'Unable to save portion settings.'
      );
    } finally {
      setPortionSettingsSaving(false);
    }
  };

  const addCustomDensity = () => {
    if (!portionSettings || !newDensityLabel.trim()) return;
    const key = newDensityLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const density = Number(newDensityValue);
    if (!Number.isFinite(density) || density < 0.1 || density > 2.5) {
      setPortionSettingsError('Custom density must be between 0.1 and 2.5 g/cm3.');
      return;
    }
    if (portionSettings.densities.some((entry) => entry.key === key)) {
      setPortionSettingsError('A density entry with that label already exists.');
      return;
    }
    setPortionSettings({
      ...portionSettings,
      densities: [
        ...portionSettings.densities,
        { key, label: newDensityLabel.trim(), densityGPerCm3: density },
      ],
    });
    setNewDensityLabel('');
    setNewDensityValue('');
    setPortionSettingsError(null);
  };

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
    setSourceMode('UPLOAD');
    handleAnalyzeTray(dataUrl, selectedMealType);
  };

  // Handle gallery file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setQualityError(SCANNER_ERROR_MESSAGES.INVALID_IMAGE);
      e.target.value = '';
      return;
    }
    setQualityError(null);
    setSourceMode('UPLOAD');
    handleAnalyzeTray(file, selectedMealType);
  };

  // Analyze the selected tray image.
  const handleAnalyzeTray = async (
    image: string | Blob = selectedImage,
    mType = selectedMealType
  ) => {
    if (!image || (typeof image === 'string' && !image.startsWith('data:image/'))) {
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
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => controller.abort(),
      SCANNER_REQUEST_TIMEOUT_MS
    );
    try {
      const sourceBlob = typeof image === 'string' ? dataUrlToBlob(image) : image;
      const compressedImage = await compressTrayImage(sourceBlob);
      const previewUrl = await blobToDataUrl(compressedImage);
      if (requestId !== analysisRequestId.current) return;
      setSelectedImage(previewUrl);

      const formData = new FormData();
      const scanRequestId = crypto.randomUUID();
      formData.append('image', compressedImage, 'tray-scan.jpg');
      formData.append('mealType', mType);
      formData.append('saveToHistory', 'false');
      formData.append('debugMode', String(isPortionAdmin && portionDebugMode));
      formData.append('requestId', scanRequestId);

      const fetchScan = async () => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const attemptStarted = performance.now();
          try {
            const response = await fetch('/api/predict-food', {
              method: 'POST',
              headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
              body: formData,
              signal: controller.signal,
            });
            console.info('[TrayScanner] Scan request completed:', {
              attempt: attempt + 1,
              status: response.status,
              durationMs: Math.round(performance.now() - attemptStarted),
            });
            return response;
          } catch (error) {
            console.error('[TrayScanner] Scan request network exception:', {
              attempt: attempt + 1,
              durationMs: Math.round(performance.now() - attemptStarted),
              error,
            });
            if (
              attempt === 0 &&
              !controller.signal.aborted &&
              error instanceof TypeError
            ) {
              console.warn('[TrayScanner] Network request failed; retrying once:', error);
              continue;
            }
            throw error;
          }
        }
        throw new Error(SCANNER_ERROR_MESSAGES.BACKEND_UNAVAILABLE);
      };
      const responsePromise = fetchScan().then(
        (response) => ({ response }),
        (error: unknown) => ({ error })
      );
      await new Promise((resolve) => setTimeout(resolve, 600));
      setAnalysisStage('Calculating nutritional profile...');
      await new Promise((resolve) => setTimeout(resolve, 600));
      setAnalysisStage('Generating meal insights...');
      await new Promise((resolve) => setTimeout(resolve, 600));

      const fetchResult = await responsePromise;
      if ('error' in fetchResult) throw fetchResult.error;
      const res = fetchResult.response;
      const responseBody = await res.text();
      let data: unknown = null;
      try {
        data = responseBody ? JSON.parse(responseBody) : null;
      } catch (error) {
        console.error('[TrayScanner] Invalid JSON response:', {
          status: res.status,
          body: responseBody.slice(0, 1000),
          error,
        });
        if (res.status === 413) {
          throw new Error(SCANNER_ERROR_MESSAGES.IMAGE_TOO_LARGE);
        }
        if (res.status >= 500) {
          throw new Error(SCANNER_ERROR_MESSAGES.BACKEND_UNAVAILABLE);
        }
        throw new Error(SCANNER_ERROR_MESSAGES.BACKEND_UNAVAILABLE);
      }
      const responseRecord = isRecord(data) ? data : {};
      const errorCode = getString(responseRecord.error);
      console.info('[TrayScanner] Scan response received:', {
        status: res.status,
        body: responseBody.slice(0, 1000),
      });
      if (!res.ok || responseRecord.success === false) {
        const message = getString(responseRecord.message, responseRecord.error);
        const safeUpstreamMessage = message && !/failed to fetch|application failed to respond/i.test(message)
          ? message
          : undefined;
        throw new Error(
          res.status === 413
            ? SCANNER_ERROR_MESSAGES.IMAGE_TOO_LARGE
            :
          (errorCode && SCANNER_ERROR_MESSAGES[errorCode]) ||
          (res.status >= 500
            ? SCANNER_ERROR_MESSAGES.BACKEND_UNAVAILABLE
            : undefined) ||
          safeUpstreamMessage ||
          `Unable to analyze this tray (HTTP ${res.status}).`
        );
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
      const timedOut = e instanceof Error && e.name === 'AbortError';
      console.error(
        timedOut ? '[TrayScanner] Scan request timed out:' : '[TrayScanner] Scan request failed:',
        e
      );
      setQualityError(
        timedOut
          ? SCANNER_ERROR_MESSAGES.SCAN_TIMEOUT
          : e instanceof Error
            ? e instanceof TypeError ||
              e.message === 'Failed to fetch' ||
              e.message === 'fetch failed'
              ? SCANNER_ERROR_MESSAGES.BACKEND_UNAVAILABLE
              : e.message
            : 'Failed to analyze the selected tray image.'
      );
    } finally {
      window.clearTimeout(timeout);
      if (requestId === analysisRequestId.current) {
        setIsAnalyzing(false);
        setAnalysisStage('');
      }
    }
  };

  const handleWeightChange = (boxId: string, newWeight: number) => {
    setWeights((prev) => ({ ...prev, [boxId]: newWeight }));
  };

  const markPredictionReviewed = (boxId: string) => {
    setPredictionData((current) => current && ({
      ...current,
      detailedPredictions: current.detailedPredictions.map((item) =>
        item.boxId === boxId
          ? { ...item, reviewStatus: 'confirmed', isChoosingMenuItem: false, userConfirmed: true }
          : item
      ),
    }));
  };

  const handleUseDetectedItem = (boxId: string) => {
    markPredictionReviewed(boxId);
  };

  const handleChooseMenuItem = (boxId: string, menuItemId: string) => {
    if (!predictionData) return;
    const prediction = predictionData.detailedPredictions.find((item) => item.boxId === boxId);
    const candidate = prediction?.candidateMenuItems?.find((item) => item.id === menuItemId);
    if (!prediction || !candidate) return;

    const food = candidate.foodItem;
    const servingSize = food?.servingSize && food.servingSize > 0 ? food.servingSize : 100;
    const weight = weights[boxId] ?? prediction.estimatedWeight ?? servingSize;
    const hasNutrition = food?.nutritionAvailable !== false &&
      [food?.calories, food?.protein, food?.carbohydrates, food?.fat, food?.fiber]
        .every((value) => typeof value === 'number' && Number.isFinite(value));
    const calculatedNutrition = hasNutrition && food
      ? {
          calories: (food.calories ?? 0) * weight / servingSize,
          protein: (food.protein ?? 0) * weight / servingSize,
          carbs: (food.carbohydrates ?? 0) * weight / servingSize,
          fat: (food.fat ?? 0) * weight / servingSize,
          fiber: (food.fiber ?? 0) * weight / servingSize,
        }
      : undefined;

    setPredictionData({
      ...predictionData,
      detailedPredictions: predictionData.detailedPredictions.map((item) =>
        item.boxId === boxId
          ? {
              ...item,
              mappedDish: candidate.name,
              mappedFoodItem: food ? { ...food, name: candidate.name } : { name: candidate.name },
              menuItemId: candidate.id,
              menuMatchFound: true,
              nutritionAvailable: hasNutrition,
              calculatedNutrition,
              reviewStatus: 'confirmed',
              isChoosingMenuItem: false,
              requiresMenuChoice: false,
              userConfirmed: true,
              nutritionSource: food?.isEstimated ? 'estimated' : 'menu_item',
              estimatedValuesUsed: food?.estimatedValuesUsed === true || food?.isEstimated === true,
            }
          : item
      ),
    });
  };

  const handleChangePredictionItem = (boxId: string) => {
    setPredictionData((current) => current && ({
      ...current,
      detailedPredictions: current.detailedPredictions.map((item) =>
        item.boxId === boxId ? { ...item, isChoosingMenuItem: true } : item
      ),
    }));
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
    const updated = predictionData.detailedPredictions.filter((prediction) => prediction.boxId !== boxId);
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
      const itemsToLog = detailedPredictions.map((item) => ({
        foodName: item.mappedDish || item.mappedFoodItem?.name || item.foodClass,
        servingWeight: weights[item.boxId] ?? item.estimatedWeight,
        pieceCount: item.quantity,
        menuItemId: item.menuItemId,
        genericClass: item.genericClass || item.detectedClass || item.foodClass,
        userConfirmed: true,
        confidence: item.confidence,
      }));
      const confidence = detailedPredictions.reduce(
        (sum: number, item) => sum + (typeof item.confidence === 'number' ? item.confidence : 0),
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

    const values = predictionData?.detailedPredictions.map((item) => {
      const food = item.mappedFoodItem;
      if (food && food.nutritionAvailable !== false &&
          [food?.calories, food?.protein, food?.carbohydrates, food?.fat, food?.fiber]
            .every((value) => typeof value === 'number' && Number.isFinite(value))) {
        const servingSize = food.servingSize && food.servingSize > 0 ? food.servingSize : 100;
        const weight = weights[item.boxId] ?? item.estimatedWeight ?? servingSize;
        const macroValues: Record<string, number | undefined> = {
          calories: food.calories,
          protein: food.protein,
          carbs: food.carbohydrates,
          carbohydrates: food.carbohydrates,
          fat: food.fat,
          fiber: food.fiber,
          fibre: food.fiber,
        };
        const amount = macroValues[keys[0]];
        return typeof amount === 'number' ? amount * weight / servingSize : null;
      }
      return item.nutritionAvailable === false ? null : readValue(item.calculatedNutrition);
    }) ?? [];
    if (!values.length || values.some((value) => value == null)) return null;
    return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  };

  const hasUnreviewedDetections = Boolean(predictionData?.detailedPredictions.some((item) =>
    item.reviewStatus === 'pending'
  ));
  const estimatedValuesUsed = predictionData?.totalNutrition?.estimatedValuesUsed === true ||
    Boolean(predictionData?.detailedPredictions.some((item) =>
      item.estimatedValuesUsed ||
      item.nutritionSource === 'estimated' ||
      item.calculatedNutrition?.isEstimated === true
    ));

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

              {isPortionAdmin && (
                <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-950/10 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={portionDebugMode}
                        onChange={(event) => setPortionDebugMode(event.target.checked)}
                        className="accent-emerald-500"
                      />
                      Show portion debug overlay
                    </label>
                    <button
                      type="button"
                      onClick={() => setPortionSettingsOpen((open) => !open)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:bg-muted"
                    >
                      {portionSettingsOpen ? 'Hide calibration settings' : 'Portion calibration settings'}
                    </button>
                  </div>
                  {portionSettingsOpen && (
                    portionSettings ? (
                      <div className="space-y-3 border-t border-border pt-3">
                        <p className="text-[11px] text-muted-foreground">
                          Uses the full image as the tray area. A detected tray boundary refines this only above 90% confidence.
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {([
                            ['trayLengthCm', 'Tray length (cm)'],
                            ['trayWidthCm', 'Tray width (cm)'],
                            ['trayDepthCm', 'Tray depth (cm)'],
                            ['fallbackFillRatio', 'Fallback fill ratio'],
                          ] as const).map(([field, label]) => (
                            <label key={field} className="text-[10px] text-muted-foreground">
                              {label}
                              <input
                                type="number"
                                min={field === 'fallbackFillRatio' ? '0.01' : '0.5'}
                                step={field === 'fallbackFillRatio' ? '0.01' : '0.1'}
                                value={portionSettings[field]}
                                onChange={(event) => setPortionSettings((current) => current && ({
                                  ...current,
                                  [field]: Number(event.target.value),
                                }))}
                                className="mt-1 w-full rounded border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                              />
                            </label>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {portionSettings.densities.map((density, index) => (
                            <label key={density.key} className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span>{density.label} (g/cm3)</span>
                              <input
                                type="number"
                                min="0.1"
                                max="2.5"
                                step="0.01"
                                value={density.densityGPerCm3}
                                onChange={(event) => setPortionSettings((current) => current && ({
                                  ...current,
                                  densities: current.densities.map((item, itemIndex) => itemIndex === index
                                    ? { ...item, densityGPerCm3: Number(event.target.value) }
                                    : item),
                                }))}
                                className="w-24 rounded border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                              />
                            </label>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="min-w-36 flex-1 text-[10px] text-muted-foreground">
                            Custom food density
                            <input
                              value={newDensityLabel}
                              onChange={(event) => setNewDensityLabel(event.target.value)}
                              placeholder="e.g. idli"
                              className="mt-1 w-full rounded border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                            />
                          </label>
                          <label className="text-[10px] text-muted-foreground">
                            g/cm3
                            <input
                              type="number"
                              min="0.1"
                              max="2.5"
                              step="0.01"
                              value={newDensityValue}
                              onChange={(event) => setNewDensityValue(event.target.value)}
                              className="mt-1 w-24 rounded border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={addCustomDensity}
                            className="rounded border border-border px-2.5 py-1.5 text-xs text-foreground"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={savePortionSettings}
                            disabled={portionSettingsSaving}
                            className="rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
                          >
                            {portionSettingsSaving ? 'Saving…' : 'Save settings'}
                          </button>
                        </div>
                        {portionSettingsError && (
                          <p role="alert" className="text-xs text-rose-300">{portionSettingsError}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {portionSettingsError || 'Loading portion calibration settings…'}
                      </p>
                    )
                  )}
                </section>
              )}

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
                  {predictionData.menuContextAvailable === false && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
                      {predictionData.menuNotice || 'No active menu found. Using generic food recognition.'}
                    </p>
                  )}
                  {predictionData.portionEstimation?.fallbackNotice && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
                      {predictionData.portionEstimation.fallbackNotice}
                    </p>
                  )}
                  {isPortionAdmin && portionDebugMode && predictionData.depthMapOverlay && (
                    <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-muted p-3">
                      <p className="text-xs font-semibold text-emerald-200">Depth Map Overlay and Detection Boundaries</p>
                      <img
                        src={predictionData.depthMapOverlay}
                        alt="Depth map overlay with food detection boundaries"
                        className="max-h-72 w-full rounded-lg object-contain"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Tray boundary: {predictionData.portionEstimation?.trayBoundaryRefined
                        ? `${safeRound((predictionData.portionEstimation.trayBoundaryConfidence ?? 0) * 100) ?? 0}% confidence`
                          : 'not refined; full image used'}
                      </p>
                    </div>
                  )}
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
                        {predictionData.detailedPredictions.map((pred) => {
                          const confidence = pred.confidencePercentage ??
                            (typeof pred.confidence === 'number'
                              ? (pred.confidence <= 1 ? pred.confidence * 100 : pred.confidence)
                              : null);
                          const isAmbiguousMatch = pred.menuContextAvailable && pred.requiresMenuChoice;
                          const isUnknownMenuItem = pred.menuContextAvailable &&
                            !pred.menuMatchFound &&
                            !pred.requiresMenuChoice;
                          const isLowConfidence = confidence != null && confidence < 75 && !pred.doNotAskUser;
                          const detectedName = pred.foodClass || pred.detectedClass || pred.mappedDish || 'Food';
                          const currentWeight = weights[pred.boxId] ?? pred.estimatedWeight;
                          return (
                            <div key={pred.boxId} className="rounded-xl border border-border bg-muted px-4 py-3 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-foreground">
                                  {pred.mappedDish || pred.mappedFoodItem?.name || detectedName}
                                  {pred.quantity != null && (
                                    <span className="ml-2 text-xs font-medium text-theme-secondary">
                                      Quantity: {pred.quantity}
                                    </span>
                                  )}
                                </span>
                                <span className={`text-xs font-mono font-bold ${isLowConfidence ? 'text-amber-300' : 'text-emerald-300'}`}>
                                  {confidence == null ? 'Not Available' : `${safeRound(confidence) ?? 'Not Available'}%`}
                                </span>
                              </div>
                              <p className="text-[11px] text-theme-secondary">
                                Estimated Weight: {typeof currentWeight === 'number' && Number.isFinite(currentWeight)
                                  ? `${safeRound(currentWeight) ?? 'Not Available'} g`
                                  : 'Not Available'}
                                {' · '}Portion Confidence: {pred.portionConfidence == null
                                  ? 'Not Available'
                                  : `${safeRound(pred.portionConfidence * 100) ?? 'Not Available'}%`}
                              </p>
                              {isPortionAdmin && portionDebugMode && (
                                <p className="text-[10px] text-muted-foreground">
                                  Depth: {pred.depthConfidence == null ? 'Not Available' : `${safeRound(pred.depthConfidence * 100) ?? 'Not Available'}%`}
                                  {' · '}Volume: {pred.estimatedVolume == null ? 'Not Available' : `${safeRound(pred.estimatedVolume, 1) ?? 'Not Available'} cm3`}
                                  {' · '}Detector: {pred.detectorConfidence == null ? 'Not Available' : `${safeRound(pred.detectorConfidence * 100) ?? 'Not Available'}%`}
                                </p>
                              )}

                              {pred.reviewStatus === 'pending' && isUnknownMenuItem && (
                                <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 space-y-2">
                                  <p className="text-xs text-amber-200">
                                    {detectedName} detected. This item is not part of today&apos;s menu.
                                    {isLowConfidence ? ' The confidence is also below 75%.' : ''}
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      onClick={() => handleUseDetectedItem(pred.boxId)}
                                      className="rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-black"
                                    >
                                      Use {detectedName}
                                    </button>
                                    <button
                                      onClick={() => handleChangePredictionItem(pred.boxId)}
                                      disabled={!pred.candidateMenuItems?.length}
                                      className="rounded-md border border-border px-2.5 py-1 text-[11px] disabled:opacity-50"
                                    >
                                      Select Menu Item
                                    </button>
                                    <button
                                      onClick={() => handleDeleteItem(pred.boxId)}
                                      className="rounded-md border border-border px-2.5 py-1 text-[11px]"
                                    >
                                      Ignore Detection
                                    </button>
                                  </div>
                                </div>
                              )}

                              {pred.reviewStatus === 'pending' && isAmbiguousMatch && (
                                <fieldset className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 space-y-2">
                                  <legend className="px-1 text-xs text-amber-200">
                                    Choose the detected item from today&apos;s menu
                                  </legend>
                                  {pred.candidateMenuItems?.map((candidate) => (
                                    <label
                                      key={candidate.id}
                                      className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 text-xs"
                                    >
                                      <span className="flex items-center gap-2">
                                        <input
                                          type="radio"
                                          name={`menu-choice-${pred.boxId}`}
                                          value={candidate.id}
                                          onChange={() => handleChooseMenuItem(pred.boxId, candidate.id)}
                                          className="accent-emerald-500"
                                        />
                                        {candidate.name}
                                      </span>
                                      {(candidate.correctionCount || 0) > 0 && (
                                        <span className="text-[10px] text-emerald-300">
                                          {candidate.correctionCount} confirmed matches
                                        </span>
                                      )}
                                    </label>
                                  ))}
                                </fieldset>
                              )}

                              {pred.reviewStatus === 'pending' && !isUnknownMenuItem && isLowConfidence && (
                                <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 space-y-2">
                                  <p className="text-xs text-amber-200">
                                    Low confidence detection. Detected: {pred.mappedDish || detectedName} ({safeRound(confidence) ?? 'Not Available'}%). Please confirm.
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      onClick={() => markPredictionReviewed(pred.boxId)}
                                      className="rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-black"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      onClick={() => handleChangePredictionItem(pred.boxId)}
                                      disabled={!pred.candidateMenuItems?.length}
                                      className="rounded-md border border-border px-2.5 py-1 text-[11px] disabled:opacity-50"
                                    >
                                      Change Item
                                    </button>
                                    <button
                                      onClick={() => handleDeleteItem(pred.boxId)}
                                      className="rounded-md border border-border px-2.5 py-1 text-[11px]"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              )}

                              {pred.isChoosingMenuItem && !isAmbiguousMatch && (
                                <select
                                  value=""
                                  onChange={(event) => handleChooseMenuItem(pred.boxId, event.target.value)}
                                  className="w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
                                >
                                  <option value="" disabled>Choose an item from today&apos;s menu</option>
                                  {pred.candidateMenuItems?.map((candidate) => (
                                    <option key={candidate.id} value={candidate.id}>
                                      {candidate.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="rounded-xl border border-border bg-muted p-4">
                        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nutrition Summary</h4>
                        {estimatedValuesUsed && (
                          <p className="mb-3 text-xs text-amber-300">Estimated values used where menu-item nutrition was unavailable.</p>
                        )}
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
                                  : `${safeRound(item.value, item.label === 'Calories' ? 0 : 1) ?? 'Not Available'} ${item.unit}`}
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
              disabled={isSaving || !predictionData?.detailedPredictions?.length || hasUnreviewedDetections}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${
                isSaving || !predictionData?.detailedPredictions?.length || hasUnreviewedDetections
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
