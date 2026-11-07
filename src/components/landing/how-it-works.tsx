'use client';

import React from 'react';
import { Camera, Cpu, BarChart3, HeartPulse, Check, ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function HowItWorksSection() {
  const { setViewStage, switchPersona } = useAppStore();

  const steps = [
    {
      step: '01',
      title: 'Upload Food Image',
      subtitle: 'Tray Capture at Dining Counter',
      description: 'Take a clear overhead photo of your stainless steel 5-slot dining tray at the IIM Sambalpur mess counter using your smartphone or upload a saved photo.',
      icon: Camera,
      badge: 'Step 1'
    },
    {
      step: '02',
      title: 'Food Detection',
      subtitle: 'Slot Segmentation & Menu Cross-Reference',
      description: 'The detection pipeline segments the physical compartments of the tray and maps detected items against the current monthly cycle menu (Breakfast, Lunch, Snacks, Dinner).',
      icon: Cpu,
      badge: 'Future AI Integration Ready'
    },
    {
      step: '03',
      title: 'Nutrition Analysis',
      subtitle: 'Volumetric & Macro Calculation',
      description: 'Calculates exact serving weight, total calories, protein, carbohydrates, fats, fiber, and sodium based on compartment dimensions and ICMR nutrition references.',
      icon: BarChart3,
      badge: 'Step 3'
    },
    {
      step: '04',
      title: 'Personalized Insights',
      subtitle: 'Clinical Directives & Menu Actions',
      description: 'Delivers actionable advice based on your BMI, health conditions (Diabetes, PCOS, Hypertension), and fitness goals—such as adding a paneer serving or avoiding dessert.',
      icon: HeartPulse,
      badge: 'Step 4'
    }
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 border-t border-border relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted border border-border text-xs font-mono text-emerald-400">
            Intelligent Pipeline
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            How HealthMate Works
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            From the mess dining counter to your personalized clinical nutrition summary in four straightforward steps.
          </p>
        </div>

        {/* Visual Timeline Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {steps.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="p-6 rounded-2xl bg-card border border-border hover:border-emerald-500/30 transition-all flex flex-col justify-between space-y-4 group relative"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-400/80 px-2.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/20">
                      {item.badge}
                    </span>
                    <span className="text-2xl font-black font-mono text-foreground/10 group-hover:text-emerald-500/20 transition-colors">
                      {item.step}
                    </span>
                  </div>

                  <div className="w-10 h-10 rounded-xl bg-muted border border-border flex items-center justify-center text-emerald-400 group-hover:border-emerald-500/30 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-foreground tracking-tight">
                      {item.title}
                    </h3>
                    <div className="text-xs text-muted-foreground font-medium">
                      {item.subtitle}
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                  <span>Phase {idx + 1}</span>
                  <span className="text-emerald-400 flex items-center gap-1 font-sans">
                    Active <Check className="w-3 h-3 inline" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA Bar */}
        <div className="mt-12 p-6 rounded-2xl bg-muted border border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-0.5">
            <h4 className="text-sm font-semibold text-foreground">
              Ready to analyze your next mess dining tray?
            </h4>
            <p className="text-xs text-muted-foreground">
              Create your account with your @iimsambalpur.ac.in email or explore the live demo immediately.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => switchPersona('alsy')}
              className="px-4 py-2 rounded-xl text-xs font-medium text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/5 cursor-pointer"
            >
              Live Demo
            </button>
            <button
              onClick={() => setViewStage('login')}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-black cursor-pointer shadow-sm"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
