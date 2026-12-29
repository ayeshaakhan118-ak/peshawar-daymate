import React, { useState } from 'react';
import { Coffee, Landmark, ShoppingBag, Trees, Utensils, Users } from 'lucide-react';
import type { PhotoRecord } from '../utils/editorialMedia.ts';

interface EditorialImageProps {
  photo: PhotoRecord | null;
  fallbackTitle: string;
  fallbackCategory?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  /** Shows a subtle bottom attribution badge inside the image container. */
  showCreditBadge?: boolean;
  /** Shows a clean text caption line beneath the image (caller should ensure parent allows flow layout). */
  showCreditCaption?: boolean;
}

function pickFallbackIcon(category?: string) {
  const c = (category ?? '').toLowerCase();
  if (c.includes('food')) return Utensils;
  if (c.includes('tea') || c.includes('cafe')) return Coffee;
  if (c.includes('park') || c.includes('nature')) return Trees;
  if (c.includes('bazaar') || c.includes('craft')) return ShoppingBag;
  if (c.includes('family') || c.includes('kids')) return Users;
  return Landmark;
}

export const EditorialImage: React.FC<EditorialImageProps> = ({
  photo,
  fallbackTitle,
  fallbackCategory,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  priority = false,
  showCreditBadge = false,
  showCreditCaption = false,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasUsablePhoto = Boolean(photo && failedSrc !== photo.src);

  if (!hasUsablePhoto || !photo) {
    const FallbackIcon = pickFallbackIcon(fallbackCategory);
    return (
      <div
        role="img"
        aria-label={`Neutral placeholder for ${fallbackTitle}`}
        className={`relative w-full h-full bg-[#EFE7D8] jali-lattice flex flex-col items-center justify-center text-center px-5 py-6 text-[#5A5147] border border-[#E2D8C7]/60 ${className}`}
      >
        <div className="w-10 h-10 rounded-full bg-[#FAF6F0] border border-[#D8CCB6] flex items-center justify-center text-[#164236] mb-3">
          <FallbackIcon className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-medium text-[#1E1A16] leading-snug line-clamp-2 max-w-[220px]">
          {fallbackTitle}
        </p>
        <p className="text-[10px] tracking-[0.08em] uppercase text-[#7C7164] mt-1">
          {fallbackCategory ? `${fallbackCategory} · ` : ''}Photo unavailable
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full ${className}`}>
      <img
        src={photo.src}
        alt={photo.alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(photo.src)}
        className={imgClassName}
      />

      {showCreditBadge && (
        <a
          href={photo.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${photo.subject} — Photo by ${photo.photographer} (${photo.license}) via ${photo.sourceName}`}
          className="absolute bottom-2 left-2 right-2 sm:right-auto max-w-[calc(100%-1rem)] inline-flex items-center gap-1 px-2 py-0.5 bg-[#151F1B]/72 hover:bg-[#151F1B]/88 text-[#FAF6F0] text-[10px] leading-tight rounded-[2px] backdrop-blur-[2px] transition-colors truncate"
        >
          <span className="truncate">
            {photo.isExactLocation ? '' : 'Illustrative · '}
            {photo.photographer} · {photo.license}
          </span>
        </a>
      )}

      {showCreditCaption && (
        <p className="mt-1.5 text-[10px] text-[#7C7164] leading-snug">
          {photo.isExactLocation ? '' : 'Illustrative photo · '}
          <a
            href={photo.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#D4CBB9] hover:text-[#164236]"
          >
            {photo.subject}
          </a>{' '}
          by {photo.photographer} (
          {photo.licenseUrl ? (
            <a
              href={photo.licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#D4CBB9] hover:text-[#164236]"
            >
              {photo.license}
            </a>
          ) : (
            photo.license
          )}
          )
        </p>
      )}
    </div>
  );
};
