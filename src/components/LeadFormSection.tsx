import React, { useState } from 'react';
import {
  Phone,
  Send,
  CheckCircle2,
  RefreshCw,
  Instagram,
  Send as TelegramIcon,
  MessageCircle,
  Share2,
  Linkedin,
  Lock
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useLanguage } from '../language/translations';
import type { LeadSubmission, ProductVariantKey } from '../types';

interface LeadFormSectionProps {
  selectedVariant: ProductVariantKey;
  onVariantChange: (variant: ProductVariantKey) => void;
  onLeadSaved: (newLead: LeadSubmission) => void;
  onNavigateToAdmin: () => void;
}

export const LeadFormSection: React.FC<LeadFormSectionProps> = ({
  selectedVariant,
  onLeadSaved,
  onNavigateToAdmin
}) => {
  const { t, isRtl } = useLanguage();
  const [mobileNumber, setMobileNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<LeadSubmission | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanNum = mobileNumber.replace(/\D/g, '');
    if (!cleanNum || cleanNum.length < 6) {
      setError(t('contact.invalidPhone'));
      return;
    }

    setIsSubmitting(true);
    setError('');

    const randomId = Math.floor(1000 + Math.random() * 9000);
    const newLead: LeadSubmission = {
      id: `JM-${new Date().getFullYear()}-${randomId}`,
      mobile: mobileNumber.trim(),
      countryCode: '',
      fullName: 'Direct Member',
      variantInterest: selectedVariant || 'all',
      inquiryType: 'vip_reserve',
      notes: 'Direct mobile inquiry',
      createdAt: new Date().toISOString(),
      status: 'new'
    };

    try {
      const stored = localStorage.getItem('jaarmo_leads');
      const list: LeadSubmission[] = stored ? JSON.parse(stored) : [];
      list.unshift(newLead);
      localStorage.setItem('jaarmo_leads', JSON.stringify(list));
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }

    onLeadSaved(newLead);

    setTimeout(() => {
      setIsSubmitting(false);
      setSubmittedLead(newLead);
    }, 350);
  };

  const handleReset = () => {
    setSubmittedLead(null);
    setMobileNumber('');
    setError('');
  };

  return (
    <section
      id="contact"
      className="h-[100dvh] max-h-[100dvh] w-full snap-start snap-always relative flex flex-col justify-between overflow-hidden bg-[#FBF8F1] text-[#1D2B22] pt-14 sm:pt-16 pb-2 sm:pb-3 px-3 sm:px-8 lg:px-12"
    >
      <div id="reserve" className="sr-only" aria-hidden="true" />
      {/* Top Section Indicator */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#E8E0D2] pb-1.5 text-[11px] sm:text-xs font-display text-[#756A5B]">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-[#EBF3E8] text-[#1B4332] font-semibold border border-[#D5E6D2]">
            {t("site.contactSectionTag")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#A26D34]">
          <span>{t("site.contactConciergeSubtitle")}</span>
        </div>
      </div>

      {/* Main Minimal Lead Section (Centered to fit 100% in viewport without scrolling) */}
      <div className="relative z-10 max-w-lg mx-auto w-full my-auto flex flex-col items-center justify-center py-1 sm:py-2 text-center">
        {submittedLead ? (
          /* Cheerful Confirmed State */
          <div className="card-cream-warm rounded-3xl p-5 sm:p-7 text-center shadow-lg border border-[#DCD0BE] w-full animate-fadeIn">
            <div className="w-12 h-12 rounded-full bg-[#EBF3E8] text-[#245E35] border-2 border-[#B9D8B1] flex items-center justify-center mx-auto mb-2.5">
              <CheckCircle2 className="w-6 h-6 text-[#2E7D32]" />
            </div>

            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#173B28] mb-1">
              {t("site.contactSuccessTitle")}
            </h3>

            <p className="text-xs sm:text-sm text-[#5B6B5F] font-sans-clean max-w-sm mx-auto mb-3">
              {t("site.contactSuccessDesc")}
            </p>

            {/* Frameless Brand Logo in Success View */}
            <div className="mx-auto mb-3 flex items-center justify-center">
              <BrandLogo size="md" showText={false} />
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E3D8C8] max-w-xs mx-auto text-center text-xs font-display mb-3.5 shadow-inner">
              <span className="text-[#847867]">{t("site.contactRegisteredLabel")} </span>
              <span className="text-[#173B28] font-bold font-sans-clean">{submittedLead.mobile}</span>
            </div>

            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-white border border-[#DCD3C4] text-[#173B28] text-xs font-display font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t("site.contactSendAnother")}</span>
            </button>
          </div>
        ) : (
          /* Minimal Form: Brand Logo (Frameless) + Mobile Input Box + Send Button */
          <div className="w-full flex flex-col items-center">

            {/* Frameless Brand Logo (NO FRAME, pure logo image from files) */}
            <div className="mb-2 sm:mb-3 flex items-center justify-center transition-transform hover:scale-105">
              <BrandLogo size="lg" showText={false} />
            </div>

            {/* Headline */}
            <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-[#173B28] mb-1 sm:mb-2 leading-tight">
              {t("site.contactHeadline")}
            </h2>

            <p className="text-[11px] sm:text-xs text-[#6C5F4E] font-display mb-3 sm:mb-5 max-w-md">
              {t("site.contactDescription")}
            </p>

            {/* Pure Mobile Number Input + Send Button */}
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-md flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5"
            >
              <div className="relative flex-1">
                <div className={`absolute ${isRtl ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-[#8C7A65] pointer-events-none`}>
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => {
                    setMobileNumber(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={t("site.contactPhonePlaceholder")}
                  className={`w-full ${isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'} py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white border-2 border-[#DFD6C5] text-[#173B28] font-display placeholder:text-[#A79C8C] focus:outline-none focus:border-[#173B28] text-sm sm:text-base shadow-inner transition-colors`}
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 sm:px-7 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-[#173B28] hover:bg-[#1E4D34] active:scale-95 text-white font-display font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
              >
                <span>{isSubmitting ? t("site.contactSubmitting") : t("site.contactSubmitButton")}</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {error && (
              <p className="mt-1.5 text-xs font-display text-[#C53030] bg-[#FFEEEE] px-3 py-1 rounded-full border border-[#FED7D7]">
                {error}
              </p>
            )}

            <span className="text-[10px] sm:text-[11px] font-display text-[#948774] mt-2.5 sm:mt-3">
              {t("site.contactNoSpamBadge")}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Footer Bar: Powered by badje.ir & Social Media Links */}
      <footer className="relative z-10 border-t border-[#E8E0D2] pt-2 text-[11px] sm:text-xs font-display text-[#847867]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3">

          {/* Left: Brand & Powered by badje.ir */}
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs">
            <span>{t("site.footerRights")}</span>
            <span>·</span>
            <a
              href="https://badje.ir"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#173B28] hover:underline"
              title="badje.ir"
            >
              <span>{t("site.footerPoweredBy")}</span>
              <span className="underline decoration-[#7DB04B] decoration-2 underline-offset-2">badje.ir</span>
            </a>
          </div>

          {/* Center: Social Media Links */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[#A39785] mr-0.5 hidden md:inline">{t("site.footerFollowUs")}</span>

            {/* Instagram */}
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[#4A3F32] hover:text-[#E1306C] flex items-center justify-center transition-all hover:scale-105 shadow-2xs"
            >
              <Instagram className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>

            {/* Telegram */}
            <a
              href="https://telegram.org"
              target="_blank"
              rel="noreferrer"
              aria-label="Telegram"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[#4A3F32] hover:text-[#229ED9] flex items-center justify-center transition-all hover:scale-105 shadow-2xs"
            >
              <TelegramIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>

            {/* WhatsApp */}
            <a
              href="https://whatsapp.com"
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[#4A3F32] hover:text-[#25D366] flex items-center justify-center transition-all hover:scale-105 shadow-2xs"
            >
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>

            {/* LinkedIn */}
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[#4A3F32] hover:text-[#0077B5] flex items-center justify-center transition-all hover:scale-105 shadow-2xs"
            >
              <Linkedin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>

            {/* X / Twitter */}
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="X (Twitter)"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[#4A3F32] hover:text-black flex items-center justify-center transition-all hover:scale-105 shadow-2xs"
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>
          </div>

          {/* Right: Discreet Admin Access */}
          <div className="flex items-center gap-1">
            <button
              onClick={onNavigateToAdmin}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-[11px] text-[#A59987] hover:text-[#173B28] hover:bg-[#EFE8DC] transition-colors cursor-pointer"
              title="Admin Portal (Password Protected)"
            >
              <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#A59987]" />
              <span>{t("admin.link")}</span>
            </button>
          </div>

        </div>
      </footer>
    </section>
  );
};
