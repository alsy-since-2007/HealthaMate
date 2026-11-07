'use client';

import React from 'react';
import { Smartphone, Monitor } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function DeviceToggle() {
  const { viewMode, setViewMode } = useAppStore();

  return (
    <div className="flex items-center bg-muted border border-border rounded-xl p-0.5 text-xs">
      <button
        onClick={() => setViewMode('desktop')}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all ${
          viewMode === 'desktop'
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium'
            : 'text-muted-foreground hover:text-foreground'
        }`}
        title="Responsive Desktop View"
      >
        <Monitor className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Desktop</span>
      </button>

      <button
        onClick={() => setViewMode('mobile')}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all ${
          viewMode === 'mobile'
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium'
            : 'text-muted-foreground hover:text-foreground'
        }`}
        title="Mobile App Simulator"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Mobile App</span>
      </button>
    </div>
  );
}
