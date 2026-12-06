import React, { useEffect, useState } from 'react';
import { getShared, subscribeShared } from '../services/sharedData';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  variant?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
  variant = 'dark'
}) => {
  const [customLogo, setCustomLogo] = useState(() => getShared<{ logoUrl?: string }>('appearance')?.logoUrl || '');
  const [imgSrcIndex, setImgSrcIndex] = useState(0);
  const [allFailed, setAllFailed] = useState(false);
  useEffect(() => subscribeShared(() => {
    setCustomLogo(getShared<{ logoUrl?: string }>('appearance')?.logoUrl || '');
    setImgSrcIndex(0);
    setAllFailed(false);
  }), []);

  const candidatePaths = [
    ...(customLogo ? [customLogo] : []),
    '/images/logo.png', '/images/logo.webp', '/images/logo.jpg', '/images/logo.jpeg', '/images/logo.svg',
  ];

  const handleImageError = () => {
    if (imgSrcIndex < candidatePaths.length - 1) {
      setImgSrcIndex((prev) => prev + 1);
    } else {
      setAllFailed(true);
    }
  };

  // Dimensions for frameless logo
  const imgHeightClasses = {
    sm: 'h-7 sm:h-8 max-w-[120px]',
    md: 'h-9 sm:h-10 max-w-[160px]',
    lg: 'h-14 sm:h-16 max-w-[220px]',
    xl: 'h-16 sm:h-20 max-w-[260px]'
  }[size];

  const currentPath = candidatePaths[imgSrcIndex];

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {/* Pure Frameless Logo Graphic (Direct image from public/images/logo.png) */}
      {!allFailed && currentPath ? (
        <img
          src={currentPath}
          alt="Jaarmo Logo"
          onError={handleImageError}
          className={`${imgHeightClasses} w-auto object-contain select-none transition-transform`}
        />
      ) : (
        /* Minimal clean frameless wordmark fallback if file is not loaded */
        <span
          className={`font-display font-bold tracking-tight leading-none ${
            size === 'sm'
              ? 'text-xl'
              : size === 'md'
              ? 'text-2xl'
              : size === 'lg'
              ? 'text-3xl'
              : 'text-4xl'
          } ${variant === 'dark' ? 'text-[#173B28]' : 'text-white'}`}
        >
          jaarmo
        </span>
      )}

      {/* Optional Brand Text (Only shown if showText is true) */}
      {showText && (
        <div className="flex flex-col text-left select-none">
          <span
            className={`font-display font-bold tracking-tight leading-none ${
              size === 'sm'
                ? 'text-lg'
                : size === 'md'
                ? 'text-2xl'
                : size === 'lg'
                ? 'text-3xl'
                : 'text-4xl'
            } ${variant === 'dark' ? 'text-[#173B28]' : 'text-white'}`}
          >
            jaarmo
          </span>
          <span
            className={`text-[9px] uppercase tracking-[0.2em] font-sans-clean font-bold mt-0.5 ${
              variant === 'dark' ? 'text-[#8A7558]' : 'text-[#D0E2C8]'
            }`}
          >
            Good Nuts · Brighter Days
          </span>
        </div>
      )}
    </div>
  );
};
