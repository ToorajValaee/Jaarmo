import React, { useState, useEffect } from 'react';
import type { ProductVariant } from '../types';

interface ProductImageProps {
  product: ProductVariant;
  size?: 'normal' | 'large';
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  product,
  className = ''
}) => {
  const candidatePaths = [
    product.imageUrl,
    `/images/products/${product.id}.png`,
    `/images/products/${product.id}.jpg`,
    `/images/products/${product.id}.webp`,
    `/images/products/${product.id}.jpeg`,
    product.defaultImage
  ].filter(Boolean) as string[];

  const [pathIndex, setPathIndex] = useState(0);
  const [hasError, setHasError] = useState(false);

  useEffect(() => { setPathIndex(0); setHasError(false); }, [product.id, product.imageUrl]);

  const handleError = () => {
    if (pathIndex < candidatePaths.length - 1) {
      setPathIndex((prev) => prev + 1);
    } else {
      setHasError(true);
    }
  };

  if (hasError || candidatePaths.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center select-none">
        <span className="font-display text-xl sm:text-2xl font-bold text-[#173B28]">
          {product.name}
        </span>

      </div>
    );
  }

  return (
    <img
      src={candidatePaths[pathIndex]}
      alt={product.name}
      onError={handleError}
      className={`w-full h-full object-contain pointer-events-none ${className}`}
    />
  );
};
