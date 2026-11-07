'use client';

import React from 'react';
import {
  LayoutDashboard,
  Camera,
  Calendar,
  LineChart,
  Sparkles,
  FileText,
  User,
  ShieldCheck,
  Scale,
  FileCode2,
  BookOpen
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenTraySpecs: () => void;
}

export function Sidebar({ activeTab, setActiveTab, onOpenTraySpecs }: SidebarProps) {
  const { currentUser } = useAppStore();
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'MESS_MANAGER';

  const navItems = [
    { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
    { id: 'scan', label: 'Log Mess Tray', icon: Camera, badge: 'AI' },
    { id: 'menu', label: 'Monthly Menu', icon: Calendar },
    { id: 'analytics', label: 'Analytics & Trends', icon: LineChart },
    { id: 'insights', label: 'Nutrition Insights', icon: Sparkles },
    { id: 'reports', label: 'Reports & Audits', icon: FileText },
    { id: 'profile', label: 'Profile & Health Engine', icon: User }
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Mess Administration', icon: ShieldCheck });
  }

  const legalItems = [
    { id: 'privacy', label: 'Privacy & Legal', icon: BookOpen }
  ];

  return (
    <aside className="w-64 border-r border-border bg-card/50 backdrop-blur-md p-4 hidden md:flex flex-col justify-between flex-shrink-0">
      <div className="space-y-6">
        {/* Navigation Group */}
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 px-3 block mb-2 font-semibold">
            Intelligence Platform
          </span>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-muted-foreground'}`} />
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legal & Compliance Section */}
        <div className="space-y-1 pt-4 border-t border-border">
          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 px-3 block mb-2 font-semibold">
            Institutional Trust
          </span>

          {legalItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Icon className="w-4 h-4 text-muted-foreground" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            onClick={onOpenTraySpecs}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-emerald-300 hover:bg-muted transition-all cursor-pointer"
          >
            <Scale className="w-4 h-4 text-emerald-400" />
            <span>Tray Geometry Specs</span>
          </button>
        </div>
      </div>

      {/* Sidebar Footer Badge */}
      <div className="p-3 rounded-2xl bg-muted border border-border text-[11px] text-muted-foreground space-y-1">
        <div className="flex items-center justify-between font-mono">
          <span className="text-emerald-400 font-bold">HealthMate 2.4</span>
          <span>Prod</span>
        </div>
        <p className="text-[10px] text-gray-500 leading-tight">
          Calibrated for IIM Sambalpur Dining Halls.
        </p>
      </div>
    </aside>
  );
}
