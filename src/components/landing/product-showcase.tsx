'use client';

import React, { useState } from 'react';
import {
  Activity,
  Calendar,
  FileText,
  LayoutDashboard,
  LineChart,
  Smartphone,
  UserCircle,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

type PreviewTab = 'dashboard' | 'menu' | 'analytics' | 'reports' | 'profile' | 'mobile';

const tabs: Array<{ id: PreviewTab; label: string; icon: typeof LayoutDashboard; message: string }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, message: 'Health metrics appear after you complete onboarding.' },
  { id: 'menu', label: 'Menu Management', icon: Calendar, message: 'The current mess menu is shown after it has been uploaded by the administrator.' },
  { id: 'analytics', label: 'Analytics', icon: LineChart, message: 'Your analytics are based on meals you log.' },
  { id: 'reports', label: 'Nutrition Reports', icon: FileText, message: 'Reports contain only information saved to your account.' },
  { id: 'profile', label: 'Profile', icon: UserCircle, message: 'Your profile starts empty and is completed during onboarding.' },
  { id: 'mobile', label: 'Mobile Application', icon: Smartphone, message: 'HealthMate is available as a responsive web application.' },
];

export function ProductShowcaseSection() {
  const { setViewStage } = useAppStore();
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const activePreview = tabs.find((tab) => tab.id === activeTab) || tabs[0];
  const ActiveIcon = activePreview.icon;

  return (
    <section id="showcase" className="relative border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-mono text-emerald-400">
            HealthMate
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Your health data, not sample data</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            HealthMate starts with an empty profile. Personal metrics are calculated only after you complete onboarding.
          </p>
        </div>

        <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-center gap-1.5 rounded-xl border border-border bg-muted p-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === tab.id ? 'bg-emerald-500 font-semibold text-black' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300">
              <ActiveIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{activePreview.label}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{activePreview.message}</p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-muted p-5 text-sm text-theme-secondary">
            <div className="flex items-center gap-2 text-emerald-300">
              <Activity className="h-4 w-4" />
              <span>Profile Incomplete</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Complete onboarding to view personal health metrics and recommendations.</p>
            <button
              onClick={() => setViewStage('login')}
              className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-emerald-400"
            >
              Sign in to HealthMate
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
