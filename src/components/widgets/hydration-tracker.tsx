'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Droplets, Plus, Check } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import confetti from 'canvas-confetti';

interface HydrationProps {
  targetMl?: number;
}

export function HydrationTracker({ targetMl }: HydrationProps) {
  const { hydrationLoggedMl, addHydration } = useAppStore();
  const [justAdded, setJustAdded] = useState(false);

  const percentage = targetMl ? Math.min(100, Math.round((hydrationLoggedMl / targetMl) * 100)) : 0;
  const remainingMl = targetMl ? Math.max(0, targetMl - hydrationLoggedMl) : null;

  const handleAddGlass = () => {
    addHydration(250);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);

    // If target reached, fire confetti
    if (targetMl && hydrationLoggedMl + 250 >= targetMl) {
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#06b6d4', '#3b82f6', '#10b981']
        });
      } catch (e) {}
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-muted border border-border space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
            <Droplets className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Hydration Tracker
            </h4>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-bold text-foreground tracking-tight">
                {(hydrationLoggedMl / 1000).toFixed(2)}L
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {targetMl ? `/ ${(targetMl / 1000).toFixed(1)}L` : '/ Goal not set'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={handleAddGlass}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            justAdded
              ? 'bg-emerald-500 text-black scale-95'
              : 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 border border-sky-500/30'
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Added!</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>+250ml</span>
            </>
          )}
        </button>
      </div>

      {/* Wave Fill Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
          <span>{targetMl ? `${percentage}% fulfilled` : 'No hydration target set'}</span>
          <span>{remainingMl === null ? '' : remainingMl > 0 ? `${remainingMl} ml left` : 'Goal completed!'}</span>
        </div>
        <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full"
          />
        </div>
      </div>
    </div>
  );
}
