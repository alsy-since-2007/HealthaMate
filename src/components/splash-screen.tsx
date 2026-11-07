'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ShieldCheck, Activity } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function SplashScreen() {
  const { hasSeenSplash, setHasSeenSplash } = useAppStore();
  const [isVisible, setIsVisible] = useState(!hasSeenSplash);

  useEffect(() => {
    if (!hasSeenSplash) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        setHasSeenSplash(true);
      }, 1900); // 1.9s duration
      return () => clearTimeout(timer);
    }
  }, [hasSeenSplash, setHasSeenSplash]);

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.03 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-card text-foreground selection:bg-emerald-500 selection:text-black overflow-hidden"
      >
        {/* Ambient background particles and glowing orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 0.35, scale: 1.2 }}
            transition={{ duration: 1.8, repeat: Infinity, repeatType: 'reverse' }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-tr from-emerald-600/30 via-teal-500/20 to-sky-500/10 rounded-full blur-[110px]"
          />
        </div>

        {/* Content Container */}
        <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-md">
          {/* Logo Reveal */}
          <motion.div
            initial={{ scale: 0.75, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative mb-6"
          >
            <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent border border-emerald-500/30 shadow-[0_0_50px_-10px_rgba(16,185,129,0.4)]">
              <Activity className="w-10 h-10 text-emerald-400" />
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-2xl border border-dashed border-emerald-400/30"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 p-1 bg-emerald-500 rounded-full shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-black" />
            </div>
          </motion.div>

          {/* App Title */}
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2"
          >
            HealthMate
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-mono font-medium">
              IIM Sambalpur
            </span>
          </motion.h1>

          {/* Taglines */}
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="mt-2 text-sm text-theme-secondary font-medium"
          >
            AI-Powered Personalized Nutrition Intelligence
          </motion.p>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.75 }}
            transition={{ delay: 0.7, duration: 0.5 }}
            className="mt-1 text-xs text-muted-foreground tracking-wide uppercase font-semibold"
          >
            Know Your Tray &bull; Know Your Health
          </motion.p>

          {/* Progress bar pulse */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: 140 }}
            transition={{ delay: 0.4, duration: 1.2, ease: 'easeInOut' }}
            className="h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 rounded-full mt-8 shadow-sm"
          />

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ delay: 0.9 }}
            className="mt-4 flex items-center gap-1.5 text-[11px] text-gray-500"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Authenticated Mess Ecosystem</span>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
