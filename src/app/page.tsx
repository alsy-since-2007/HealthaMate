'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '@/lib/store';
import { SplashScreen } from '@/components/splash-screen';
import { CookieBanner } from '@/components/cookie-banner';
import { LandingPage } from '@/components/landing/landing-page';
import { LoginView } from '@/components/auth/login-view';
import { SignUpView } from '@/components/auth/signup-view';
import { OtpVerifyView } from '@/components/auth/otp-verify-view';
import { Navbar } from '@/components/navbar';
import { Sidebar } from '@/components/sidebar';
import { MobileNav } from '@/components/mobile-nav';
import { StudentDashboard } from '@/components/dashboard/student-dashboard';
import { MonthlyMenuBoard } from '@/components/menu/monthly-menu-board';
import { AnalyticsView } from '@/components/analytics/analytics-view';
import { InsightsView } from '@/components/insights/insights-view';
import { ReportGenerator } from '@/components/reports/report-generator';
import { ProfileEditor } from '@/components/profile/profile-editor';
import { AdminDashboardView } from '@/components/admin/admin-dashboard-view';
import { PrivacyPolicyView } from '@/components/legal/privacy-policy-view';
import { TrayScannerModal } from '@/components/tray-uploader/tray-scanner-modal';
import { TraySpecModal } from '@/components/tray-uploader/tray-spec-modal';
import { AuthModal } from '@/components/auth/auth-modal';
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';
import { MealUploadRecord } from '@/lib/types';
import { HistoryService } from '@/services/history.service';
import { Wifi, Battery, Signal, Smartphone } from 'lucide-react';

