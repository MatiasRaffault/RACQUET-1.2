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
  }
> = {
  ATP: {
    href: 'https://www.atptour.com/',
    label: 'Sitio oficial ATP Tour',
  },
  WTA: {
    href: 'https://www.wtatennis.com/',
    label: 'Sitio oficial WTA',
  },
};

const SIZE_CLASSES: Record<
  NonNullable<TourHoloBadgeProps['size']>,
  Record<RapidTour, string>
> = {
  // Exact 28:18 ratio for ATP, 30:16.5 ratio for WTA
  sm: {
    ATP: 'w-[56px] h-[36px] rounded-[5px]',
    WTA: 'w-[58px] h-[32px] rounded-full',
  },
  md: {
    ATP: 'w-[66px] h-[42px] rounded-[6px]',
    WTA: 'w-[70px] h-[38px] rounded-full',
  },
  lg: {
    ATP: 'w-[84px] h-[54px] rounded-[8px]',
    WTA: 'w-[90px] h-[50px] rounded-full',
  },
};

/**
 * Reusable holographic authenticity seal ("estampita holográfica") for ATP TOUR & WTA.
 * Renders a multi-layer metallic foil + prismatic diffraction + micro-guilloché sticker
 * with high-contrast navy SVG logos and opens the official tour site in a new tab
 * without bubbling click events to parent player cards.
 */
