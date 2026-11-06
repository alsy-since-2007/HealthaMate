'use client';

import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="w-full space-y-6 animate-pulse">
      {/* Top Greeting & Quick stats bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-white/5">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg skeleton-shimmer" />
          <div className="h-4 w-72 rounded skeleton-shimmer opacity-75" />
        </div>
        <div className="flex gap-3">
          <div className="h-10 w-28 rounded-xl skeleton-shimmer" />
          <div className="h-10 w-36 rounded-xl skeleton-shimmer" />
        </div>
      </div>

      {/* Primary KPI Row: Health Score, Nutrition Score, BMI, Calories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
            <div className="flex justify-between items-center">
              <div className="h-4 w-24 rounded skeleton-shimmer" />
              <div className="h-8 w-8 rounded-full skeleton-shimmer" />
            </div>
            <div className="h-8 w-20 rounded skeleton-shimmer" />
            <div className="h-2 w-full rounded-full skeleton-shimmer" />
            <div className="h-3 w-32 rounded skeleton-shimmer opacity-60" />
          </div>
        ))}
      </div>

      {/* Main Grid: Macros + Today's Menu + Realtime Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Macros & Tray upload banner */}
        <div className="lg:col-span-2 space-y-6">
          {/* Macronutrient breakdown skeleton */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="flex justify-between items-center pb-2">
              <div className="h-5 w-40 rounded skeleton-shimmer" />
              <div className="h-4 w-24 rounded skeleton-shimmer" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((j) => (
                <div key={j} className="p-3 rounded-xl bg-white/[0.02] space-y-2">
                  <div className="h-3 w-14 rounded skeleton-shimmer" />
                  <div className="h-6 w-16 rounded skeleton-shimmer" />
                  <div className="h-1.5 w-full rounded-full skeleton-shimmer" />
                </div>
              ))}
            </div>
          </div>

          {/* Calorie Trend Skeleton */}
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="h-5 w-48 rounded skeleton-shimmer" />
            <div className="h-56 w-full rounded-xl skeleton-shimmer" />
          </div>
        </div>

        {/* Right Col: Menu & Recommendations */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
            <div className="h-5 w-32 rounded skeleton-shimmer" />
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="h-12 w-full rounded-xl skeleton-shimmer" />
              ))}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
            <div className="h-5 w-36 rounded skeleton-shimmer" />
            <div className="h-20 w-full rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="w-full p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-5 animate-pulse">
      <div className="flex justify-between items-center pb-2">
        <div className="space-y-1.5">
          <div className="h-5 w-44 rounded skeleton-shimmer" />
          <div className="h-3 w-64 rounded skeleton-shimmer opacity-70" />
        </div>
        <div className="flex gap-2">
          <div className="h-8 w-16 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-16 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-16 rounded-lg skeleton-shimmer" />
        </div>
      </div>

      <div className="h-64 w-full rounded-xl skeleton-shimmer" />

      <div className="grid grid-cols-3 gap-4 pt-2">
        <div className="h-14 rounded-xl skeleton-shimmer" />
        <div className="h-14 rounded-xl skeleton-shimmer" />
        <div className="h-14 rounded-xl skeleton-shimmer" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="w-full max-w-3xl mx-auto p-6 md:p-8 rounded-2xl bg-white/[0.02] border border-white/5 space-y-6 animate-pulse">
      <div className="flex items-center gap-4 pb-4 border-b border-white/5">
        <div className="w-16 h-16 rounded-2xl skeleton-shimmer" />
        <div className="space-y-2">
          <div className="h-6 w-48 rounded skeleton-shimmer" />
          <div className="h-4 w-60 rounded skeleton-shimmer opacity-75" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-3.5 w-24 rounded skeleton-shimmer" />
            <div className="h-11 w-full rounded-xl skeleton-shimmer" />
          </div>
        ))}
      </div>

      <div className="space-y-3 pt-4 border-t border-white/5">
        <div className="h-4 w-32 rounded skeleton-shimmer" />
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((j) => (
            <div key={j} className="h-8 w-24 rounded-lg skeleton-shimmer" />
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <div className="h-11 w-36 rounded-xl skeleton-shimmer" />
      </div>
    </div>
  );
}

export function MenuSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="h-6 w-52 rounded skeleton-shimmer" />
        <div className="h-9 w-32 rounded-xl skeleton-shimmer" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <div key={d} className="h-10 w-24 rounded-xl skeleton-shimmer flex-shrink-0" />
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((m) => (
          <div key={m} className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
            <div className="h-5 w-24 rounded skeleton-shimmer" />
            <div className="space-y-2">
              <div className="h-12 w-full rounded-lg skeleton-shimmer" />
              <div className="h-12 w-full rounded-lg skeleton-shimmer" />
              <div className="h-12 w-full rounded-lg skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
