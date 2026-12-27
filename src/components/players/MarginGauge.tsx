import React, { useId } from 'react';

interface MarginGaugeProps {
  pct: number;
  sideLabel: string;
  size?: number;
  displayValue?: string;
  accentColorOverride?: string;
  ariaLabel?: string;
  valueClassName?: string;
  subLabelClassName?: string;
}

const CENTER = 90;
const TICK_COUNT = 48;
const TRACK_RADIUS = 64;
const INNER_RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * TRACK_RADIUS;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6) return `rgba(0, 230, 118, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return `rgba(0, 230, 118, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const MarginGauge: React.FC<MarginGaugeProps> = ({
  pct,
  sideLabel,
  size = 168,
  displayValue,
  accentColorOverride,
  ariaLabel,
  valueClassName,
  subLabelClassName,
}) => {
  const uid = useId().replace(/:/g, '');
  const filterId = `gaugeGlow-${uid}`;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const isPositive = clamped >= 50;
  const accentColor = accentColorOverride ?? (isPositive ? '#00E676' : '#FF4D4D');
  const activeTickColor = hexToRgba(accentColor, 0.48);
  const dashOffset = CIRCUMFERENCE * (1 - clamped / 100);
  const activeTicks = Math.round((clamped / 100) * TICK_COUNT);
  const centerText = displayValue ?? `${clamped.toFixed(1)}%`;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 mx-auto"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 180 180"
        width={size}
        height={size}
        className="overflow-visible"
        style={{ width: size, height: size }}
        role="img"
        aria-label={ariaLabel ?? `Hit rate ${clamped.toFixed(1)}% ${sideLabel}`}
      >
        <defs>
          <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* LAYER 1: 48 outer graduation ticks every 7.5deg */}
        <g>
          {Array.from({ length: TICK_COUNT }, (_, i) => {
            const angleDeg = i * 7.5 - 90;
            const angleRad = (angleDeg * Math.PI) / 180;
            const isMajor = i % 6 === 0;
            const isActiveTick = i < activeTicks;
            const r1 = isMajor ? 77 : 79;
            const r2 = isMajor ? 84 : 83;
            const stroke = isActiveTick
              ? activeTickColor
              : isMajor
              ? 'rgba(255,255,255,0.28)'
              : 'rgba(255,255,255,0.12)';

            return (
              <line
                key={i}
                x1={CENTER + Math.cos(angleRad) * r1}
                y1={CENTER + Math.sin(angleRad) * r1}
                x2={CENTER + Math.cos(angleRad) * r2}
                y2={CENTER + Math.sin(angleRad) * r2}
                stroke={stroke}
                strokeWidth={isMajor ? 1.5 : 1}
                strokeLinecap="round"
              />
            );
          })}
        </g>

        {/* LAYER 2: Background track ring */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={TRACK_RADIUS}
          fill="none"
          stroke="#152238"
          strokeWidth={10}
        />

        {/* LAYER 3: Active progress arc with controlled glow */}
        {clamped > 0 && (
          <circle
            cx={CENTER}
            cy={CENTER}
            r={TRACK_RADIUS}
            fill="none"
            stroke={accentColor}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            filter={`url(#${filterId})`}
            className="transition-all duration-300"
          />
        )}

        {/* LAYER 4: Inner hairline concentric ring */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={1}
        />
      </svg>

      {/* LAYER 5: Centered typography */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
        <span
          className={
            valueClassName ??
            'text-[26px] font-bold font-mono text-white tabular-nums tracking-tight leading-none'
          }
        >
          {centerText}
        </span>
        <span
          className={
            subLabelClassName ??
            'text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A3B8] mt-1'
          }
        >
          {sideLabel}
        </span>
      </div>
    </div>
  );
};
