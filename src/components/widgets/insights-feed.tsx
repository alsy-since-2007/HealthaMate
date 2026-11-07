'use client';

import React from 'react';
import { Sparkles, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { HealthInsight } from '@/lib/types';

interface InsightsFeedProps {
  insights: HealthInsight[];
}

export function InsightsFeed({ insights }: InsightsFeedProps) {
  return (
    <div className="p-6 rounded-2xl bg-muted border border-border space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-foreground">HealthMate Intelligence Feed</h4>
            <span className="text-[11px] text-muted-foreground">Algorithmic Weekly Pattern Discovery</span>
          </div>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono">
          AI Engine v2.4
        </span>
      </div>

      <div className="space-y-3">
        {insights.map((ins) => {
          const isPositive = ins.impact === 'POSITIVE';
          const isAttention = ins.impact === 'ATTENTION';

          return (
            <div
              key={ins.id}
              className={`p-3.5 rounded-xl border transition-all ${
                isPositive
                  ? 'bg-emerald-950/20 border-emerald-500/20 hover:border-emerald-500/40'
                  : isAttention
                  ? 'bg-amber-950/20 border-amber-500/20 hover:border-amber-500/40'
                  : 'bg-muted border-border'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-muted mt-0.5">
                  {ins.trend === 'UP' ? (
                    <TrendingUp className={`w-3.5 h-3.5 ${isPositive ? 'text-emerald-400' : 'text-amber-400'}`} />
                  ) : ins.trend === 'DOWN' ? (
                    <TrendingDown className={`w-3.5 h-3.5 ${isAttention ? 'text-amber-400' : 'text-emerald-400'}`} />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                  )}
                </div>

                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-foreground">
                      {ins.title}
                    </h5>
                    {ins.percentageChange !== undefined && (
                      <span
                        className={`text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded ${
                          ins.percentageChange > 0
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {ins.percentageChange > 0 ? `+${ins.percentageChange}%` : `${ins.percentageChange}%`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-theme-secondary leading-relaxed">
                    {ins.description}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
