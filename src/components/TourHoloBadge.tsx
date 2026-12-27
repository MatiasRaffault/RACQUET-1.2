import React from 'react';
import type { RapidTour } from '../types/rapid';

export interface TourHoloBadgeProps {
  tour: RapidTour;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TOUR_META: Record<
  RapidTour,
  {
    href: string;
    label: string;
    logoSrc: string;
    logoAlt: string;
  }
> = {
  ATP: {
    href: 'https://www.atptour.com/',
    label: 'Sitio oficial ATP Tour',
    logoSrc: '/assets/aistudio/ATP_TOUR_Holo_9b7dc984.png',
    logoAlt: 'ATP Tour',
  },
  WTA: {
    href: 'https://www.wtatennis.com/',
    label: 'Sitio oficial WTA',
    logoSrc: '/assets/aistudio/WTA_Holo_c51b6a68.png',
    logoAlt: 'WTA',
  },
};

const SIZE_CLASSES: Record<
  NonNullable<TourHoloBadgeProps['size']>,
  Record<RapidTour, string>
> = {
  // Natural aspect ratios: ATP (1500×748 ≈ 2.01:1), WTA (1500×555 ≈ 2.70:1)
  sm: {
    ATP: 'w-[58px] h-[29px]',
    WTA: 'w-[60px] h-[22px]',
  },
  md: {
    ATP: 'w-[70px] h-[35px]',
    WTA: 'w-[74px] h-[27px]',
  },
  lg: {
    ATP: 'w-[88px] h-[44px]',
    WTA: 'w-[96px] h-[36px]',
  },
};

/**
 * Renders the holographic ATP TOUR / WTA official tour logos directly over card corners
 * and links to the official tour website without bubbling click events to parent cards.
 */
export const TourHoloBadge: React.FC<TourHoloBadgeProps> = ({
  tour,
  size = 'md',
  className = '',
}) => {
  const meta = TOUR_META[tour];
  const sizeCls = SIZE_CLASSES[size][tour];

  return (
    <a
      href={meta.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={meta.label}
      title={meta.label}
      onClick={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
        }
      }}
      className={`inline-flex items-center justify-center ${sizeCls} cursor-pointer select-none shrink-0 transition-all duration-200 hover:scale-105 hover:brightness-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8] rounded-sm ${className}`}
    >
      <img
        src={meta.logoSrc}
        alt={meta.logoAlt}
        decoding="async"
        draggable={false}
        className="w-full h-full object-contain object-right pointer-events-none drop-shadow-[0_2px_6px_rgba(3,7,18,0.85)]"
      />
    </a>
  );
};
