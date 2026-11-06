'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { HealthMateVisual } from './healthmate-visual';

const stats = [
  { value: '18.4K', label: 'Meals analysed' },
  { value: '2.1K', label: 'Active students' },
  { value: '96.4%', label: 'Detection accuracy' },
  { value: '11.8K', label: 'Insights generated' },
];

export function LandingHero() {
  const { setViewStage, switchPersona } = useAppStore();

  return (
    <section className="relative pt-14 pb-20 md:pt-20 md:pb-32 overflow-hidden">
      <div className="hero-grid" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="space-y-8"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--primary-soft)] bg-[var(--panel-soft)] text-[11px] text-[var(--primary)] shadow-[0_8px_20px_rgba(59,130,246,0.12)]">
              <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse" />
              Future of nutrition intelligence
            </div>

            <div className="space-y-5">
              <h1 className="text-4xl sm:text-5xl lg:text-7xl font-semibold tracking-[-0.06em] leading-[0.95] text-[var(--text)]">
                Smarter meals.
                <span className="block text-[var(--primary)]">Clearer health.</span>
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-[var(--muted-strong)] leading-8">
                HealthMate maps tray images to campus menus, detects nutritional patterns, and turns each meal into actionable health intelligence for students and staff.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                onClick={() => setViewStage('login')}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[var(--primary)] text-white text-sm font-semibold shadow-[0_14px_30px_rgba(59,130,246,0.28)] transition-all hover:translate-y-[-1px]"
              >
                Continue with Google
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => switchPersona('alsy')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl border border-[var(--border)] bg-[var(--panel-soft)] text-[var(--text)] text-sm font-medium transition-all hover:border-[var(--primary-soft)] hover:text-[var(--primary)]"
              >
                Explore live demo
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2 text-sm text-[var(--muted-strong)]">
              <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[var(--success)]" /> Menus mapped in real time</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[var(--success)]" /> Nutrition scoring built in</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="relative"
          >
            <div className="premium-panel hero-visual-shell overflow-hidden">
              <div className="hero-topbar">
                <div className="flex items-center gap-2">
                  <span className="dot dot-red" />
                  <span className="dot dot-amber" />
                  <span className="dot dot-green" />
                </div>
                <span>student.tray.intelligence</span>
              </div>

              <div className="relative min-h-[420px]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(96,165,250,0.16),_transparent_55%)]" />
                <HealthMateVisual />
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] bg-[var(--panel-strong)]/80 p-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="stat-tile">
                    <div className="stat-value">{stat.value}</div>
                    <div className="stat-label">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
