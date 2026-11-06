'use client';

import React from 'react';
import { Activity, ShieldCheck, Mail, ArrowUp } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function LandingFooter() {
  const { setViewStage, switchPersona } = useAppStore();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer id="contact" className="border-t border-white/[0.08] bg-[#070a0e] pt-16 pb-12 text-xs text-gray-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Activity className="w-4 h-4" />
              </div>
              <span className="font-bold text-white text-base">HealthMate</span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              AI-Powered Personalized Nutrition Intelligence built specifically for Indian Institute of Management Sambalpur.
            </p>
            <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Restricted to @iimsambalpur.ac.in</span>
            </div>
          </div>

          {/* Platform Links */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Platform
            </h4>
            <ul className="space-y-1.5">
              <li>
                <a href="#features" className="hover:text-white transition-colors">Features</a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
              </li>
              <li>
                <a href="#showcase" className="hover:text-white transition-colors">Interface Preview</a>
              </li>
              <li>
                <button
                  onClick={() => switchPersona('alsy')}
                  className="hover:text-emerald-400 transition-colors text-left cursor-pointer"
                >
                  Live Interactive Demo
                </button>
              </li>
            </ul>
          </div>

          {/* Legal & Governance */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Compliance & Legal
            </h4>
            <ul className="space-y-1.5">
              <li>
                <a href="#privacy" onClick={() => switchPersona('alsy')} className="hover:text-white transition-colors">Privacy Policy</a>
              </li>
              <li>
                <a href="#terms" onClick={() => switchPersona('alsy')} className="hover:text-white transition-colors">Terms & Conditions</a>
              </li>
              <li>
                <a href="#cookies" onClick={() => switchPersona('alsy')} className="hover:text-white transition-colors">Cookie Policy</a>
              </li>
              <li>
                <a href="#data-usage" onClick={() => switchPersona('alsy')} className="hover:text-white transition-colors">Data Usage Policy</a>
              </li>
            </ul>
          </div>

          {/* Institutional Contact */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Campus Support
            </h4>
            <div className="space-y-1 text-xs text-gray-400 leading-relaxed">
              <p>Indian Institute of Management Sambalpur</p>
              <p>Basantpur, Sambalpur, Odisha 768025</p>
              <p className="flex items-center gap-1 text-emerald-400 pt-1 font-mono">
                <Mail className="w-3.5 h-3.5" />
                <span>healthmate@iimsambalpur.ac.in</span>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-gray-500 font-mono">
          <div>
            &copy; {new Date().getFullYear()} HealthMate &bull; Indian Institute of Management Sambalpur. All rights reserved.
          </div>
          <button
            onClick={scrollToTop}
            className="flex items-center gap-1 text-gray-400 hover:text-white cursor-pointer transition-colors"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