export const TourHoloBadge: React.FC<TourHoloBadgeProps> = ({
  tour,
  size = 'md',
  className = '',
}) => {
  const meta = TOUR_META[tour];
  const sizeCls = SIZE_CLASSES[size][tour];
  const isWta = tour === 'WTA';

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
      className={`tour-holo-badge ${
        isWta ? 'tour-holo-wta' : 'tour-holo-atp'
      } ${sizeCls} cursor-pointer select-none shrink-0 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8] ${className}`}
    >
      {/* Multi-layer prismatic foil diffraction, color-dodge gleam, and micro-guilloché */}
      <span className="tour-holo-prism" aria-hidden="true" />
      <span className="tour-holo-dodge" aria-hidden="true" />
      <span className="tour-holo-guilloche" aria-hidden="true" />

      {/* Crisp high-contrast embossed SVG lockup (#0B1220 + white micro-shadow) */}
      <span
        className="relative z-10 flex items-center justify-center w-full h-full px-[4px] py-[2px] drop-shadow-[0_1px_0_rgba(255,255,255,0.55)]"
      >
        {isWta ? (
          <svg
            viewBox="0 0 120 64"
            className="w-full h-full block"
            role="img"
            aria-hidden="true"
          >
            {/* Fine authenticity safe-margin inner pill */}
            <rect
              x="2.5"
              y="2.5"
              width="115"
              height="59"
              rx="29.5"
              fill="none"
              stroke="#0B1220"
              strokeOpacity="0.32"
              strokeWidth="1"
            />
            {/* Circular dynamic tennis player emblem (left) */}
            <g transform="translate(8, 8)">
              {/* Outer circular crest arc */}
              <path
                d="M24 2.5A21.5 21.5 0 1 1 5.2 14"
                fill="none"
                stroke="#0B1220"
                strokeWidth="2.9"
                strokeLinecap="round"
              />
              {/* Racket oval */}
              <ellipse
                cx="13"
                cy="14.5"
                rx="4.8"
                ry="6.6"
                transform="rotate(-24 13 14.5)"
                fill="none"
                stroke="#0B1220"
                strokeWidth="2.1"
              />
              {/* Racket handle */}
              <path
                d="M15.8 20l4.6 6.2"
                stroke="#0B1220"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Player head & hair ponytail */}
              <circle cx="24.2" cy="18.2" r="3" fill="#0B1220" />
              <path
                d="M21.4 17.8c-2.8-1-5.2.6-6.2 2.4 1.6-.2 3.1.2 4.6 1.2z"
                fill="#0B1220"
              />
              {/* Dynamic player torso + raised arm + sweeping skirt/legs */}
              <path
                d="M28.6 8.2c.9-1.2 2.4-.7 2.5.8.2 4.1-.4 8.3-1.4 12.2l-2.6 8.5c2 3.1 4.1 6.1 6.8 8.7l-2.6 2.8c-3.1-2.5-5.6-5.5-7.8-8.8l-5 8.8-3.6-1.5 5.4-11.2-2.2-6.5c-.4-1.3.4-2.8 1.8-3 2-.3 3.9-.3 5.6.3 1.4-3.3 2.4-7.1 3.1-11.1z"
                fill="#0B1220"
              />
              {/* Left swing arm holding racket */}
              <path
                d="M23.5 23.6l-4.2 1.8-1.4-2.5 4.8-2.2z"
                fill="#0B1220"
              />
              {/* Flowing skirt sweep */}
              <path
                d="M20.4 30.8c2.2-1.8 5.2-2 8.2-.8-1.1 2.4-2.4 4.1-4.8 4.8-2-.5-3-2-3.4-4z"
                fill="#0B1220"
              />
            </g>

            {/* Crisp bold geometric WTA wordmark (right) */}
            <g transform="translate(57, 20)" fill="#0B1220">
              {/* W */}
              <path d="M0 2h5.2l2.9 12.4L11.6 2h4.2l3.4 12.4L22.2 2h5.1L21.7 23h-4.9l-3.2-11.5L10.3 23H5.5L0 2z" />
              {/* T */}
              <path d="M27.6 2h14.4v4.3h-4.8V23h-4.9V6.3h-4.7V2z" />
              {/* A (clean court-cut chevron without cross-bar) */}
              <path d="M47.8 2h5l6.8 21h-5.3l-4.1-14-4.2 14h-5.1L47.8 2z" />
            </g>
          </svg>
        ) : (
          <svg
            viewBox="0 0 112 72"
            className="w-full h-full block"
            role="img"
            aria-hidden="true"
          >
            {/* Inner security safe-margin frame matching authenticity seal blueprint */}
            <rect
              x="2.5"
              y="2.5"
              width="107"
              height="67"
              rx="4.5"
              fill="none"
              stroke="#0B1220"
              strokeOpacity="0.32"
              strokeWidth="1"
            />
            {/* Top & bottom hairline micro-security accents */}
            <line
              x1="10"
              y1="6.8"
              x2="102"
              y2="6.8"
              stroke="#0B1220"
              strokeOpacity="0.22"
              strokeWidth="0.9"
              strokeDasharray="2 2.5"
            />
            <line
              x1="10"
              y1="65.2"
              x2="102"
              y2="65.2"
              stroke="#0B1220"
              strokeOpacity="0.22"
              strokeWidth="0.9"
              strokeDasharray="2 2.5"
            />

            {/* Bold ATP slanted wordmark with integrated serving player silhouette */}
            <g transform="skewX(-12) translate(12, 10)" fill="#0B1220">
              {/* A */}
              <path
                d="M1 31L13.5 1h12.2l5.8 30H21.2l-.7-4.8H11l-1.9 4.8H1zm12.8-12.1h5.8l-1.2-8.2-4.6 8.2z"
                fill="#0B1220"
              />
              {/* T (stylized crossbar carved for player silhouette) */}
              <path
                d="M32 1h25.4l-2 7.8h-8L41.8 31H31.2l5.6-22.2h-6.8L32 1z"
                fill="#0B1220"
              />
              {/* P */}
              <path
                d="M60.5 1h18.4c8.6 0 13.6 4.1 12.2 11.2-1.4 7-7.4 10.6-16.4 10.6h-6.6L66 31H55.5l5-30zm11.2 7.6l-1.4 6.6h5c3.2 0 5.1-1.3 5.5-3.4.4-2-1.1-3.2-4.1-3.2h-5z"
                fill="#0B1220"
              />
            </g>

            {/* Clean foil knock-out serving player silhouette cutting through ATP */}
            <g transform="translate(47, 13)">
              <circle cx="8.2" cy="4.2" r="2.6" fill="#e5ebf3" stroke="#0B1220" strokeWidth="1.25" />
              <path
                d="M10.4 7.8c2-.4 4-2 5.4-3.7l1.8 1.5c-1.8 2.2-3.9 4-5.7 5l-.6 7 3.4 6.2-2.7 1.1-3.6-5.7-2.4 5.7-2.7-.8 2.5-7.4.8-5.7-2.6 1.5-1.2-2.3 4.2-2.5c1.1-.6 2.2-.3 3.4.1z"
                fill="#e5ebf3"
                stroke="#0B1220"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              <ellipse
                cx="17.8"
                cy="3.4"
                rx="2.3"
                ry="3"
                transform="rotate(26 17.8 3.4)"
                fill="none"
                stroke="#0B1220"
                strokeWidth="1.5"
              />
            </g>

            {/* Bold TOUR sub-label centered beneath ATP */}
            <text
              x="56"
              y="59.5"
              textAnchor="middle"
              fill="#0B1220"
              fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="16.2"
              letterSpacing="0.09em"
            >
              TOUR
            </text>
            {/* Subtle TM mark */}
            <text
              x="96"
              y="40.5"
              textAnchor="middle"
              fill="#0B1220"
              fillOpacity="0.82"
              fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
              fontWeight="800"
              fontSize="5.2"
            >
              TM
            </text>
          </svg>
        )}
      </span>
    </a>
  );
};
