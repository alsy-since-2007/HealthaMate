import api from './api';

const DETECTION_TIMEOUT_MS = 15_000;

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

export interface FoodDetection {
  boxId: string;
  detectedClass: string;
  foodClass: string;
  confidence: number;
  confidencePercentage: number;
  boundingBox: BoundingBox;
  coordinates: BoundingBox;
  compartmentSlot: string;
}

export interface DetailedPrediction {
  boxId: string;
  foodClass: string;
  genericClass?: string;
  confidence: number;
  confidencePercentage: number;
  coordinates: BoundingBox;
  compartmentSlot: string;
  estimatedWeight: number;
  estimatedVolume?: number;
  estimatedDepthMm?: number;
  areaCm2?: number;
  volumeCm3?: number;
  detectorConfidence?: number;
  depthConfidence?: number;
  portionConfidence?: number;
  densityGPerCm3?: number;
  mappedDish: string;
  mappedFoodItem?: {
    id?: number;
    name: string;
    category?: string;
    servingSize: number;
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    fiber: number;
  };
  mappingRationale?: string;
  calculatedNutrition: {
    calories: number;
    protein: number;
    carbohydrates?: number;
    carbs?: number;
    fat: number;
    fiber: number;
  };
  segmentationMask?: any;
}

export interface DetectRequest {
  imageUrl?: string;
  image?: string;
  mealType?: string;
  dayOfWeek?: string;
  saveToHistory?: boolean;
  userCounts?: Record<string, number>;
  debugMode?: boolean;
}

export interface DetectResponse {
  success: boolean;
  foods: string[];
  detections: FoodDetection[];
  detailedPredictions: DetailedPrediction[];
  totalNutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  imageUrl?: string;
  portionScanId?: string;
  portionEstimation?: {
    depthModelAvailable: boolean;
    depthModelId?: string;
    depthConfidence?: number;
    fallbackReason?: string | null;
    fallbackNotice?: string | null;
    trayBoundaryConfidence?: number;
    trayBoundaryRefined?: boolean;
  };
  debugDepthMapOverlay?: string | null;
  mealType: string;
  dayOfWeek: string;
  recommendations?: any[];
  mealScore?: {
    score: number;
    reasons: string[];
    feedback: string;
  };
  pipeline?: {
    detector: string;
    modelStatus: string;
    classesCount: number;
    inferenceTimeMs: number;
    menuIntelligence: string;
    segmentor: string;
    depthEstimator: string;
    volumeEstimator: string;
    status: string;
  };
}

export const detectService = {
  /**
   * Run YOLO food detection pipeline on uploaded image or URL.
   */
  async detectFood(payload: DetectRequest): Promise<DetectResponse> {
    const res = await api.post<DetectResponse>('/detect', payload, {
      timeout: DETECTION_TIMEOUT_MS,
    });
    return res.data;
  },

  /**
   * Upload image file via multipart/form-data to YOLO detection pipeline.
   */
  async detectFoodFile(file: File, options: Omit<DetectRequest, 'imageUrl' | 'image'> = {}): Promise<DetectResponse> {
    const formData = new FormData();
    formData.append('image', file);
    if (options.mealType) formData.append('mealType', options.mealType);
    if (options.dayOfWeek) formData.append('dayOfWeek', options.dayOfWeek);
    if (options.saveToHistory !== undefined) formData.append('saveToHistory', String(options.saveToHistory));
    if (options.userCounts) formData.append('userCounts', JSON.stringify(options.userCounts));

    const res = await api.post<DetectResponse>('/detect', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: DETECTION_TIMEOUT_MS,
    });
    return res.data;
  },
};

export default detectService;
