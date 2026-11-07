'use client';

import React, { useState, useEffect } from 'react';
import { Activity, Menu, X, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { ThemeToggle } from '@/components/theme-toggle';

export function LandingNavbar() {
  const { setViewStage, switchPersona } = useAppStore();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Analytics', href: '#analytics' },
    { label: 'Product UI', href: '#showcase' },
    { label: 'FAQ', href: '#faq' },
    { label: 'Contact', href: '#contact' }
  ];

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? 'bg-[var(--panel)]/80 backdrop-blur-xl border-b border-[var(--border)] shadow-[0_10px_30px_rgba(15,23,42,0.08)]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <a href="#" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.25),_rgba(15,118,110,0.25)_50%,_transparent_100%)] border border-[var(--primary-soft)] flex items-center justify-center text-[var(--primary)] shadow-[0_10px_25px_rgba(14,165,233,0.12)] group-hover:scale-105 transition-transform">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-[var(--text)] group-hover:text-[var(--primary)] transition-colors">
                  HealthMate
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--eyebrow)] border border-[var(--primary-soft)] text-[var(--primary)] font-mono font-medium">
                  IIM Sambalpur
                </span>
              </div>
            </div>
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs text-[var(--muted-strong)] font-medium">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => scrollToSection(e, link.href)}
              className="hover:text-[var(--text)] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-2.5">
          <ThemeToggle />

          <button
            onClick={() => switchPersona('alsy')}
            className="px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--primary)] border border-[var(--primary-soft)] bg-[var(--panel-soft)] hover:bg-[var(--panel-strong)] transition-all cursor-pointer flex items-center gap-1.5"
            title="Instant 1-Click Evaluator Access"
          >
            <span>Live Demo</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          <button
            onClick={() => setViewStage('login')}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--text)] hover:text-[var(--primary)] hover:bg-[var(--panel-soft)] transition-colors cursor-pointer"
          >
            Sign In
          </button>

          <button
            onClick={() => setViewStage('signup')}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--primary)] hover:brightness-110 text-foreground transition-all cursor-pointer shadow-[0_10px_20px_rgba(59,130,246,0.25)]"
          >
            Create Account
          </button>
        </div>

        <div className="flex sm:hidden items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-[var(--muted-strong)] hover:text-[var(--text)] hover:bg-[var(--panel-soft)]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="sm:hidden border-b border-[var(--border)] bg-[var(--panel)] px-4 py-4 space-y-3 shadow-xl">
          <nav className="flex flex-col gap-2 text-sm text-[var(--muted-strong)]">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => scrollToSection(e, link.href)}
                className="py-1.5 px-2 rounded-lg hover:bg-[var(--panel-soft)] hover:text-[var(--text)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-[var(--border)] flex flex-col gap-2">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                switchPersona('alsy');
              }}
              className="w-full py-2 rounded-xl text-xs font-semibold bg-[var(--panel-soft)] text-[var(--primary)] border border-[var(--primary-soft)] text-center"
            >
              Explore Live Demo
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setViewStage('signup');
                }}
                className="py-2 rounded-xl text-xs font-semibold bg-[var(--panel-soft)] text-[var(--text)] border border-[var(--border)] text-center"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setViewStage('login');
                }}
                className="py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-foreground text-center"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
