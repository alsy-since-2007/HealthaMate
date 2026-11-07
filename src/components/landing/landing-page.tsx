'use client';

import React from 'react';
import { LandingNavbar } from './landing-navbar';
import { LandingHero } from './landing-hero';
import { HowItWorksSection } from './how-it-works';
import { KeyFeaturesSection } from './key-features';
import { ProductShowcaseSection } from './product-showcase';
import { FaqSection } from './faq-section';
import { LandingFooter } from './landing-footer';

export function LandingPage() {
  return (
    <div className="landing-shell premium-shell min-h-screen flex flex-col selection:bg-[var(--accent)] selection:text-foreground">
      <LandingNavbar />
      <LandingHero />
      <HowItWorksSection />
      <KeyFeaturesSection />
      <ProductShowcaseSection />
      <FaqSection />
      <LandingFooter />
    </div>
  );
}
