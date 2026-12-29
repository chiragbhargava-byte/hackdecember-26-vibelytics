import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { EnginesShowcase } from "@/components/landing/EnginesShowcase";
import { GemmaSection } from "@/components/landing/GemmaSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { FieldCtaSection } from "@/components/landing/FieldCtaSection";
import { Footer } from "@/components/layout/Footer";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ground text-ink">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <GemmaSection />
        <FeaturesSection />
        <EnginesShowcase />
        <HowItWorksSection />
        <FieldCtaSection />
      </main>
      <Footer />
    </div>
  );
}
