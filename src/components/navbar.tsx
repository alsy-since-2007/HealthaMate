'use client';

import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Sparkles,
  Utensils,
  LogOut,
  User,
  ShieldCheck,
  Check,
  Menu as MenuIcon
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { AuthService } from '@/services/auth.service';
import { ThemeToggle } from './theme-toggle';
import { DeviceToggle } from './device-toggle';

interface NavbarProps {
  onScanClick: () => void;
  onAuthClick: () => void;
  onOpenMobileMenu?: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Navbar({
  onScanClick,
  onAuthClick,
  onOpenMobileMenu,
  activeTab,
  setActiveTab
}: NavbarProps) {
  const { currentUser, logout, unreadNotifications, decrementUnread } = useAppStore();
  const [showNotifications, setShowNotifications] = useState(false);

  const handleLogout = async () => {
    try {
      await AuthService.logout();
    } catch (error) {
      console.error('[Navbar] Server logout failed:', error);
    } finally {
      logout();
    }
  };

  const notificationsList = [
    { id: '1', title: 'Protein Target Check', msg: 'Paneer Amritsari & Dal available at dinner to reach your 148g goal.', time: '10m ago' },
    { id: '2', title: 'Hydration Pace', msg: '950 ml remaining to achieve your 3.2L target before sleep.', time: '1h ago' },
    { id: '3', title: 'Weekly Nutrition Score', msg: 'Your Nutrition Score increased from 76 to 84 this week.', time: '3h ago' }
  ];

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-card/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Logo & Tagline */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 text-muted-foreground hover:text-foreground"
          >
            <MenuIcon className="w-5 h-5" />
          </button>

          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-tight text-foreground group-hover:text-emerald-300 transition-colors">
                  HealthMate
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500/30 text-emerald-300 font-mono font-medium">
                  IIM Sambalpur
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground block -mt-0.5 tracking-wide hidden sm:block">
                Know Your Tray &bull; Know Your Health
              </span>
            </div>
          </div>
        </div>

        {/* Center: Live Mess Window Indicator */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted border border-border text-xs font-mono text-theme-secondary">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Monday Lunch Window</span>
          <span className="text-gray-500">&bull;</span>
          <span className="text-emerald-400">12:30 - 14:30</span>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* Quick Scan Tray CTA */}
          <button
            onClick={onScanClick}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-bold text-xs transition-all cursor-pointer shadow-lg shadow-emerald-500/15"
          >
            <Utensils className="w-3.5 h-3.5" />
            <span>Scan Tray</span>
          </button>

          {/* Desktop/Mobile Device Switcher */}
          <DeviceToggle />

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notification Bell */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                if (unreadNotifications > 0) decrementUnread();
              }}
              className="p-2 rounded-xl border border-border bg-muted hover:bg-muted text-theme-secondary transition-colors relative cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-black text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-card border border-border rounded-2xl p-4 shadow-2xl z-50 text-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="font-bold text-foreground">Notifications</span>
                  <span className="text-[10px] text-emerald-400 font-mono">Real-time alerts</span>
                </div>

                <div className="space-y-2.5">
                  {notificationsList.map((n) => (
                    <div key={n.id} className="p-2.5 rounded-xl bg-muted border border-border space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-foreground">{n.title}</span>
                        <span className="text-[10px] text-gray-500 font-mono">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-theme-secondary">{n.msg}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User Account / Role Avatar */}
          {currentUser ? (
            <div className="flex items-center gap-2 pl-1">
              <button
                onClick={() => setActiveTab('profile')}
                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-muted transition-colors cursor-pointer text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-xs font-bold font-mono">
                  {currentUser.name?.substring(0, 2) || 'AL'}
                </div>
                <div className="hidden xl:block text-xs">
                  <span className="font-bold text-foreground block leading-tight">{currentUser.name}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{currentUser.role}</span>
                </div>
              </button>

              <button
                onClick={handleLogout}
                title="Sign Out"
                className="p-2 rounded-xl text-muted-foreground hover:text-rose-400 hover:bg-muted transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onAuthClick}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
