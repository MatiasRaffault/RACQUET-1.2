import React, { useEffect, useRef, useState } from 'react';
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

const TOUR_GLITCH_MS = 560;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function renderLogoLayer(
  tourKey: RapidTour,
  layerKey: string,
  mode: 'idle' | 'glitch-out' | 'glitch-in'
) {
  const meta = TOUR_META[tourKey];
  const isGlitching = mode === 'glitch-out' || mode === 'glitch-in';
  const baseAnim =
    mode === 'glitch-out'
      ? 'podium-glitch-out-base'
      : mode === 'glitch-in'
      ? 'podium-glitch-in-base'
      : '';
  const sliceA =
    mode === 'glitch-out' ? 'podium-glitch-out-slice-a' : 'podium-glitch-in-slice-a';
  const sliceB =
    mode === 'glitch-out' ? 'podium-glitch-out-slice-b' : 'podium-glitch-in-slice-b';

  return (
    <span
      key={`${layerKey}-${mode}`}
      className="absolute inset-0 flex items-center justify-end pointer-events-none"
      aria-hidden={mode === 'glitch-out' ? true : undefined}
    >
      <img
        src={meta.logoSrc}
        alt={mode === 'glitch-out' ? '' : meta.logoAlt}
        decoding="async"
        draggable={false}
        className={`w-full h-full object-contain object-right pointer-events-none drop-shadow-[0_2px_6px_rgba(3,7,18,0.85)] will-change-[opacity,transform,clip-path] ${baseAnim}`}
      />
      {isGlitching && (
        <>
          <img
            src={meta.logoSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            draggable={false}
            className={`absolute inset-0 w-full h-full object-contain object-right pointer-events-none will-change-[opacity,transform,clip-path] ${sliceA}`}
          />
          <img
            src={meta.logoSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            draggable={false}
            className={`absolute inset-0 w-full h-full object-contain object-right pointer-events-none will-change-[opacity,transform,clip-path] ${sliceB}`}
          />
        </>
      )}
    </span>
  );
}

/**
 * Renders the holographic ATP TOUR / WTA official tour logos directly over card corners
 * and links to the official tour website without bubbling click events to parent cards.
 * Plays a crisp RGB-slice glitch transition when switching between ATP and WTA.
 */
export const TourHoloBadge: React.FC<TourHoloBadgeProps> = ({
  tour,
  size = 'md',
  className = '',
}) => {
  const meta = TOUR_META[tour];
  const sizeCls = SIZE_CLASSES[size][tour];

  const revRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const [active, setActive] = useState<{ tour: RapidTour; key: string }>(() => ({
    tour,
    key: `${tour}-0`,
  }));
  const [prev, setPrev] = useState<{ tour: RapidTour; key: string } | null>(null);
  const [isGlitching, setIsGlitching] = useState(false);

  useEffect(() => {
    if (active.tour === tour) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const nextKey = `${tour}-${++revRef.current}`;

    if (prefersReducedMotion()) {
      setPrev(null);
      setIsGlitching(false);
      setActive({ tour, key: nextKey });
      return;
    }

    setPrev(active);
    setActive({ tour, key: nextKey });
    setIsGlitching(true);

    timerRef.current = window.setTimeout(() => {
      setPrev(null);
      setIsGlitching(false);
      timerRef.current = null;
    }, TOUR_GLITCH_MS);
  }, [tour, active]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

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
      className={`relative inline-flex items-center justify-end ${sizeCls} cursor-pointer select-none shrink-0 transition-transform duration-200 hover:scale-105 hover:brightness-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8] rounded-sm ${className}`}
    >
      {prev &&
        prev.key !== active.key &&
        renderLogoLayer(prev.tour, prev.key, isGlitching ? 'glitch-out' : 'idle')}
      {renderLogoLayer(active.tour, active.key, isGlitching ? 'glitch-in' : 'idle')}
      {isGlitching && (
        <span
          key={`tour-scan-${active.key}`}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden z-10"
        >
          <span className="podium-glitch-scan-wrap block relative w-full h-full">
            <span className="absolute left-0 right-[6%] top-[30%] h-[1.5px] bg-[#00F5B8] shadow-[0_0_6px_rgba(0,245,184,0.9)]" />
            <span className="absolute left-[8%] right-0 top-[66%] h-[1.5px] bg-[#FF4D2E] shadow-[0_0_6px_rgba(255,77,46,0.9)]" />
          </span>
        </span>
      )}
    </a>
  );
};
