import React, { useState, useRef, useEffect } from 'react';
import { BrandLogo } from './BrandLogo';
import { Sparkles, Languages, ChevronDown, Check } from 'lucide-react';
import { useLanguage } from '../language/translations';

interface NavbarProps {
  onAdminClick?: () => void;
  onBuildClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onBuildClick }) => {
  const { lang, t, isRtl, availableLanguages, setLang } = useLanguage();
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentLangMeta = availableLanguages.find((l) => l.code === lang) || availableLanguages[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-[#FBF8F1]/95 backdrop-blur-md border-b border-[#EDE7DB] transition-all h-14 sm:h-16 flex items-center">
      <div className="max-w-7xl mx-auto px-3 sm:px-8 lg:px-12 w-full flex items-center justify-between">

        {/* Brand Logo */}
        <a href="#hero" className="flex items-center group cursor-pointer" title="Jaarmo Home">
          <BrandLogo size="md" showText={false} />
        </a>

        {/* Playful Nav Links */}
        <nav className="hidden md:flex items-center gap-1.5 bg-[#F3ECE0] p-1 rounded-full border border-[#E5DDCF] text-xs font-display">
          <a
            href="#hero"
            className="px-3.5 py-1.5 rounded-full text-[#173B28] hover:bg-white transition-all font-medium"
          >
            {t("site.navHouse")}
          </a>
          <a
            href="#showroom"
            className="px-3.5 py-1.5 rounded-full text-[#173B28] hover:bg-white transition-all font-medium"
          >
            {t("site.navShowroom")}
          </a>
          <a
            href="#build"
            onClick={(e) => {
              if (onBuildClick) {
                e.preventDefault();
                onBuildClick();
              }
            }}
            className="px-3.5 py-1.5 rounded-full bg-white text-[#173B28] shadow-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#7DB04B]" />
            <span>{t("site.navBuildYours")}</span>
          </a>
          <a
            href="#contact"
            className="px-3.5 py-1.5 rounded-full text-[#173B28] hover:bg-white transition-all font-medium"
          >
            {t("site.navContact")}
          </a>
        </nav>

        {/* Actions & Language Switch */}
        <div className="flex items-center gap-2">
          {/* Multi-language Selector Menu */}
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[#D5C6AA] hover:bg-[#EFE7DA] text-[#695A48] text-xs transition-colors cursor-pointer"
              title="تغییر زبان / Change Language"
            >
              <Languages className="w-3.5 h-3.5 text-[#173B28]" />
              <span className="font-semibold text-xs">{currentLangMeta.nativeName}</span>
              <ChevronDown className="w-3 h-3 text-[#8C8070]" />
            </button>

            {isLangMenuOpen && (
              <div
                className={`absolute top-full mt-1.5 ${
                  isRtl ? 'left-0' : 'right-0'
                } bg-white rounded-2xl border border-[#DFD5C4] shadow-lg py-1.5 z-50 min-w-[130px] animate-fadeIn`}
              >
                {availableLanguages.map((l) => {
                  const isSelected = l.code === lang;
                  return (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLang(l.code);
                        setIsLangMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-xs text-left flex items-center justify-between hover:bg-[#F7F2E8] transition-colors cursor-pointer ${
                        isSelected ? 'font-bold text-[#173B28] bg-[#F4EDE0]/60' : 'text-[#675B4B]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span>{l.flag}</span>
                        <span>{l.nativeName}</span>
                      </span>
                      {isSelected && <Check className="w-3 h-3 text-[#245E35]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <a
            href="#build"
            onClick={(e) => {
              if (onBuildClick) {
                e.preventDefault();
                onBuildClick();
              }
            }}
            className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-[#173B28] hover:bg-[#1E4E35] text-white font-display font-semibold text-xs tracking-wide shadow-xs hover:scale-102 active:scale-95 transition-transform flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#8CB84B]" />
            <span>{t("site.shopAndBuild")}</span>
          </a>
        </div>

      </div>
    </header>
  );
};
