'use client';

import { Moon, Sun } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function ThemeToggle() {
  const { theme, toggleTheme } = useAppStore();

  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle visual theme"
      title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      className="p-2 rounded-xl border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] transition-all flex items-center justify-center cursor-pointer hover:opacity-80"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 text-amber-400 transition-transform rotate-0 hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-emerald-600 transition-transform -rotate-12 hover:rotate-0" />
      )}
    </button>
  );
}
