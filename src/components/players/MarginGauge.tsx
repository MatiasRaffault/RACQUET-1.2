import React, { useEffect, useId, useRef, useState } from 'react';

interface MarginGaugeProps {
  pct: number;
  sideLabel: string;
  size?: number;
  displayValue?: string;
  accentColorOverride?: string;
  ariaLabel?: string;
  valueClassName?: string;
  subLabelClassName?: string;
  valueColorOverride?: string;
  animTriggerKey?: string;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const CENTER = 90;
const TICK_COUNT = 60;
const TRACK_RADIUS = 64;
const INNER_RADIUS = 51;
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
  valueColorOverride,
  animTriggerKey,
}) => {
  const uid = useId().replace(/:/g, '');
  const filterId = `gaugeGlow-${uid}`;
  const arcGradId = `gaugeArc-${uid}`;
  const faceGradId = `gaugeFace-${uid}`;
  const targetPct = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));

  const [animPct, setAnimPct] = useState<number>(() =>
    prefersReducedMotion() ? targetPct : 0
  );
  const currentPctRef = useRef<number>(animPct);
  const prevTriggerRef = useRef<string | undefined | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (prefersReducedMotion()) {
      currentPctRef.current = targetPct;
      prevTriggerRef.current = animTriggerKey ?? '__default__';
      setAnimPct(targetPct);
      return;
    }

    const triggerId = animTriggerKey ?? '__default__';
    const isFreshSweep = prevTriggerRef.current !== triggerId;
    prevTriggerRef.current = triggerId;

    const from = isFreshSweep ? 0 : currentPctRef.current;
    const duration = isFreshSweep ? 680 : 260;

    if (!isFreshSweep && Math.abs(targetPct - from) < 0.05) {
      currentPctRef.current = targetPct;
      setAnimPct(targetPct);
      return;
    }

    if (isFreshSweep) {
      currentPctRef.current = 0;
      setAnimPct(0);
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const rawT = Math.min(Math.max((now - startTime) / duration, 0), 1);
      const next = rawT >= 1 ? targetPct : from + (targetPct - from) * easeOutCubic(rawT);
      currentPctRef.current = next;
      setAnimPct(next);
      if (rawT < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [targetPct, animTriggerKey]);

  const clamped = Math.max(0, Math.min(100, animPct));
  const isPositive = targetPct >= 50;
  const accentColor = accentColorOverride ?? (isPositive ? '#00E676' : '#FF4D4D');
  const activeTickColor = hexToRgba(accentColor, 0.72);
  const dashOffset = CIRCUMFERENCE * (1 - clamped / 100);
  const activeTicks = Math.round((clamped / 100) * TICK_COUNT);
  const centerText = displayValue ?? `${clamped.toFixed(1)}%`;

  // Exact coordinates for luminous leading dot cap on the arc
  const endAngleRad = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
  const dotX = CENTER + Math.cos(endAngleRad) * TRACK_RADIUS;
  const dotY = CENTER + Math.sin(endAngleRad) * TRACK_RADIUS;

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
        aria-label={ariaLabel ?? `Hit rate ${targetPct.toFixed(1)}% ${sideLabel}`}
      >
        <defs>
          <filter id={filterId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="3.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={arcGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={hexToRgba(accentColor, 0.72)} />
            <stop offset="55%" stopColor={accentColor} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
          </linearGradient>

          <radialGradient id={faceGradId} cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor={hexToRgba(accentColor, 0.14)} />
            <stop offset="58%" stopColor="#0C172B" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#060B16" stopOpacity="0.98" />
          </radialGradient>
        </defs>

        {/* LAYER 0: Subtle outer bezel ring */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={86}
          fill="none"
          stroke="rgba(148,163,184,0.12)"
          strokeWidth={1}
        />

        {/* LAYER 1: 60 precision graduation ticks every 6deg */}
        <g>
          {Array.from({ length: TICK_COUNT }, (_, i) => {
            const angleDeg = i * 6 - 90;
            const angleRad = (angleDeg * Math.PI) / 180;
            const isMajor = i % 5 === 0;
            const isActiveTick = i < activeTicks && clamped > 0;
            const r1 = isMajor ? 75.5 : 78;
            const r2 = isMajor ? 83.5 : 82;
            const stroke = isActiveTick
              ? activeTickColor
              : isMajor
              ? 'rgba(226,232,240,0.36)'
              : 'rgba(148,163,184,0.16)';

            return (
              <line
                key={i}
                x1={CENTER + Math.cos(angleRad) * r1}
                y1={CENTER + Math.sin(angleRad) * r1}
                x2={CENTER + Math.cos(angleRad) * r2}
                y2={CENTER + Math.sin(angleRad) * r2}
                stroke={stroke}
                strokeWidth={isMajor ? 1.6 : 1.05}
                strokeLinecap="round"
              />
            );
          })}
        </g>

        {/* LAYER 2: Recessed dial face inside track */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={TRACK_RADIUS + 4}
          fill={`url(#${faceGradId})`}
        />

        {/* LAYER 3: Deep bevel groove + background track ring */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={TRACK_RADIUS}
          fill="none"
          stroke="#0A1220"
          strokeWidth={13}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={TRACK_RADIUS}
          fill="none"
          stroke="#192A44"
          strokeWidth={10.5}
        />

        {/* LAYER 4: Active luminous progress arc */}
        {clamped > 0.2 && (
          <>
            <circle
              cx={CENTER}
              cy={CENTER}
              r={TRACK_RADIUS}
              fill="none"
              stroke={accentColor}
              strokeOpacity={0.28}
              strokeWidth={14}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              filter={`url(#${filterId})`}
            />
            <circle
              cx={CENTER}
              cy={CENTER}
              r={TRACK_RADIUS}
              fill="none"
              stroke={`url(#${arcGradId})`}
              strokeWidth={10.5}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
            <circle
              cx={dotX}
              cy={dotY}
              r={4.2}
              fill="#FFFFFF"
              stroke={accentColor}
              strokeWidth={2}
              filter={`url(#${filterId})`}
            />
          </>
        )}

        {/* LAYER 5: Inner concentric hairline telemetry ring */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_RADIUS}
          fill="none"
          stroke={hexToRgba(accentColor, 0.16)}
          strokeWidth={1}
          strokeDasharray="2 3"
        />
      </svg>

      {/* LAYER 6: Centered typography */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
        <span
          className={
            valueClassName ??
            'text-[26px] font-bold font-mono text-white tabular-nums tracking-tight leading-none'
          }
          style={valueColorOverride ? { color: valueColorOverride } : undefined}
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
