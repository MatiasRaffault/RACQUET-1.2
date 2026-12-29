import React from 'react';

export interface NeonTickRingProps {
  /** Progress value in [0, 100]. */
  value: number;
  /** Outer diameter in px: 44 (Banner ICC v2), 124/130/144 (Panel ICC v2), 148/152 (Top Index), or 160 (Panel Gráfico / Data Bet). */
  size?: 44 | 124 | 130 | 144 | 148 | 152 | 160;
  /** Primary semantic hex color for the progress arc and glow. */
  color: string;
  /** Optional subtitle text color (e.g. #34D399 | #38BDF8 | #FB7185). */
  secondaryColor?: string;
  /** Optional primary centered label (e.g. "93.3%" or "36"). */
  primaryLabel?: string;
  /** Optional secondary centered label (e.g. "OVER", "UNDER", or "/ 100"). */
  secondaryLabel?: string;
  /** Optional custom glow color/rgba string (defaults to `color`). */
  glow?: string;
  /** Optional accessible label for the ring. */
  ariaLabel?: string;
  /** Optional test ID on the outer container. */
  testId?: string;
  /** Optional custom centered content overlay (used by Panel ICC v2). */
  children?: React.ReactNode;
}

export interface HitRateRingTheme {
  color: string;
  secondaryColor: string;
  direction: 'OVER' | 'UNDER';
}

/**
 * Dynamic semantic traffic-light mapping for Data Bet hit-rate ring.
 */
export function getHitRateRingTheme(hitRatePct: number): HitRateRingTheme {
  const safe = Number.isFinite(hitRatePct) ? Math.min(100, Math.max(0, hitRatePct)) : 0;
  if (safe >= 65) {
    return {
      color: '#10B981',
      secondaryColor: '#34D399',
      direction: 'OVER',
    };
  }
  if (safe >= 50) {
    return {
      color: '#0EA5E9',
      secondaryColor: '#38BDF8',
      direction: 'OVER',
    };
  }
  return {
    color: '#F43F5E',
    secondaryColor: '#FB7185',
    direction: 'UNDER',
  };
}

/**
 * Formats a hit-rate percentage for the centered primary label inside NeonTickRing.
 */
export function formatHitRateRingLabel(hitRatePct: number): string {
  const safe = Number.isFinite(hitRatePct) ? Math.min(100, Math.max(0, hitRatePct)) : 0;
  if (safe >= 99.95) return '100%';
  return `${safe.toFixed(1)}%`;
}

/**
 * Reusable radial tick ring shared across Banner ICC v2 (44px),
 * Panel ICC v2 (144px), Top Index (148px/152px), and Panel Gráfico / Data Bet (160px).
 */
