'use client';

import React, { useState } from 'react';
import { Shield, Lock, FileText, CheckCircle2, Eye, Server, Cookie } from 'lucide-react';

export function PrivacyPolicyView() {
  const [activeSection, setActiveSection] = useState<'PRIVACY' | 'TERMS' | 'DATA_USAGE' | 'COOKIES' | 'CONSENT'>('PRIVACY');

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="p-6 rounded-2xl bg-muted border border-border space-y-2">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-emerald-400" />
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Institutional Privacy & Governance Framework
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Indian Institute of Management Sambalpur &bull; Compliance with Digital Personal Data Protection (DPDP) Act 2023.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: 'PRIVACY', label: 'Privacy Policy' },
          { id: 'TERMS', label: 'Terms & Conditions' },
          { id: 'DATA_USAGE', label: 'Data Usage Policy' },
          { id: 'COOKIES', label: 'Cookie Policy' },
          { id: 'CONSENT', label: 'User Consent Policy' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
              activeSection === tab.id
                ? 'bg-emerald-500 text-black shadow'
                : 'bg-muted text-muted-foreground hover:text-foreground border border-border'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Container */}
      <div className="p-6 md:p-8 rounded-2xl bg-card border border-border text-xs text-theme-secondary leading-relaxed space-y-6">
        {/* 1. PRIVACY POLICY */}
        {activeSection === 'PRIVACY' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-foreground pb-2 border-b border-border flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              1. Institutional Privacy Policy
            </h3>
            <p>
              HealthMate is deployed exclusively for bona fide students, research scholars, faculty, and mess management at the Indian Institute of Management Sambalpur. Your biometric, dietary, and health condition information is classified as <strong>Restricted Institutional Health Data</strong>.
            </p>
            <div className="space-y-2 pl-3 border-l-2 border-emerald-500/40">
              <p>
                <strong>Information Collected:</strong> Student campus email (<code className="text-emerald-400">@iimsambalpur.ac.in</code>), height, weight, age, physical activity level, dietary preference, diagnosed health conditions (e.g. diabetes, hypertension), food allergies, and mess tray image logs.
              </p>
              <p>
                <strong>Zero Commercial Sale:</strong> HealthMate does not sell, license, rent, or transfer student health metrics or tray images to any commercial insurance, pharmaceutical, or advertising third parties.
              </p>
              <p>
                <strong>Encryption:</strong> All transit is encrypted via TLS 1.3, and database records are safeguarded using AES-256 field encryption at rest.
              </p>
            </div>
          </div>
        )}

        {/* 2. TERMS AND CONDITIONS */}
        {activeSection === 'TERMS' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-foreground pb-2 border-b border-border flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              2. Terms and Conditions of Campus Service
            </h3>
            <p>
              By accessing HealthMate through your IIM Sambalpur credentials, you agree to comply with institutional codes of conduct and mess committee regulations.
            </p>
            <div className="space-y-2 pl-3 border-l-2 border-emerald-500/40">
              <p>
                <strong>Authorized Access:</strong> Use is strictly limited to active students and staff holding valid <code className="text-emerald-400">@iimsambalpur.ac.in</code> domains. Sharing account passwords is a violation of institute IT policy.
              </p>
              <p>
                <strong>Nutritional Estimates:</strong> Caloric, macronutrient, and micronutrient calculations are generated based on standardized mess recipes and calibrated food density constants. While engineered to clinical precision, they are intended for guidance and lifestyle optimization, not direct medical prescriptions.
              </p>
              <p>
                <strong>Fair Use:</strong> Automated scraping, reverse engineering, or rate limit circumvention on the platform APIs is strictly prohibited.
              </p>
            </div>
          </div>
        )}

        {/* 3. DATA USAGE POLICY */}
        {activeSection === 'DATA_USAGE' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-foreground pb-2 border-b border-border flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400" />
              3. Food Image & Data Usage Policy
            </h3>
            <p>
              Explains how mess tray photographs and detection bounding boxes are stored and utilized.
            </p>
            <div className="space-y-2 pl-3 border-l-2 border-emerald-500/40">
              <p>
                <strong>Tray Photos:</strong> Photographs captured via the Tray Scanner are securely scrubbed of facial landmarks and background artifacts, isolating only the stainless steel dining tray and compartment food items.
              </p>
              <p>
                <strong>AI Volumetric Calibration:</strong> Compartment area ($cm^2$) and food depth estimates ($mm$) are used solely to compute food weight ($g$) and nutritional yield in coordination with today's scheduled mess menu.
              </p>
              <p>
                <strong>Retention Period:</strong> Detailed image logs are retained for 90 days for student weekly trend audits, after which high-resolution images are purged and only aggregated nutritional records are archived.
              </p>
            </div>
          </div>
        )}

        {/* 4. COOKIE POLICY */}
        {activeSection === 'COOKIES' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-foreground pb-2 border-b border-border flex items-center gap-2">
              <Cookie className="w-4 h-4 text-emerald-400" />
              4. Cookie and Session Storage Policy
            </h3>
            <p>
              HealthMate maintains a transparent, minimal-cookie architecture for security and personal preferences.
            </p>
            <div className="space-y-2 pl-3 border-l-2 border-emerald-500/40">
              <p>
                <strong>Strictly Essential Cookies:</strong> <code className="text-emerald-400">hm_session</code> HTTP-only secure cookie ensures you remain securely signed in across pages without exposing security tokens to third-party scripts.
              </p>
              <p>
                <strong>Personalization Cookies:</strong> Stores your active theme preference (Dark/Light) and device simulation mode (Desktop/Mobile) in local browser storage.
              </p>
              <p>
                <strong>No Third-Party Ad Trackers:</strong> No marketing pixels or third-party ad trackers are installed on this platform.
              </p>
            </div>
          </div>
        )}

        {/* 5. USER CONSENT POLICY */}
        {activeSection === 'CONSENT' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-foreground pb-2 border-b border-border flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              5. User Consent & Right to Erasure
            </h3>
            <p>
              Under Indian DPDP Act provisions, you maintain full sovereignty over your nutritional intelligence profile.
            </p>
            <div className="space-y-2 pl-3 border-l-2 border-emerald-500/40">
              <p>
                <strong>Explicit Opt-in:</strong> Onboarding health conditions and dietary goals require active student submission.
              </p>
              <p>
                <strong>Right to Withdraw Consent:</strong> You may at any time clear or update your health conditions, allergies, or reset your profile from the Profile Management tab.
              </p>
              <p>
                <strong>Right to Full Erasure:</strong> Upon graduation or withdrawal from IIM Sambalpur, students may request complete purging of all historical tray logs by contacting the mess administrative portal.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
