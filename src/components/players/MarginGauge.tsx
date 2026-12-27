import React, { useId } from 'react';

interface MarginGaugeProps {
  pct: number;
  sideLabel: string;
}

const CENTER = 90;
const TICK_COUNT = 48;
const TRACK_RADIUS = 64;
const INNER_RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * TRACK_RADIUS;

export const MarginGauge: React.FC<MarginGaugeProps> = ({ pct, sideLabel }) => {
  const uid = useId().replace(/:/g, '');
  const filterId = `gaugeGlow-${uid}`;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const isPositive = clamped >= 50;
  const accentColor = isPositive ? '#00E676' : '#FF4D4D';
  const activeTickColor = isPositive
    ? 'rgba(0, 230, 118, 0.48)'
    : 'rgba(255, 77, 77, 0.48)';
  const dashOffset = CIRCUMFERENCE * (1 - clamped / 100);
  const activeTicks = Math.round((clamped / 100) * TICK_COUNT);

  return (
    <div className="relative flex items-center justify-center shrink-0 w-[168px] h-[168px] mx-auto">
      <svg
        viewBox="0 0 180 180"
        width={168}
        height={168}
        className="w-[168px] h-[168px] overflow-visible"
        role="img"
        aria-label={`Hit rate ${clamped.toFixed(1)}% ${sideLabel}`}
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

        {/* LAYER 3: Active progress arc with controlled celeste/orange glow */}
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
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[26px] font-bold font-mono text-white tabular-nums tracking-tight leading-none">
          {clamped.toFixed(1)}%
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A3B8] mt-1">
          {sideLabel}
        </span>
      </div>
    </div>
  );
};
