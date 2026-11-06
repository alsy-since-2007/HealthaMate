'use client';

import React from 'react';
import {
  Sparkles,
  Activity,
  Scale,
  Target,
  UtensilsCrossed,
  LineChart,
  FileText,
  Calendar,
  Check
} from 'lucide-react';

export function KeyFeaturesSection() {
  const features = [
    {
      title: 'Personalized Nutrition',
      description: 'Dynamic caloric targets and macronutrient breakdowns customized to your basal metabolic rate, age, gender, and daily activity level.',
      icon: Sparkles,
      tag: 'Core Engine'
    },
    {
      title: 'Health Tracking',
      description: 'Continuous monitoring of consumed calories, protein synthesis requirements, fiber intake, and daily hydration pacing.',
      icon: Activity,
      tag: 'Daily Telemetry'
    },
    {
      title: 'BMI Monitoring',
      description: 'Automated BMI tracking using Mifflin-St Jeor formulas to monitor healthy weight boundaries and body composition transitions.',
      icon: Scale,
      tag: 'Body Composition'
    },
    {
      title: 'Goal-Based Recommendations',
      description: 'Tailored dietary guidance calibrated for Muscle Gain, Weight Loss, or Maintenance with condition-specific alerts (Diabetes, PCOS, Hypertension).',
      icon: Target,
      tag: 'Clinical Guidance'
    },
    {
      title: 'Menu-Aware Intelligence',
      description: 'Deep awareness of IIM Sambalpur’s 4-week repeating mess menu rotation. Recommends exact tomorrow items to balance today’s deficits.',
      icon: UtensilsCrossed,
      tag: 'Mess Synchronized'
    },
    {
      title: 'Analytics Dashboard',
      description: '7-day and 30-day nutrition adherence trends, calorie variance curves, and weekly nutrition score progression analytics.',
      icon: LineChart,
      tag: 'Historical Analytics'
    },
    {
      title: 'Health Reports',
      description: 'Generate comprehensive clinical-grade nutrition summary reports ready for download, printing, or campus medical consultations.',
      icon: FileText,
      tag: 'Medical Export'
    },
    {
      title: 'Monthly Menu Integration',
      description: 'Full campus dining visibility across all 4 meal windows (Breakfast, Lunch, Snacks, Dinner) with nutritional information for every dish.',
      icon: Calendar,
      tag: 'Campus Logistics'
    }
  ];

  return (
    <section id="features" className="py-20 md:py-28 border-t border-white/[0.06] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-xs font-mono text-emerald-400">
            System Capabilities
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Engineered for Campus Dining Intelligence
          </h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Every feature is purposefully tailored to the physical mess ecosystem, student health profiles, and dietary requirements of IIM Sambalpur.
          </p>
        </div>

        {/* 8 Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="p-5 rounded-2xl bg-[#0c1015] border border-white/[0.07] hover:border-emerald-500/30 transition-all flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.03] text-gray-400 border border-white/5">
                      {feature.tag}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white tracking-tight group-hover:text-emerald-300 transition-colors">
                    {feature.title}
                  </h3>

                  <p className="text-xs text-gray-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center text-[11px] text-emerald-400 font-medium">
                  <span>Fully Operational</span>
                  <Check className="w-3 h-3 ml-1.5 inline" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
