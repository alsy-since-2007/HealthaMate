'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Sparkles, TrendingUp } from 'lucide-react';

interface ScoreRingProps {
  score: number; // 0-100
  title: string;
  subtitle: string;
  colorScheme?: 'emerald' | 'teal' | 'sky';
  size?: number;
}

export function HealthScoreRing({
  score,
  title,
  subtitle,
  colorScheme = 'emerald',
  size = 120
}: ScoreRingProps) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const colorGradients = {
    emerald: {
      from: '#10b981',
      to: '#059669',
      glow: 'rgba(16, 185, 129, 0.3)',
      text: 'text-emerald-400'
    },
    teal: {
      from: '#14b8a6',
      to: '#0d9488',
      glow: 'rgba(20, 184, 166, 0.3)',
      text: 'text-teal-400'
    },
    sky: {
      from: '#0284c7',
      to: '#0369a1',
      glow: 'rgba(2, 132, 199, 0.3)',
      text: 'text-sky-400'
    }
  };

  const currentColors = colorGradients[colorScheme];

  return (
    <div className="relative p-5 rounded-2xl bg-muted border border-border hover:border-border transition-all flex items-center justify-between gap-4 group">
      <div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
          <Activity className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-medium tracking-wide uppercase">{title}</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className={`text-3xl font-extrabold tracking-tight ${currentColors.text}`}>
            {score}
          </span>
          <span className="text-xs text-muted-foreground font-mono">/100</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1 font-medium">
          <TrendingUp className="w-3 h-3 text-emerald-400 inline" />
          {subtitle}
        </p>
      </div>

      {/* Circular Animated Progress SVG */}
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="rotate-[-90deg]">
          {/* Background Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-foreground/[0.07]"
            fill="transparent"
          />
          {/* Active Gradient Stroke */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#grad_${colorScheme})`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            strokeLinecap="round"
            fill="transparent"
          />
          <defs>
            <linearGradient id={`grad_${colorScheme}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={currentColors.from} />
              <stop offset="100%" stopColor={currentColors.to} />
            </linearGradient>
          </defs>
        </svg>

        {/* Center Sparkle Icon */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Sparkles className={`w-4 h-4 ${currentColors.text} opacity-80`} />
        </div>
      </div>
    </div>
  );
}
