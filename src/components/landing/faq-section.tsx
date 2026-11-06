'use client';

import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs = [
    {
      question: 'How does HealthMate work?',
      answer:
        'HealthMate pairs your physical mess dining tray with your personalized health goals. Whenever you eat at the IIM Sambalpur mess, take an overhead photograph of your 5-slot stainless steel tray. HealthMate segments the compartments, cross-references detected items against today’s active cyclic menu schedule, calculates exact macronutrients (calories, protein, carbs, fats, fiber, sodium), and updates your daily intake progress in real time.'
    },
    {
      question: 'How is nutrition calculated?',
      answer:
        'Nutrition calculations utilize physical tray compartment calibration combined with standard ICMR-NIN (Indian Council of Medical Research - National Institute of Nutrition) food composition databases. Compartment dimensions (length, width, depth) determine volumetric portion size in grams, which is then mapped to dish-specific nutrient profiles to deliver accurate caloric and macronutrient values.'
    },
    {
      question: 'How does menu mapping work?',
      answer:
        'IIM Sambalpur operates on a structured 4-week repeating monthly cyclic menu across four daily dining windows: Breakfast, Lunch, Snacks, and Dinner. HealthMate synchronizes with this master schedule. When a student captures their tray during the lunch window, the detection engine specifically prioritizes items scheduled for that date, drastically increasing detection accuracy and eliminating ambiguity between visually similar preparations.'
    },
    {
      question: 'How are recommendations generated?',
      answer:
        'Recommendations are driven by the HealthMate Clinical Rules Engine. The engine takes your baseline biometric metrics (BMI, BMR, TDEE), target goals (Muscle Gain, Weight Loss, Maintenance), and medical conditions (Diabetes, PCOS, Hypertension). It continuously compares your consumed macros against remaining targets and looks ahead at upcoming meals in tomorrow’s menu to provide actionable directives—such as adding a paneer serving or avoiding evening desserts.'
    },
    {
      question: 'How is student data protected?',
      answer:
        'Student data privacy is built into the architecture. Access is strictly restricted to verified @iimsambalpur.ac.in institutional accounts via OTP authentication. Biometric profiles and meal logs are stored securely with granular consent preferences. Individual health information is never shared publicly or sold; only anonymized, aggregate dietary trends are accessible to the Mess Committee for meal planning and food wastage reduction.'
    }
  ];

  return (
    <section id="faq" className="py-20 md:py-28 border-t border-white/[0.06] relative">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-xs font-mono text-emerald-400">
            Frequently Asked Questions
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            System Operations & Integrity
          </h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Detailed answers regarding HealthMate algorithms, data protection, and mess integration.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={faq.question}
                className="rounded-2xl bg-[#0c1015] border border-white/[0.08] transition-all overflow-hidden"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
                >
                  <span className="text-sm font-semibold text-white">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-emerald-400 transition-transform flex-shrink-0 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs text-gray-300 leading-relaxed border-t border-white/5">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
