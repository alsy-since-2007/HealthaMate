'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cookie, Shield, Check, X, SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function CookieBanner() {
  const { consent, setConsent } = useAppStore();
  const [showModal, setShowModal] = useState(false);
  const [preferences, setPreferences] = useState({
    essential: true,
    analytics: consent?.analytics ?? true,
    personalization: consent?.personalization ?? true
  });
  const [isDismissed, setIsDismissed] = useState(false);

  // If already consented and banner is closed
  if (isDismissed) return null;

  const handleAcceptAll = async () => {
    const updated = {
      essential: true,
      analytics: true,
      personalization: true,
      updatedAt: new Date().toISOString()
    };
    setConsent(updated);
    setIsDismissed(true);

    try {
      await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {
      // offline silent catch
    }
  };

  const handleRejectNonEssential = async () => {
    const updated = {
      essential: true,
      analytics: false,
      personalization: false,
      updatedAt: new Date().toISOString()
    };
    setConsent(updated);
    setIsDismissed(true);

    try {
      await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {}
  };

  const handleSavePreferences = async () => {
    const updated = {
      essential: true,
      analytics: preferences.analytics,
      personalization: preferences.personalization,
      updatedAt: new Date().toISOString()
    };
    setConsent(updated);
    setShowModal(false);
    setIsDismissed(true);

    try {
      await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {}
  };

  return (
    <>
      {/* Bottom Floating Consent Pill / Banner */}
      <AnimatePresence>
        {!showModal && !isDismissed && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-lg z-40 bg-card/95 backdrop-blur-md border border-border rounded-2xl p-4 shadow-2xl text-foreground"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mt-0.5">
                <Cookie className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  Privacy & Data Consent
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono">
                    IIM Sambalpur
                  </span>
                </h4>
                <p className="text-xs text-theme-secondary mt-1 leading-relaxed">
                  HealthMate uses essential session tokens and analytics to personalize tray nutrition intelligence while keeping your student health records strictly private.
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <button
                    onClick={handleAcceptAll}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black transition-colors"
                  >
                    Accept All
                  </button>
                  <button
                    onClick={handleRejectNonEssential}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-muted hover:bg-muted text-theme-secondary transition-colors"
                  >
                    Reject Non-Essential
                  </button>
                  <button
                    onClick={() => setShowModal(true)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    Customize
                  </button>
                </div>
              </div>
              <button
                onClick={() => setIsDismissed(true)}
                className="text-muted-foreground hover:text-gray-200 transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Preferences Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-muted backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border rounded-2xl max-w-md w-full p-6 text-foreground shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <Shield className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-bold">Customize Cookie Preferences</h3>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 py-4 text-xs text-theme-secondary">
                {/* Strictly Essential */}
                <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-muted border border-border">
                  <div>
                    <span className="font-semibold text-foreground block">Strictly Necessary Cookies</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Required for secure @iimsambalpur.ac.in session verification and tray database integrity. Always active.
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/20">
                    Required
                  </span>
                </div>

                {/* Analytics */}
                <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-muted border border-border">
                  <div>
                    <span className="font-semibold text-foreground block">Nutrition Analytics</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Aggregates weekly calorie trends, macronutrient averages, and deficiency flags.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.analytics}
                    onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
                    className="w-4 h-4 mt-1 accent-emerald-500 cursor-pointer rounded"
                  />
                </div>

                {/* Personalization */}
                <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-muted border border-border">
                  <div>
                    <span className="font-semibold text-foreground block">Personalized Dietary Engine</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Cross-references tomorrow's mess menu with your specific protein targets and medical conditions.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.personalization}
                    onChange={(e) => setPreferences({ ...preferences, personalization: e.target.checked })}
                    className="w-4 h-4 mt-1 accent-emerald-500 cursor-pointer rounded"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 text-xs text-theme-secondary hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSavePreferences}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black transition-colors"
                >
                  Save Choices
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
