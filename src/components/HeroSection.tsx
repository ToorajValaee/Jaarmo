import { getShared, subscribeShared } from '../services/sharedData';
import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Sparkles, ShieldCheck, Leaf, Heart } from 'lucide-react';
import { useLanguage } from '../language/translations';

interface HeroSectionProps {
  onBuildClick?: () => void;
}

type HeroBackgroundFit = 'cover' | 'contain' | 'stretch' | 'tile' | 'zoom';

function textNeedsLightColor(image: HTMLImageElement, opacity: number, fit: HeroBackgroundFit, boxWidth: number, boxHeight: number) {
  if (!image.naturalWidth || !image.naturalHeight) return false;
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return false;

  const boxAspect = boxWidth && boxHeight ? boxWidth / boxHeight : window.innerWidth / window.innerHeight;
  context.fillStyle = 'rgb(251,248,241)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalAlpha = opacity;
  if (fit === 'contain') {
    const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  } else if (fit === 'stretch' || fit === 'tile') {
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  } else {
    const zoom = fit === 'zoom' ? 1.2 : 1;
    const cropWidth = Math.min(image.naturalWidth, image.naturalHeight * boxAspect) / zoom;
    const cropHeight = Math.min(image.naturalHeight, image.naturalWidth / boxAspect) / zoom;
    context.drawImage(image, (image.naturalWidth - cropWidth) / 2, (image.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  }
  context.globalAlpha = 1;

  // The hero copy sits in the left column on desktop and near the center on mobile.
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const endX = window.innerWidth >= 1024 ? 30 : 46;
  let brightness = 0, samples = 0;
  for (let y = 8; y < 42; y += 2) for (let x = 2; x < endX; x += 2) {
    const index = (y * canvas.width + x) * 4;
    // Canvas pixels already include the background opacity after compositing.
    const alpha = pixels[index + 3] / 255;
    const red = pixels[index] * alpha + 251 * (1 - alpha);
    const green = pixels[index + 1] * alpha + 248 * (1 - alpha);
    const blue = pixels[index + 2] * alpha + 241 * (1 - alpha);
    brightness += red * 0.2126 + green * 0.7152 + blue * 0.0722;
    samples++;
  }
  return samples > 0 && brightness / samples < 145;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onBuildClick }) => {
  const { t, isRtl } = useLanguage();

  const [appearance, setAppearance] = useState(() => getShared<{heroBackgroundUrl?: string;heroMobileBackgroundUrl?: string;heroBackgroundOpacity?: number;heroBackgroundFit?:HeroBackgroundFit;heroTextEnabled?:boolean}>('appearance'));
  const [isMobileHero, setIsMobileHero] = useState(() => window.matchMedia('(max-width: 639px)').matches);
  const desktopBackground = appearance?.heroBackgroundUrl || '';
  const background = isMobileHero && appearance?.heroMobileBackgroundUrl ? appearance.heroMobileBackgroundUrl : desktopBackground;
  const backgroundOpacity = Math.max(0, Math.min(100, appearance?.heroBackgroundOpacity ?? 65)) / 100;
  const backgroundFit: HeroBackgroundFit = appearance?.heroBackgroundFit && ['cover','contain','stretch','tile','zoom'].includes(appearance.heroBackgroundFit) ? appearance.heroBackgroundFit : 'cover';
  const heroTextEnabled = appearance?.heroTextEnabled !== false;
  const [lightHeroText, setLightHeroText] = useState(false);
  const heroBackgroundRef = useRef<HTMLImageElement>(null);
  const heroBackgroundContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => subscribeShared(() => { setAppearance(getShared<{heroBackgroundUrl?: string;heroMobileBackgroundUrl?:string;heroBackgroundOpacity?: number;heroBackgroundFit?:HeroBackgroundFit;heroTextEnabled?:boolean}>('appearance')); }), []);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobileHero(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  // Hero Background Paths (user places their hero background in public/images/hero-bg.png or hero.png)
  const candidateHeroBgPaths = background ? [background] : ['/images/hero-bg.png', '/images/hero-bg.jpg', '/images/hero-bg.webp'];
  const [heroBgIndex, setHeroBgIndex] = useState(0);
  const [heroBgFailed, setHeroBgFailed] = useState(false);
  useEffect(() => { setHeroBgIndex(0); setHeroBgFailed(false); }, [background]);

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
  const updateTextTone = (image = heroBackgroundRef.current) => {
    const container = heroBackgroundContainerRef.current;
    if (image?.complete && image.naturalWidth && container) {
      setLightHeroText(textNeedsLightColor(image, backgroundOpacity, backgroundFit, container.clientWidth, container.clientHeight));
    }
  };
  useEffect(() => {
    updateTextTone();
    const handleResize = () => updateTextTone();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [backgroundOpacity, backgroundFit, currentHeroBg, heroBgFailed]);
  const primaryTextColor = lightHeroText ? '#FFFFFF' : '#173B28';
  const secondaryTextColor = lightHeroText ? '#F5F5F1' : '#4B5E52';
  const textShadow = lightHeroText ? '0 1px 5px rgba(0,0,0,.78)' : '0 1px 3px rgba(255,255,255,.72)';

  return (
    <section
      id="hero"
      className="h-[100dvh] max-h-[100dvh] w-full snap-start snap-always relative flex flex-col justify-between overflow-hidden bg-[#FBF8F1] text-[#1D2B22] pt-14 sm:pt-16 pb-2 sm:pb-3 px-3 sm:px-8 lg:px-12"
    >
      {/* 1. Full Hero Background (Clean raster image from files, ZERO unnecessary SVGs) */}
      {!heroBgFailed && (
        <div ref={heroBackgroundContainerRef} className="absolute inset-0 w-full h-full pointer-events-none -z-0 overflow-hidden">
          {backgroundFit === 'tile' && <div className="absolute inset-0" style={{ backgroundImage: `url(${JSON.stringify(currentHeroBg)})`, backgroundRepeat: 'repeat', backgroundSize: 'auto', opacity: backgroundOpacity }} />}
          <img
            src={currentHeroBg}
            alt="Hero Background"
            onError={handleHeroBgError}
            onLoad={event => updateTextTone(event.currentTarget)}
            ref={heroBackgroundRef}
            className={`w-full h-full object-center transition-opacity duration-700 ${backgroundFit === 'tile' ? 'absolute inset-0 opacity-0' : ''}`}
            style={backgroundFit === 'tile' ? undefined : { opacity: backgroundOpacity, objectFit: backgroundFit === 'stretch' ? 'fill' : backgroundFit === 'contain' ? 'contain' : 'cover', transform: backgroundFit === 'zoom' ? 'scale(1.2)' : undefined }}
          />
        </div>
      )}

      {/* Top Section Indicator */}
      {heroTextEnabled && <div className="relative z-10 flex items-center justify-between text-[11px] sm:text-xs font-display tracking-wide pt-1" style={{ color: secondaryTextColor, textShadow }}>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-[#EBF3E8] text-[#1B4332] font-semibold border border-[#D5E6D2]">
            {t("site.heroSectionTag")}
          </span>
          <span className="hidden sm:inline font-medium text-[#7D7365]">
            {t("site.heroHouseTagline")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-medium text-[11px] sm:text-xs" style={{ color: lightHeroText ? '#FFFFFF' : '#A06E38', textShadow }}>
          <span>{t("site.heroGlassBadge")}</span>
          <span className="w-2 h-2 rounded-full bg-[#7DB04B]" />
        </div>
      </div>}

      {/* Main Hero Content (Engineered to fit 100% within mobile viewport without ANY scrolling) */}
      <div className="relative z-10 max-w-7xl mx-auto w-full flex-1 flex flex-col justify-center my-auto py-1 sm:py-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 lg:gap-10 items-center">

          {/* Left / Main Text Column */}
          {heroTextEnabled && <div className={`lg:col-span-7 flex flex-col items-center ${isRtl ? 'lg:items-start text-center lg:text-right' : 'lg:items-start text-center lg:text-left'}`}>

            {/* Slogan Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-[#FEF6E4]/90 border border-[#F5E2B5] text-[#8C5E1A] text-[10px] sm:text-xs font-display font-semibold mb-1.5 sm:mb-2.5 shadow-2xs">
              <Sparkles className="w-3 h-3 text-[#E59336]" />
              <span>{t("site.heroNaturalPill")}</span>
            </div>

            {/* Headline */}
            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.95] mb-1 sm:mb-2" style={{ color: primaryTextColor, textShadow }}>
              {isRtl ? 'جارمو' : 'jaarmo'}
            </h1>

            {/* Tagline */}
            <p className="font-display text-lg sm:text-2xl lg:text-3xl font-medium mb-1 sm:mb-2" style={{ color: primaryTextColor, textShadow }}>
              {t("site.heroSubtitle")}
            </p>

            {/* Concise Description */}
            <p className="text-[11px] sm:text-sm font-sans-clean max-w-md lg:max-w-lg mb-2 sm:mb-4 leading-snug sm:leading-relaxed" style={{ color: secondaryTextColor, textShadow }}>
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

          </div>}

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
      {heroTextEnabled && <div className="relative z-10 flex flex-col items-center justify-center text-[10px] sm:text-xs font-display pb-0.5 sm:pb-1" style={{ color: secondaryTextColor, textShadow }}>
        <a href="#showroom" className="flex flex-col items-center gap-0.5 transition-colors cursor-pointer">
          <span className="font-semibold tracking-wider uppercase">{t("site.heroSwipeCue")}</span>
          <ChevronDown className="w-3.5 h-3.5 animate-bounce" style={{ color: lightHeroText ? '#D8F0B2' : '#7DB04B' }} />
        </a>
      </div>}
    </section>
  );
};
