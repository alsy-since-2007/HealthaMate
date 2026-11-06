'use client';

import React, { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function ThemeToggle() {
  const { theme, toggleTheme } = useAppStore();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
  }, [theme]);

  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle visual theme"
      title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      className="p-2 rounded-xl border border-white/10 dark:border-white/10 light:border-black/10 bg-white/[0.04] hover:bg-white/[0.08] light:bg-black/[0.04] text-gray-300 light:text-gray-700 transition-all flex items-center justify-center cursor-pointer"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 text-amber-400 transition-transform rotate-0 hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-emerald-600 transition-transform -rotate-12 hover:rotate-0" />
      )}
    </button>
  );
}
