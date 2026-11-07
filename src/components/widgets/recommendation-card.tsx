'use client';

import React, { useState, useEffect } from 'react';
import { AlertCircle, AlertTriangle, Lightbulb, HeartPulse, ChevronRight, CheckCircle2 } from 'lucide-react';
import { RecommendationItem } from '@/lib/types';
import { RecommendationService } from '@/services/recommendation.service';

interface RecommendationCardProps {
  recommendations?: RecommendationItem[];
  onActionClick?: (item: RecommendationItem) => void;
}

export function RecommendationCard({
  recommendations: propRecommendations,
  onActionClick
}: RecommendationCardProps) {
  const [liveRecs, setLiveRecs] = useState<RecommendationItem[]>(propRecommendations || []);

  useEffect(() => {
    if (propRecommendations && propRecommendations.length > 0) {
      setLiveRecs(propRecommendations);
      return;
    }

    let isMounted = true;
    RecommendationService.getRecommendations()
      .then((data) => {
        if (isMounted && data.success && data.recommendations) {
          setLiveRecs(data.recommendations);
        }
      })
      .catch((err) => {
        console.warn('[RecommendationCard] Failed to fetch recommendations:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [propRecommendations]);

  const recommendations = liveRecs;

  const handleAction = async (rec: RecommendationItem) => {
    if (rec.id) {
      try {
        await RecommendationService.markAsRead(rec.id);
      } catch (e) {
        // Non-blocking
      }
    }
    if (onActionClick) {
      onActionClick(rec);
    }
  };
  if (!recommendations || recommendations.length === 0) {
    return (
      <div className="p-5 rounded-2xl bg-muted border border-border text-center text-xs text-muted-foreground">
        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
        No active nutritional deficits detected. All metrics are adhering to your target schedule.
      </div>
    );
  }

  const getCategoryConfig = (category: string) => {
    switch (category) {
      case 'CALORIE_ALERT':
        return {
          icon: AlertTriangle,
          borderColor: 'border-amber-500/30',
          bgColor: 'bg-amber-500/10',
          textColor: 'text-amber-400',
          badge: 'Calorie Budget'
        };
      case 'PROTEIN_DEFICIT':
        return {
          icon: AlertCircle,
          borderColor: 'border-emerald-500/30',
          bgColor: 'bg-emerald-500/10',
          textColor: 'text-emerald-400',
          badge: 'Protein Target'
        };
      case 'MEDICAL_CAUTION':
        return {
          icon: HeartPulse,
          borderColor: 'border-rose-500/30',
          bgColor: 'bg-rose-500/10',
          textColor: 'text-rose-400',
          badge: 'Medical Alert'
        };
      default:
        return {
          icon: Lightbulb,
          borderColor: 'border-sky-500/30',
          bgColor: 'bg-sky-500/10',
          textColor: 'text-sky-400',
          badge: 'Dietary Tip'
        };
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <HeartPulse className="w-3.5 h-3.5 text-emerald-400" />
          Personalized Dietary Directives
        </h4>
        <span className="text-[11px] font-mono text-muted-foreground">{recommendations.length} Active</span>
      </div>

      <div className="space-y-3">
        {recommendations.map((rec) => {
          const config = getCategoryConfig(rec.category);
          const Icon = config.icon;

          return (
            <div
              key={rec.id}
              className={`p-4 rounded-xl bg-muted border ${config.borderColor} transition-all space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${config.bgColor} ${config.textColor} border ${config.borderColor}`}>
                  {config.badge}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {rec.priority === 'HIGH' ? 'High Priority' : 'Guidance'}
                </span>
              </div>

              <h5 className="text-sm font-semibold text-foreground leading-tight">
                {rec.title}
              </h5>

              <p className="text-xs text-theme-secondary leading-relaxed">
                {rec.message}
              </p>

              {rec.actionText && (
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => handleAction(rec)}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>{rec.actionText}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
