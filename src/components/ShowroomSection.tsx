import { localizeRecord } from '../language/catalog';
import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { CatalogManager } from '../services/catalogManager';
import { ProductImage } from './ProductImage';
import { useLanguage } from '../language/translations';
import type { ProductVariant } from '../types';

interface ShowroomSectionProps {
  onSelectVariantForLead?: (variantKey: string) => void;
  onBuildClick?: () => void;
}

export const ShowroomSection: React.FC<ShowroomSectionProps> = ({
  onSelectVariantForLead,
  onBuildClick
}) => {
  const { t, isRtl, formatNumber, lang } = useLanguage();
  const [storedProducts, setProducts] = useState<ProductVariant[]>(() => CatalogManager.getProducts());
  const products = storedProducts.map(product => localizeRecord(product, lang));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoScrollActive, setIsAutoScrollActive] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(5);

  // Swipe / Drag state
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Subscribe to live Admin changes (add, edit, delete products)
  useEffect(() => {
    return CatalogManager.subscribe(() => {
      const updated = CatalogManager.getProducts();
      setProducts(updated);
    });
  }, []);

  const totalProducts = products.length;
  const safeIndex = totalProducts === 0 ? 0 : currentIndex >= totalProducts ? 0 : currentIndex;
  const currentProduct = products[safeIndex] || null;
  const prevIndex = totalProducts === 0 ? 0 : (safeIndex - 1 + totalProducts) % totalProducts;
  const nextIndex = totalProducts === 0 ? 0 : (safeIndex + 1) % totalProducts;

  const prevProduct = products[prevIndex] || null;
  const nextProduct = products[nextIndex] || null;

  // 5-second auto-swapper
  useEffect(() => {
    if (!isAutoScrollActive || isHovered || isDragging || totalProducts <= 1) return;

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          setCurrentIndex((idx) => (idx + 1) % totalProducts);
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isAutoScrollActive, isHovered, isDragging, safeIndex, totalProducts]);

  const handlePrev = () => {
    if (totalProducts <= 1) return;
    setCurrentIndex((prev) => (prev === 0 ? totalProducts - 1 : prev - 1));
    setSecondsRemaining(5);
    setDragOffset(0);
  };

  const handleNext = () => {
    if (totalProducts <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalProducts);
    setSecondsRemaining(5);
    setDragOffset(0);
  };

  const handleSelect = (idx: number) => {
    setCurrentIndex(idx);
    setSecondsRemaining(5);
    setDragOffset(0);
  };

  // Touch Swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchEndXRef.current = e.touches[0].clientX;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    touchEndXRef.current = e.touches[0].clientX;
    const diff = touchEndXRef.current - touchStartXRef.current;
    setDragOffset(diff);
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current !== null && touchEndXRef.current !== null) {
      const diff = touchEndXRef.current - touchStartXRef.current;
      if (diff > 40) {
        handlePrev();
      } else if (diff < -40) {
        handleNext();
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };

  // Mouse Drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    touchStartXRef.current = e.clientX;
    touchEndXRef.current = e.clientX;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || touchStartXRef.current === null) return;
    touchEndXRef.current = e.clientX;
    const diff = touchEndXRef.current - touchStartXRef.current;
    setDragOffset(diff);
  };

  const handleMouseUp = () => {
    if (isDragging && touchStartXRef.current !== null && touchEndXRef.current !== null) {
      const diff = touchEndXRef.current - touchStartXRef.current;
      if (diff > 40) {
        handlePrev();
      } else if (diff < -40) {
        handleNext();
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    if (isDragging) {
      handleMouseUp();
    }
    setIsHovered(false);
  };

  // Graceful Empty State when no products have been added yet in production
  if (totalProducts === 0 || !currentProduct) {
    return (
      <section
        id="showroom"
        className="h-[100dvh] max-h-[100dvh] w-full snap-start snap-always relative flex flex-col justify-between overflow-hidden bg-[#FAF7F2] text-[#1D2B22] pt-14 sm:pt-16 pb-3 px-3 sm:px-8 select-none"
      >
        <div className="relative z-10 flex items-center justify-between border-b border-[#E8E0D2] pb-1.5 text-[11px] sm:text-xs font-display text-[#756A5B]">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3E8] text-[#1B4332] font-semibold border border-[#D5E6D2]">
              {t("site.showroomSectionTag")}
            </span>
            <span className="text-[#8C8070]">
              {isRtl ? 'ویترین اختصاصی جارمو' : 'Jaarmo Production Showroom'}
            </span>
          </div>
          <span className="text-[#A26D34] font-medium">
            {isRtl ? 'مدیریت محصولات از پنل ادمین' : 'Admin Controlled'}
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 max-w-lg mx-auto">
          <div className="w-20 h-20 rounded-3xl bg-white border-2 border-[#E0D5C3] flex items-center justify-center text-4xl shadow-md mb-4">
            🏺
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#173B28] mb-2 font-display">
            {isRtl ? 'ویترین محصولات آماده بارگذاری است' : 'Showroom Ready for Products'}
          </h2>
          <p className="text-xs sm:text-sm text-[#7A6D5C] leading-relaxed mb-6 font-sans-clean">
            {isRtl
              ? 'هنوز هیچ محصولی در سیستم ثبت نشده است. از طریق پنل مدیریت می‌توانید محصولات، تصاویر و قیمت‌های واقعی را ثبت کنید یا قالب پایه را با یک کلیک درج نمایید.'
              : 'No products have been added yet. Sign in to the Admin Portal to add your real production products and pricing, or insert the starter template with one click.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="#admin"
              className="px-6 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95 inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[#8CB84B]" />
              <span>{isRtl ? 'ورود به پنل مدیریت برای افزودن محصولات' : 'Go to Admin Portal to Add Products'}</span>
            </a>
            <button
              onClick={onBuildClick}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#EFE8DA] border border-[#DDD3C2] text-[#173B28] font-bold text-xs sm:text-sm transition-all"
            >
              {isRtl ? 'ساخت شیشه سفارشی' : 'Build Custom Jar'}
            </button>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-[#E8E0D2] pt-1.5 text-[11px] sm:text-xs font-display text-[#706453]">
          <span>{t("store.title")}</span>
          <a href="#admin" className="text-[#173B28] font-bold hover:underline">
            {isRtl ? 'پنل مدیریت' : 'Admin Portal'}
          </a>
        </div>
      </section>
    );
  }

  return (
    <section
      id="showroom"
      className="h-[100dvh] max-h-[100dvh] w-full snap-start snap-always relative flex flex-col justify-between overflow-hidden bg-[#FAF7F2] text-[#1D2B22] pt-14 sm:pt-16 pb-2 sm:pb-3 px-3 sm:px-8 lg:px-12 select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      {/* Top Section Header */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#E8E0D2] pb-1.5 text-[11px] sm:text-xs font-display text-[#756A5B]">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-[#EBF3E8] text-[#1B4332] font-semibold border border-[#D5E6D2]">
            {t("site.showroomSectionTag")}
          </span>
          <span className="text-[#8C8070] hidden sm:inline">
            {formatNumber(totalProducts)} {t("site.showroomCuratedCount")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onBuildClick}
            className="text-[11px] sm:text-xs text-[#245E35] font-bold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{t("site.showroomBuildButton")}</span>
          </button>
        </div>
      </div>

      {/* Main Showcase Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center min-h-0 w-full my-auto py-1 sm:py-2">

        {/* Dynamic Product Info */}
        <div className="text-center mb-1.5 sm:mb-2 max-w-xl mx-auto w-full transition-opacity duration-300 px-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EAE2D2] text-[#5A4D3E] text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-1">
            <span>{currentProduct.tagline || currentProduct.subtitle}</span>
          </div>

          <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-bold text-[#173B28] tracking-tight truncate">
            {currentProduct.name}
          </h2>

          <p className="text-[11px] sm:text-xs text-[#6B5E4F] font-sans-clean line-clamp-1 max-w-md mx-auto mt-0.5">
            {currentProduct.description}
          </p>

          {currentProduct.price && currentProduct.price > 0 && (
            <div className="mt-1">
              <span className="text-xs sm:text-sm font-bold text-[#245E35] font-sans-clean">
                {formatNumber(currentProduct.price)} {t("site.toman")}
              </span>
            </div>
          )}
        </div>

        {/* 3-Card Carousel Track */}
        <div
          className="relative w-full max-w-4xl h-[52vh] sm:h-[58vh] max-h-[460px] flex items-center justify-center cursor-grab active:cursor-grabbing"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        >
          {/* Previous Product (Peeking Left) */}
          {prevProduct && totalProducts > 1 && (
            <div
              onClick={handlePrev}
              className="absolute left-1/2 top-1/2 h-[72%] sm:h-[78%] aspect-square max-w-[340px] max-h-[340px] rounded-2xl sm:rounded-3xl bg-white border border-[#E7DFCF] p-2 sm:p-3 shadow-md opacity-45 hover:opacity-85 transition-all duration-300 cursor-pointer flex flex-col items-center justify-center z-10 overflow-hidden"
              title={`Previous: ${prevProduct.name}`}
              style={{
                transform: `translate(calc(-50% - 66% + ${isDragging ? dragOffset * 0.35 : 0}px), -50%) scale(0.82)`,
                transition: isDragging ? 'none' : 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease'
              }}
            >
              <div className="w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-[#FBF8F1] flex items-center justify-center">
                <ProductImage product={prevProduct} size="normal" />
              </div>
              <div className="mt-1 text-center font-display text-[11px] sm:text-xs text-[#786E61] truncate w-full px-1">
                {prevProduct.name}
              </div>
            </div>
          )}

          {/* Current Active Product (Center) */}
          <div
            className="absolute left-1/2 top-1/2 h-[88%] sm:h-[94%] aspect-square max-w-[440px] max-h-[440px] rounded-3xl sm:rounded-4xl bg-white border-2 sm:border-4 border-white p-2.5 sm:p-4 shadow-xl sm:shadow-2xl z-20 flex flex-col items-center justify-center group overflow-hidden"
            style={{
              transform: `translate(calc(-50% + ${isDragging ? dragOffset : 0}px), -50%) scale(1)`,
              transition: isDragging ? 'none' : 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div className="w-full h-full rounded-2xl sm:rounded-3xl overflow-hidden bg-[#FAF6EE] shadow-inner flex items-center justify-center relative">
              <ProductImage product={currentProduct} size="large" className="transition-transform duration-500 group-hover:scale-105" />
            </div>
          </div>

          {/* Next Product (Peeking Right) */}
          {nextProduct && totalProducts > 1 && (
            <div
              onClick={handleNext}
              className="absolute left-1/2 top-1/2 h-[72%] sm:h-[78%] aspect-square max-w-[340px] max-h-[340px] rounded-2xl sm:rounded-3xl bg-white border border-[#E7DFCF] p-2 sm:p-3 shadow-md opacity-45 hover:opacity-85 transition-all duration-300 cursor-pointer flex flex-col items-center justify-center z-10 overflow-hidden"
              title={`Next: ${nextProduct.name}`}
              style={{
                transform: `translate(calc(-50% + 66% + ${isDragging ? dragOffset * 0.35 : 0}px), -50%) scale(0.82)`,
                transition: isDragging ? 'none' : 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease'
              }}
            >
              <div className="w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-[#FBF8F1] flex items-center justify-center">
                <ProductImage product={nextProduct} size="normal" />
              </div>
              <div className="mt-1 text-center font-display text-[11px] sm:text-xs text-[#786E61] truncate w-full px-1">
                {nextProduct.name}
              </div>
            </div>
          )}

          {/* Left Arrow Button */}
          {totalProducts > 1 && (
            <button
              onClick={handlePrev}
              aria-label="Previous Product"
              className="absolute left-0.5 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-white border border-[#D8CEBD] text-[#173B28] flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Right Arrow Button */}
          {totalProducts > 1 && (
            <button
              onClick={handleNext}
              aria-label="Next Product"
              className="absolute right-0.5 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-white border border-[#D8CEBD] text-[#173B28] flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
        </div>

        {/* Minimal Indicators / Dots */}
        {totalProducts > 1 && (
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-1 sm:mt-2 max-w-full overflow-x-auto py-1">
            {products.map((prod, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={prod.id + idx}
                  onClick={() => handleSelect(idx)}
                  aria-label={`Select ${prod.name}`}
                  className={`transition-all duration-300 rounded-full cursor-pointer shrink-0 ${
                    isSelected
                      ? 'w-6 sm:w-8 h-2 sm:h-2.5 bg-[#173B28]'
                      : 'w-2 sm:w-2.5 h-2 sm:h-2.5 bg-[#D5CBBA] hover:bg-[#A89C89]'
                  }`}
                />
              );
            })}
          </div>
        )}

      </div>

      {/* Bottom Swapper Controls & 5-Second Auto-Scroll Bar */}
      <div className="relative z-10 flex items-center justify-between border-t border-[#E8E0D2] pt-1.5 text-[11px] sm:text-xs font-display">

        {/* Left: Product Counter */}
        <div className="flex items-center gap-1.5 text-[#706453] font-semibold">
          <span>{safeIndex + 1 < 10 ? `0${safeIndex + 1}` : safeIndex + 1}</span>
          <span className="text-[#B3A796]">/</span>
          <span>{totalProducts < 10 ? `0${totalProducts}` : totalProducts}</span>
        </div>

        {/* Center: 5-Second Auto-Scroll Progress & Pause */}
        <div className="flex items-center gap-2.5">
          {totalProducts > 1 && (
            <button
              onClick={() => setIsAutoScrollActive(!isAutoScrollActive)}
              className="flex items-center gap-1 text-[11px] sm:text-xs text-[#6A5E4E] hover:text-[#173B28] transition-colors font-medium cursor-pointer"
              title={isAutoScrollActive ? t("site.showroomPause") : t("site.showroomResume")}
            >
              {isAutoScrollActive ? (
                <>
                  <Pause className="w-3 h-3 text-[#173B28]" />
                  <span className="hidden sm:inline">{t("site.showroomAutoScroll")}</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 text-[#7DB04B]" />
                  <span className="hidden sm:inline">{t("site.showroomResume")}</span>
                </>
              )}
            </button>
          )}

          {isAutoScrollActive && !isHovered && totalProducts > 1 && (
            <div className="w-16 sm:w-24 h-1.5 bg-[#E2D9C8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#7DB04B] transition-all duration-1000 ease-linear rounded-full"
                style={{ width: `${(secondsRemaining / 5) * 100}%` }}
              />
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBuildClick}
            className="text-[11px] sm:text-xs text-[#173B28] font-bold hover:underline transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-[#7DB04B]" />
            <span>{t("site.showroomMakeYours")}</span>
          </button>
          <span className="text-[#D3C7B5]">·</span>
          <button
            onClick={() => onSelectVariantForLead && onSelectVariantForLead(currentProduct.id)}
            className="text-[11px] sm:text-xs text-[#706453] hover:text-[#173B28] font-medium transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>{t("site.showroomContactConcierge")}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
