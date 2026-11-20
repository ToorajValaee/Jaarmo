import React, { useState } from 'react';
import { ChevronDown, Sparkles, ShieldCheck, Leaf, Heart } from 'lucide-react';
import { useLanguage } from '../language/translations';

interface HeroSectionProps {
  onBuildClick?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onBuildClick }) => {
  const { t, isRtl } = useLanguage();

  // Hero Background Paths (user places their hero background in public/images/hero-bg.png or hero.png)
  const candidateHeroBgPaths = [
    '/images/hero-bg.png',
    '/images/hero-bg.jpg',
    '/images/hero-bg.webp',
  ];
  const [heroBgIndex, setHeroBgIndex] = useState(0);
  const [heroBgFailed, setHeroBgFailed] = useState(false);

  // Optional illustration/product artwork from files
  const candidateIllustrationPaths = [
    '/images/hero-illustration.png',
    '/images/hero-product.png',
    '/images/illustration.png',
    '/hero-illustration.png'
  ];
  const [illustrationIndex, setIllustrationIndex] = useState(0);
  const [illustrationFailed, setIllustrationFailed] = useState(false);

  const handleHeroBgError = () => {
    if (heroBgIndex < candidateHeroBgPaths.length - 1) {
      setHeroBgIndex((prev) => prev + 1);
    } else {
      setHeroBgFailed(true);
    }
  };

  const handleIllustrationError = () => {
    if (illustrationIndex < candidateIllustrationPaths.length - 1) {
      setIllustrationIndex((prev) => prev + 1);
    } else {
      setIllustrationFailed(true);
    }
  };

  const currentHeroBg = candidateHeroBgPaths[heroBgIndex];
  const currentIllustration = candidateIllustrationPaths[illustrationIndex];

  return (
    <section
      id="hero"
      className="h-[100dvh] max-h-[100dvh] w-full snap-start snap-always relative flex flex-col justify-between overflow-hidden bg-[#FBF8F1] text-[#1D2B22] pt-14 sm:pt-16 pb-2 sm:pb-3 px-3 sm:px-8 lg:px-12"
    >
      {/* 1. Full Hero Background (Clean raster image from files, ZERO unnecessary SVGs) */}
      {!heroBgFailed && (
        <div className="absolute inset-0 w-full h-full pointer-events-none -z-0 overflow-hidden">
          <img
            src={currentHeroBg}
            alt="Hero Background"
            onError={handleHeroBgError}
            className="w-full h-full object-cover object-center opacity-60 sm:opacity-75 transition-opacity duration-700"
          />
          {/* Subtle warm tint overlay to keep text crisp & readable */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#FBF8F1]/75 via-[#FBF8F1]/45 to-[#FBF8F1]/85" />
        </div>
      )}

      {/* Top Section Indicator */}
      <div className="relative z-10 flex items-center justify-between text-[11px] sm:text-xs font-display text-[#667064] tracking-wide pt-1">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-[#EBF3E8] text-[#1B4332] font-semibold border border-[#D5E6D2]">
            {t("site.heroSectionTag")}
          </span>
          <span className="hidden sm:inline font-medium text-[#7D7365]">
            {t("site.heroHouseTagline")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#A06E38] font-medium text-[11px] sm:text-xs">
          <span>{t("site.heroGlassBadge")}</span>
          <span className="w-2 h-2 rounded-full bg-[#7DB04B]" />
        </div>
      </div>

      {/* Main Hero Content (Engineered to fit 100% within mobile viewport without ANY scrolling) */}
      <div className="relative z-10 max-w-7xl mx-auto w-full flex-1 flex flex-col justify-center my-auto py-1 sm:py-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 lg:gap-10 items-center">

          {/* Left / Main Text Column */}
          <div className={`lg:col-span-7 flex flex-col items-center ${isRtl ? 'lg:items-start text-center lg:text-right' : 'lg:items-start text-center lg:text-left'}`}>

            {/* Slogan Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-[#FEF6E4]/90 border border-[#F5E2B5] text-[#8C5E1A] text-[10px] sm:text-xs font-display font-semibold mb-1.5 sm:mb-2.5 shadow-2xs">
              <Sparkles className="w-3 h-3 text-[#E59336]" />
              <span>{t("site.heroNaturalPill")}</span>
            </div>

            {/* Headline */}
            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-[#173B28] leading-[0.95] mb-1 sm:mb-2">
              {isRtl ? 'جارمو' : 'jaarmo'}
            </h1>

            {/* Tagline */}
            <p className="font-display text-lg sm:text-2xl lg:text-3xl text-[#2D5A3E] font-medium mb-1 sm:mb-2">
              {t("site.heroSubtitle")}
            </p>

            {/* Concise Description */}
            <p className="text-[11px] sm:text-sm text-[#4B5E52] font-sans-clean max-w-md lg:max-w-lg mb-2 sm:mb-4 leading-snug sm:leading-relaxed">
              {t("site.heroDescription")}
            </p>

            {/* Feature Chips */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5 sm:gap-2 mb-3 sm:mb-5 text-[10px] sm:text-xs font-display text-[#4A3F33]">
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-[#E5DEC7] shadow-2xs">
                <ShieldCheck className="w-3 h-3 text-[#7DB04B]" />
                <span>{t("site.heroFeatureGlass")}</span>
              </div>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-[#E5DEC7] shadow-2xs">
                <Leaf className="w-3 h-3 text-[#2E7D32]" />
                <span>{t("site.heroFeatureZero")}</span>
              </div>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-[#E5DEC7] shadow-2xs">
                <Heart className="w-3 h-3 text-[#E59336]" />
                <span>{t("site.heroFeatureEnergy")}</span>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 sm:gap-3">
              <a
                href="#build"
                onClick={(e) => {
                  if (onBuildClick) {
                    e.preventDefault();
                    onBuildClick();
                  }
                }}
                className="px-5 sm:px-7 py-2.5 sm:py-3 rounded-full btn-forest text-white font-display font-semibold text-xs sm:text-sm tracking-wide shadow-sm hover:scale-105 active:scale-95 transition-transform flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E5C170]" />
                <span>{t("site.heroCtaBuild")}</span>
              </a>
              <a
                href="#showroom"
                className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-white/90 hover:bg-white border border-[#D8CEBE] text-[#173B28] font-display font-semibold text-xs sm:text-sm transition-all shadow-2xs"
              >
                {t("site.heroCtaShowroom")}
              </a>
            </div>

          </div>

          {/* Right Column: Frameless Illustration / Product Image (Only rendered if raster image exists in files) */}
          <div className="lg:col-span-5 hidden lg:flex flex-col items-center justify-center relative">
            {!illustrationFailed && (
              <div className="relative flex items-center justify-center w-full">
                <div className="absolute w-64 h-64 rounded-full bg-[#FCE8B3]/50 blur-3xl -z-10" />
                <img
                  src={currentIllustration}
                  alt="Jaarmo Product Illustration"
                  onError={handleIllustrationError}
                  className="max-h-[320px] xl:max-h-[380px] w-auto object-contain select-none transition-transform duration-500 hover:scale-105"
                  style={{
                    filter: 'drop-shadow(0 20px 25px rgba(23, 59, 40, 0.15))'
                  }}
                />
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Bottom Scroll Cue */}
      <div className="relative z-10 flex flex-col items-center justify-center text-[#7F8B81] text-[10px] sm:text-xs font-display pb-0.5 sm:pb-1">
        <a href="#showroom" className="flex flex-col items-center gap-0.5 hover:text-[#173B28] transition-colors cursor-pointer">
          <span className="font-semibold tracking-wider uppercase">{t("site.heroSwipeCue")}</span>
          <ChevronDown className="w-3.5 h-3.5 animate-bounce text-[#7DB04B]" />
        </a>
      </div>
    </section>
  );
};
