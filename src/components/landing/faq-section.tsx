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
        'Recommendations use your completed profile, recorded meals, and the published mess menu to provide guidance based on your health goals and dietary preferences.'
    },
    {
      question: 'How is student data protected?',
      answer:
        'Student data privacy is built into the architecture. Access is restricted to @iimsambalpur.ac.in institute accounts. Biometric profiles and meal logs are stored securely with granular consent preferences. Individual health information is never shared publicly or sold; only anonymized, aggregate dietary trends are accessible to the Mess Committee for meal planning and food wastage reduction.'
    }
  ];

  return (
    <section id="faq" className="py-20 md:py-28 border-t border-border relative">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted border border-border text-xs font-mono text-emerald-400">
            Frequently Asked Questions
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            System Operations & Integrity
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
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
                className="rounded-2xl bg-card border border-border transition-all overflow-hidden"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-muted transition-colors"
                >
                  <span className="text-sm font-semibold text-foreground">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-emerald-400 transition-transform flex-shrink-0 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs text-theme-secondary leading-relaxed border-t border-border">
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