export const NeonTickRing: React.FC<NeonTickRingProps> = ({
  value,
  size = 144,
  color,
  secondaryColor,
  primaryLabel,
  secondaryLabel,
  glow,
  ariaLabel,
  testId,
  children,
}) => {
  const clamped = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  const isChartRing = size === 160 || size === 152 || size === 148;
  const is160 = size === 160;
  const is152 = size === 152;
  const isLarge = size >= 120;

  const center = size / 2;
  const tickRadius = is160
    ? 74
    : is152
    ? 70
    : size === 148
    ? 68
    : size === 144
    ? 67
    : size === 124
    ? 57.5
    : isLarge
    ? 60
    : 20;
  const tickStroke = is160 || is152 || size === 148 ? '#475569' : isLarge ? '#475569' : '#334155';
  const tickStrokeOpacity = is160 ? 0.75 : is152 ? 0.85 : size === 148 ? 0.82 : undefined;
  const tickStrokeWidth = is160 ? '3.5' : is152 || size === 148 ? '3' : isChartRing ? '2.5' : isLarge ? '2.5' : '2';
  const tickDash = is160 ? '1.5 4.2' : is152 || size === 148 ? '1.6 4.1' : isChartRing ? '1.8 4' : isLarge ? '2 4.2' : '1.2 3.2';

  const trackRadius = is160
    ? 60
    : is152
    ? 56
    : size === 148
    ? 54
    : size === 144
    ? 54
    : size === 124
    ? 46
    : isLarge
    ? 48
    : 15.5;
  const trackWidth = is160 ? 8 : isChartRing ? 8.5 : size === 144 ? 9 : isLarge ? 8 : 3.2;
  const circumference = 2 * Math.PI * trackRadius;
  const dashOffset = circumference * (1 - clamped / 100);

  const glowColor = glow ?? color;
  const filterShadow = isChartRing
    ? `drop-shadow(0 0 10px ${color})`
    : isLarge
    ? `drop-shadow(0 0 11px ${glowColor})`
    : `drop-shadow(0 0 5px ${glowColor})`;

  const isHundredLabel =
    primaryLabel === '100%' || primaryLabel === '100.0%' || clamped >= 99.95;
  const hasPctSuffix = typeof primaryLabel === 'string' && primaryLabel.endsWith('%');
  const numericPart = hasPctSuffix ? primaryLabel.slice(0, -1) : primaryLabel;

  const computedAriaLabel =
    ariaLabel ??
    (primaryLabel
      ? `${primaryLabel}${secondaryLabel ? ` ${secondaryLabel}` : ''}`
      : undefined);

  return (
    <div
      data-testid={testId}
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role={computedAriaLabel ? 'img' : undefined}
      aria-label={computedAriaLabel}
      aria-hidden={computedAriaLabel ? undefined : true}
    >
      {/* Ambient aura behind SVG */}
      <div
        className={`pointer-events-none absolute rounded-full ${
          is160
            ? 'inset-3 blur-2xl opacity-25 transition-colors duration-300'
            : isChartRing
            ? 'inset-2 blur-2xl opacity-30 transition-colors duration-300'
            : isLarge
            ? 'inset-0 opacity-25 blur-2xl'
            : 'inset-0 opacity-25 blur-md'
        }`}
        style={{ backgroundColor: color }}
      />

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="relative z-10 overflow-visible block"
      >
        {/* Outer radial tick ring */}
        <circle
          cx={center}
          cy={center}
          r={tickRadius}
          fill="none"
          stroke={tickStroke}
          strokeOpacity={tickStrokeOpacity}
          strokeWidth={tickStrokeWidth}
          strokeDasharray={tickDash}
        />

        {/* Solid dark inner core so outer glow never washes out centered text */}
        {isChartRing && (
          <circle
            cx={center}
            cy={center}
            r={trackRadius}
            fill={is160 ? '#070E1A' : '#0A1322'}
            fillOpacity={is160 ? '0.98' : '0.85'}
          />
        )}

        {/* Base track */}
        <circle
          cx={center}
          cy={center}
          r={trackRadius}
          fill="none"
          stroke="#1E293B"
          strokeWidth={trackWidth}
        />

        {/* Active luminous progress arc */}
        <circle
          cx={center}
          cy={center}
          r={trackRadius}
          fill="none"
          stroke={color}
          strokeOpacity={clamped > 0 ? 1 : 0}
          strokeWidth={trackWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
          className={
            isChartRing
              ? 'transition-all duration-300 ease-out'
              : 'transition-[stroke-dashoffset,stroke] duration-300'
          }
          style={{ filter: filterShadow }}
        />
      </svg>

      {/* Centered content */}
      <div
        className={`absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none ${
          isChartRing ? 'text-center' : 'leading-none'
        }`}
      >
        {children ? (
          children
        ) : primaryLabel !== undefined ? (
          <>
            {hasPctSuffix ? (
              <span className="inline-flex items-baseline justify-center leading-none whitespace-nowrap">
                <span
                  className={`${
                    isHundredLabel ? 'text-[22px]' : 'text-[24px]'
                  } font-black text-[#F8FAFC] tracking-[-0.03em] tabular-nums leading-none`}
                >
                  {numericPart}
                </span>
                <span className="text-[15px] font-extrabold text-[#CBD5E1] ml-0.5 leading-none">
                  %
                </span>
              </span>
            ) : (
              <span
                className={`${
                  isHundredLabel ? 'text-[22px]' : 'text-[24px]'
                } font-black text-[#F8FAFC] leading-none tracking-[-0.03em] tabular-nums whitespace-nowrap`}
              >
                {primaryLabel}
              </span>
            )}
            {secondaryLabel && (
              <span
                className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] leading-none whitespace-nowrap"
                style={{ color: secondaryColor ?? color }}
              >
                {secondaryLabel}
              </span>
            )}
          </>
        ) : (
          <span className="text-[15px] font-black text-white leading-none tabular-nums whitespace-nowrap">
            {value}
          </span>
        )}
      </div>
    </div>
  );
};
