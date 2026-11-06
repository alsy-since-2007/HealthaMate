'use client';

import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  Camera,
  LineChart,
  User,
  Sparkles
} from 'lucide-react';

interface MobileNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onScanClick: () => void;
}

export function MobileNav({ activeTab, setActiveTab, onScanClick }: MobileNavProps) {
  const items = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu', icon: Calendar },
    { id: 'scan_action', label: 'Scan', icon: Camera, isAction: true },
    { id: 'analytics', label: 'Analytics', icon: LineChart },
    { id: 'profile', label: 'Profile', icon: User }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#080c10]/95 backdrop-blur-lg border-t border-white/[0.08] px-2 py-1.5 flex items-center justify-around md:hidden shadow-[0_-5px_20px_rgba(0,0,0,0.5)]">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;

        if (item.isAction) {
          return (
            <button
              key={item.id}
              onClick={onScanClick}
              className="relative -top-5 flex flex-col items-center justify-center cursor-pointer group"
            >
              <div className="w-13 h-13 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-black flex items-center justify-center shadow-lg shadow-emerald-500/30 group-hover:scale-105 transition-transform border-4 border-[#080c10]">
                <Camera className="w-6 h-6 stroke-[2.2]" />
              </div>
              <span className="text-[10px] font-bold text-emerald-400 mt-0.5">
                Scan Tray
              </span>
            </button>
          );
        }

        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all cursor-pointer ${
              isActive ? 'text-emerald-400 font-bold' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] mt-0.5">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