export default function HealthMateApp() {
  const { viewStage, setViewStage, viewMode, setViewMode, currentUser, hydrate, setCurrentUser } = useAppStore();
  const [activeTab, setActiveTab] = useState('dashboard');

  React.useEffect(() => {
    hydrate();

    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('token');
    const authSource = params.get('auth');
    const authError = params.get('auth_error');

    if (authError && typeof window !== 'undefined') {
      const message = decodeURIComponent(authError);
      window.localStorage.setItem('healthmate_auth_error', message);
    }

    if (tokenParam && authSource === 'google') {
      const backendUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');
      fetch(`${backendUrl}/auth/me`, {
        headers: {
          Authorization: `Bearer ${tokenParam}`
        }
      })
        .then((response) => response.json())
        .then((data) => {
          if (data?.success && data?.data?.user) {
            setCurrentUser(data.data.user, tokenParam);
            setViewStage('app');
          }
        })
        .catch(() => {
          setCurrentUser(null, tokenParam);
        })
        .finally(() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('token');
          url.searchParams.delete('auth');
          url.searchParams.delete('auth_error');
          window.history.replaceState({}, '', url.toString());
        });
    }
  }, [hydrate, setCurrentUser, setViewStage]);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSpecsModalOpen, setIsSpecsModalOpen] = useState(false);
  const [mealHistory, setMealHistory] = useState<MealUploadRecord[]>([]);

  const refreshMeals = () => {
    HistoryService.getMealHistory(30)
      .then((data) => {
        if (data.success && data.history) {
          const meals: MealUploadRecord[] = [];
          data.history.dailyRecords?.forEach((dr) => {
            if (dr.meals) meals.push(...dr.meals);
          });
          if (meals.length > 0) {
            setMealHistory(meals);
          }
        }
      })
      .catch((err) => {
        console.warn('[HealthMateApp] History fetch error:', err);
      });
  };

  React.useEffect(() => {
    refreshMeals();
  }, []);

  const handleMealLogged = () => {
    refreshMeals();
  };

  // 1. STAGE: LANDING PAGE (DEFAULT FOR UNATHENTICATED VISITORS)
  if (viewStage === 'landing') {
    return (
      <>
        <SplashScreen />
        <CookieBanner />
        <LandingPage />
      </>
    );
  }

  // 2. STAGE: DEDICATED SIGN IN
  if (viewStage === 'login') {
    return <LoginView />;
  }

  // 3. STAGE: DEDICATED CREATE ACCOUNT
  if (viewStage === 'signup') {
    return <SignUpView />;
  }

  // 4. STAGE: DEDICATED OTP VERIFICATION
  if (viewStage === 'otp') {
    return <OtpVerifyView />;
  }

  // 5. STAGE: ONBOARDING WIZARD
  if (viewStage === 'onboarding') {
    return <OnboardingWizard onComplete={() => setViewStage('app')} />;
  }

  // 6. STAGE: APPLICATION SHELL (DASHBOARD & ALL FEATURES)
  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <StudentDashboard
            onScanClick={() => setIsScanModalOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            mealHistory={mealHistory}
          />
        );
      case 'menu':
        return (
          <MonthlyMenuBoard
            onScanTrayRequested={() => setIsScanModalOpen(true)}
          />
        );
      case 'scan':
        return (
          <StudentDashboard
            onScanClick={() => setIsScanModalOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            mealHistory={mealHistory}
          />
        );
      case 'analytics':
        return <AnalyticsView onGenerateReport={() => setActiveTab('reports')} />;
      case 'insights':
        return <InsightsView />;
      case 'reports':
        return <ReportGenerator />;
      case 'profile':
        return <ProfileEditor />;
      case 'admin':
        return <AdminDashboardView />;
      case 'privacy':
        return <PrivacyPolicyView />;
      default:
        return (
          <StudentDashboard
            onScanClick={() => setIsScanModalOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            mealHistory={mealHistory}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#080c10] text-gray-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-black">
      {/* 1. Global Modals */}
      <TrayScannerModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        onMealLogged={handleMealLogged}
      />

      <TraySpecModal
        isOpen={isSpecsModalOpen}
        onClose={() => setIsSpecsModalOpen(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* 2. Cookie & Privacy Consent Banner */}
      <CookieBanner />

      {/* 3. DESKTOP VIEW MODE */}
      {viewMode === 'desktop' && (
        <div className="flex flex-col min-h-screen">
          <Navbar
            onScanClick={() => setIsScanModalOpen(true)}
            onAuthClick={() => setIsAuthModalOpen(true)}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />

          <div className="flex-1 flex overflow-hidden">
            <Sidebar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onOpenTraySpecs={() => setIsSpecsModalOpen(true)}
            />

            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20 md:pb-12 max-w-7xl mx-auto w-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  {renderContent()}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          <MobileNav
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onScanClick={() => setIsScanModalOpen(true)}
          />
        </div>
      )}

      {/* 4. NATIVE MOBILE APP SIMULATOR MODE */}
      {viewMode === 'mobile' && (
        <div className="min-h-screen py-6 px-4 flex flex-col items-center justify-center bg-gradient-to-b from-[#05070a] via-[#090d10] to-[#040608]">
          {/* View Mode Helper Notice */}
          <div className="mb-4 text-center">
            <span className="text-xs text-gray-400 font-mono flex items-center justify-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              IIM Sambalpur HealthMate Mobile App Shell
            </span>
            <button
              onClick={() => setViewMode('desktop')}
              className="text-[11px] text-emerald-400 hover:underline mt-0.5 cursor-pointer"
            >
              &larr; Switch back to Full Desktop Workspace
            </button>
          </div>

          {/* Smartphone Chassis Container */}
          <div className="w-full max-w-[410px] h-[840px] bg-[#090d10] border-[6px] border-[#222930] rounded-[48px] shadow-[0_25px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden relative">
            {/* iOS Dynamic Island */}
            <div className="w-full pt-3 px-6 flex items-center justify-between text-white text-[11px] font-mono z-20 flex-shrink-0">
              <span className="font-semibold">9:41</span>
              <div className="w-24 h-4.5 bg-black rounded-full flex items-center justify-center border border-white/10">
                <div className="w-2 h-2 rounded-full bg-emerald-500/80 mr-1" />
              </div>
              <div className="flex items-center gap-1 text-gray-300">
                <Signal className="w-3 h-3" />
                <Wifi className="w-3 h-3" />
                <Battery className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Mobile Header Bar */}
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/[0.08] flex-shrink-0 z-20 bg-[#090d10]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-xs">
                  HM
                </div>
                <span className="text-xs font-bold text-white">HealthMate IIM SBP</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                Monday Mess
              </span>
            </div>

            {/* Mobile Scrollable Viewport */}
            <div className="flex-1 overflow-y-auto p-4 pb-24 scrollbar-none">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                >
                  {renderContent()}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Smartphone Bottom Navigation Bar */}
            <MobileNav
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onScanClick={() => setIsScanModalOpen(true)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
