import { useEffect } from 'react';
import { FeaturesSection } from '../sections/FeaturesSection';
import { HeroSection } from '../sections/HeroSection';
import { PortfolioSection } from '../sections/PortfolioSection';
import { PricingSection } from '../sections/PricingSection';
import { ProcessSection } from '../sections/ProcessSection';
import { TemplatesSection } from '../sections/TemplatesSection';
import { SITE_TITLE } from '../content/infoPages';

export function LandingPage() {
  useEffect(() => {
    document.title = SITE_TITLE;
  }, []);

  return (
    <>
      <HeroSection />
      <ProcessSection />
      <FeaturesSection />
      <TemplatesSection />
      <PortfolioSection />
      <PricingSection />
    </>
  );
}
