import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FilterState, MetricDefinition, RapidTour } from '../types/rapid';
import { getPeriodLabel } from '../data/metricsGlossary';

const POPOVER_MAX_WIDTH = 276;
const VIEWPORT_MARGIN = 12;
const TRIGGER_GAP = 10;

const SPANISH_UNIT_OVERRIDES: Record<string, string> = {
  acesPerMatch: 'Aces / partido',
  doubleFaultsPerMatch: 'DF / partido',
  breaksPerMatch: 'Quiebres / partido',
  gamesWonPerMatch: 'Juegos ganados / partido',
  tiebreaksPerMatch: 'Tiebreaks / partido',
  holdPct: 'Hold',
  breakPct: 'Break',
  firstServeWonPct: 'Primer saque ganado',
  secondServeWonPct: 'Segundo saque ganado',
  firstServeInPct: '1er servicio dentro',
  firstBreakPct: '1er quiebre',
  firstPointPct: '1er punto',
  totalGamesPerMatch: 'Juegos / partido',
  gameHandicapAvg: 'Hándicap prom.',
  firstSetGamesAvg: 'Juegos 1er set',
  setsPerMatch: 'Sets / partido',
  winRatePct: 'Victorias',
  lossRatePct: 'Derrotas',
  winASetPct: 'Gana ≥1 set',
  winFirstSetPct: 'Gana 1er set',
  winStraightSetsPct: 'Sin ceder set',
  winBagelSetPct: 'Set 6-0',
  winFromBehindPct: 'Remontadas',
  fatigueLoad: 'Horas (14d)',
  bpSavedPct: 'BP salvados',
  bpConvertedPct: 'BP convertidos',
  aceRatePct: 'Tasa de aces',
  dfRatePct: 'Tasa de DF',
  aceToDfRatio: 'Ratio Ace / DF',
  servePtsWonPct: 'Pts. saque ganados',
  returnPtsWonPct: 'Pts. resto ganados',
  totalPtsWonPct: 'Pts. totales ganados',
};

function formatSpanishComma(value: number, decimals: number): string {
  return Math.abs(value).toFixed(decimals).replace('.', ',');
}

function formatPodiumMetricValue(formatted: string): string {
  return formatted.replace(/(\d)\.(\d)/g, '$1,$2').replace(/^-/, '−');
}

function formatTooltipMetricValue(
  value: number,
  metricDef: MetricDefinition,
  displaySuffix: string
): string {
  const decimals =
    metricDef.format === 'num2' || metricDef.format === 'mult2'
      ? 2
      : metricDef.format === 'int'
      ? 0
      : 1;
  const sign = value < 0 ? '−' : metricDef.isHandicap && value > 0 ? '+' : '';
  return `${sign}${formatSpanishComma(value, decimals)}${displaySuffix}`;
}

export function getPodiumUnitLabel(metricDef: MetricDefinition): string {
  if (SPANISH_UNIT_OVERRIDES[metricDef.key]) {
    return SPANISH_UNIT_OVERRIDES[metricDef.key];
  }
  return metricDef.unitLabel
    .replace(/\bpart\.\b/gi, 'partido')
    .replace(/\bQuieb\.\b/gi, 'Quiebres')
    .replace(/^%\s*/, '');
}

function getMarketBadgeLabel(metricDef: MetricDefinition): string {
  return metricDef.shortLabel.replace(/\.$/, '').trim().toUpperCase();
}

export interface PodiumPositionBadgeProps {
  position: number;
  metricDef: MetricDefinition;
  isWorst?: boolean;
}

export const PodiumPositionBadge: React.FC<PodiumPositionBadgeProps> = ({
  position,
  metricDef,
  isWorst = false,
}) => {
  const label = getMarketBadgeLabel(metricDef);

  return (
    <span
      className="podium-chip-pos inline-flex items-center px-2.5 py-1 pointer-events-none select-none"
      data-podium-badge="position"
      aria-label={`${isWorst ? 'Peor' : 'Puesto'} ${position} en ${metricDef.label}`}
    >
      <span
        className="inline-flex items-baseline gap-1.5 whitespace-nowrap leading-none"
        style={{ transform: 'skewX(11deg)' }}
      >
        <span
          className="font-black text-[12px] tabular-nums"
          style={{ color: isWorst ? '#FF7482' : '#00F1CC' }}
        >
          #{position}
        </span>
        <span className="font-extrabold text-[10.5px] uppercase tracking-wide text-white">
          {label}
        </span>
      </span>
    </span>
  );
};

export interface PodiumRankBadgeProps {
  tour: RapidTour;
  rank: number;
}

export const PodiumRankBadge: React.FC<PodiumRankBadgeProps> = ({ tour, rank }) => {
  const tierClass =
    rank <= 10
      ? 'podium-chip-rank--gold'
      : rank <= 50
      ? 'podium-chip-rank--blue'
      : 'podium-chip-rank--neutral';

  return (
    <span
      className={`podium-chip-rank ${tierClass} inline-flex items-center justify-center px-3 sm:px-3.5 py-1.5 pointer-events-none select-none shrink-0`}
      data-podium-badge="rank"
      title={`Ranking oficial ${tour}: #${rank}`}
      aria-label={`Ranking oficial ${tour} número ${rank}`}
    >
      <span
        className="whitespace-nowrap tabular-nums text-[13.5px] font-black tracking-[0.01em]"
        style={{ transform: 'skewX(11deg)' }}
      >
        {tour} #{rank}
      </span>
    </span>
  );
};

export function getDeltaDisplayMeta(delta: number, metricDef: MetricDefinition) {
  const roundedDelta = Number(delta.toFixed(1));
  const isNeutral = roundedDelta === 0;
  const isPositiveTone =
    !isNeutral && (metricDef.sortDir === 'asc' ? roundedDelta < 0 : roundedDelta > 0);

  const toneClass = isNeutral
    ? 'podium-chip-delta--neutral'
    : isPositiveTone
    ? 'podium-chip-delta--positive'
    : 'podium-chip-delta--negative';

  const sign = isNeutral ? '' : roundedDelta > 0 ? '+' : '−';
  const arrow = isNeutral ? '' : roundedDelta > 0 ? '▲' : '▼';
  const deltaText = `Δ ${sign}${formatSpanishComma(roundedDelta, 1)}`;

  return { roundedDelta, isNeutral, isPositiveTone, toneClass, sign, arrow, deltaText };
}

export interface PodiumDeltaChipProps {
  delta: number;
  metricDef: MetricDefinition;
  className?: string;
}

export const PodiumDeltaChip: React.FC<PodiumDeltaChipProps> = ({
  delta,
  metricDef,
  className = '',
}) => {
  const { toneClass, deltaText, arrow } = getDeltaDisplayMeta(delta, metricDef);

  return (
    <span
      data-podium-badge="delta-compact"
      className={`podium-chip-delta podium-chip-delta--compact ${toneClass} inline-flex items-center justify-center px-2 py-[2.5px] select-none shrink-0 ${className}`}
    >
      <span
        className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap tabular-nums text-[11px] font-extrabold tracking-tight"
        style={{ transform: 'skewX(11deg)' }}
      >
        <span>{deltaText}</span>
        {arrow && (
          <span className="text-[0.75em] leading-none" aria-hidden="true">
            {arrow}
          </span>
        )}
      </span>
    </span>
  );
};

export interface PodiumDeltaBadgeProps {
  delta: number;
  sampleAvg: number;
  baselineAvg: number;
  metricDef: MetricDefinition;
  period: FilterState['period'];
  matchesInWindow: number;
}

export const PodiumDeltaBadge: React.FC<PodiumDeltaBadgeProps> = ({
  delta,
  sampleAvg,
  baselineAvg,
  metricDef,
  period,
  matchesInWindow,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const pointerTypeRef = useRef<'mouse' | 'touch' | 'pen'>('mouse');

  const { roundedDelta, isNeutral, isPositiveTone, toneClass, sign, arrow, deltaText } =
    getDeltaDisplayMeta(delta, metricDef);

  const isPctMetric = metricDef.format === 'pct';
  const suffix = isPctMetric ? '%' : '';
  const periodMeta = getPeriodLabel(period, matchesInWindow);
  const hasPctVariation = Math.abs(baselineAvg) > 0.0001;
  const pctVariation = hasPctVariation
    ? ((sampleAvg - baselineAvg) / Math.abs(baselineAvg)) * 100
    : null;
  const diffFormatted = `${sign}${formatSpanishComma(roundedDelta, 1)}${isPctMetric ? ' pp' : ''}`;
  const pctVarFormatted =
    pctVariation === null
      ? null
      : `${pctVariation > 0 ? '+' : pctVariation < 0 ? '−' : ''}${formatSpanishComma(pctVariation, 1)}%`;

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeImmediately = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
  }, [clearCloseTimer]);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 90);
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const popoverEl = popoverRef.current;
    if (!triggerEl || !popoverEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const popRect = popoverEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = Math.min(popRect.width || POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);
    const popH = popRect.height || 140;

    let top = triggerRect.top - TRIGGER_GAP - popH;
    if (top < VIEWPORT_MARGIN) {
      top = triggerRect.bottom + TRIGGER_GAP;
    }
    top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - popH - VIEWPORT_MARGIN));

    let left = triggerRect.left + triggerRect.width / 2 - popW / 2;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - popW - VIEWPORT_MARGIN));

    setCoords({ top, left, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    } else {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
    }
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || popoverRef.current?.contains(target))
      ) {
        return;
      }
      closeImmediately();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeImmediately();
    };

    const handleScrollOrResize = () => closeImmediately();

    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, closeImmediately]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-podium-badge="delta"
        aria-label={`Delta ${deltaText}${arrow ? ` ${arrow}` : ''} comparado frente a la media de referencia. Tocar para ver detalle.`}
        aria-expanded={open}
        onPointerDown={(e) => {
          pointerTypeRef.current = (e.pointerType as 'mouse' | 'touch' | 'pen') || 'mouse';
          e.stopPropagation();
        }}
        onMouseEnter={() => {
          if (pointerTypeRef.current === 'touch') return;
          clearCloseTimer();
          setOpen(true);
        }}
        onMouseLeave={() => {
          if (pointerTypeRef.current === 'touch') return;
          scheduleClose();
        }}
        onFocus={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        onBlur={() => scheduleClose()}
        onClick={(e) => {
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
          clearCloseTimer();
          setOpen((prev) => !prev);
        }}
        className={`podium-chip-delta ${toneClass} inline-flex items-center justify-center px-3 py-1 cursor-pointer select-none shrink-0`}
      >
        <span
          className="inline-flex items-center justify-center gap-1 whitespace-nowrap tabular-nums text-[13px]"
          style={{ transform: 'skewX(11deg)' }}
        >
          <span>{deltaText}</span>
          {arrow && (
            <span className="text-[0.78em] leading-none" aria-hidden="true">
              {arrow}
            </span>
          )}
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              maxWidth: POPOVER_MAX_WIDTH,
              zIndex: 9999,
              opacity: coords.ready ? 1 : 0,
            }}
            className="w-[264px] rounded-xl bg-[#0B1120]/98 border border-white/15 shadow-[0_14px_38px_rgba(3,7,18,0.85)] backdrop-blur-md p-3 text-left transition-opacity duration-150"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                Variación Δ · {metricDef.shortLabel}
              </span>
              <span
                className={`text-[11px] font-extrabold tabular-nums ${
                  isNeutral ? 'text-[#DAE2EF]' : isPositiveTone ? 'text-[#39FFC4]' : 'text-[#FF7482]'
                }`}
              >
                {deltaText}
                {arrow ? ` ${arrow}` : ''}
              </span>
            </div>

            <dl className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#94A3B8]">Promedio muestra ({periodMeta.short})</dt>
                <dd className="font-mono font-bold text-white tabular-nums">
                  {formatTooltipMetricValue(sampleAvg, metricDef, suffix)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#94A3B8]">Promedio de referencia</dt>
                <dd className="font-mono font-semibold text-[#CBD5E1] tabular-nums">
                  {formatTooltipMetricValue(baselineAvg, metricDef, suffix)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#94A3B8]">Diferencia absoluta</dt>
                <dd
                  className={`font-mono font-bold tabular-nums ${
                    isNeutral ? 'text-[#DAE2EF]' : isPositiveTone ? 'text-[#39FFC4]' : 'text-[#FF7482]'
                  }`}
                >
                  {diffFormatted}
                </dd>
              </div>
              {pctVarFormatted !== null && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#94A3B8]">Variación porcentual</dt>
                  <dd className="font-mono font-semibold text-[#E2E8F0] tabular-nums">
                    {pctVarFormatted}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 pt-1.5 mt-1 border-t border-white/[0.08]">
                <dt className="text-[#64748B]">Período comparado</dt>
                <dd className="text-[10.5px] font-medium text-[#94A3B8] text-right">
                  {periodMeta.short} vs media base
                </dd>
              </div>
            </dl>
          </div>,
          document.body
        )}
    </>
  );
};

export interface PodiumTripleRingProps {
  value: number | null;
  formattedValue: string;
  formatAnimatedValue?: (val: number) => string;
  minVal: number;
  maxVal: number;
  hasObservedRange: boolean;
  periodLabel: string;
  metricDef: MetricDefinition;
  instanceId: string;
}

function formatCompactExtreme(val: number, metricDef: MetricDefinition): string {
  const isPct = metricDef.format === 'pct';
  if (isPct) return `${Math.round(val)}%`;
  if (metricDef.format === 'int') return String(Math.round(val));
  if (metricDef.format === 'num2' || metricDef.format === 'mult2') {
    return val.toFixed(1).replace('.', ',').replace(/^-/, '−');
  }
  const rounded = Math.abs(val - Math.round(val)) < 0.05 ? Math.round(val).toString() : val.toFixed(1).replace('.', ',');
  return rounded.replace(/^-/, '−');
}

function computeSharedRatio(
  val: number,
  minScale: number,
  maxScale: number
): number {
  const span = Math.max(maxScale - minScale, 0.0001);
  const raw = (val - minScale) / span;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(Math.max(raw, 0.03), 0.97);
}

/**
 * Variante 06 · Resumen compacto
 * Three concentric radial arcs sharing the exact same scale starting at 9 o'clock clockwise:
 *   - Outer (orange): Techo (observed max in selected sample)
 *   - Middle (mint):  Promedio (active metric value)
 *   - Inner (blue):   Piso (observed min in selected sample)
 */
interface RingAnimState {
  ceilingRatio: number;
  avgRatio: number;
  floorRatio: number;
  avgVal: number;
  ceilingVal: number;
  floorVal: number;
}

const ZERO_RING_ANIM_STATE: RingAnimState = {
  ceilingRatio: 0,
  avgRatio: 0,
  floorRatio: 0,
  avgVal: 0,
  ceilingVal: 0,
  floorVal: 0,
};

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function segmentProgress(t: number, start: number, end: number): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return easeOutCubic((t - start) / (end - start));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const PodiumTripleRing: React.FC<PodiumTripleRingProps> = ({
  value,
  formattedValue,
  formatAnimatedValue,
  minVal,
  maxVal,
  hasObservedRange,
  periodLabel,
  metricDef,
  instanceId,
}) => {
  const finalDisplayValue = formatPodiumMetricValue(formattedValue);
  const unitText = getPodiumUnitLabel(metricDef);

  const avgNum = value ?? 0;
  const ceilingNum = hasObservedRange ? Math.max(maxVal, avgNum) : avgNum;
  const floorNum = hasObservedRange ? Math.min(minVal, avgNum) : avgNum;

  const isPct = metricDef.format === 'pct';
  const isHandicap = Boolean(metricDef.isHandicap);

  let minScale = 0;
  let maxScale: number;
  if (isPct) {
    maxScale = 100;
  } else if (isHandicap) {
    const absMax = Math.max(
      metricDef.ringMax ?? 8,
      Math.abs(ceilingNum),
      Math.abs(floorNum),
      Math.abs(avgNum),
      1
    );
    minScale = -absMax;
    maxScale = absMax;
  } else {
    maxScale = Math.max(metricDef.ringMax ?? 20, ceilingNum * 1.12, avgNum * 1.2, 1);
  }

  const targetCeilingRatio = value === null ? 0 : computeSharedRatio(ceilingNum, minScale, maxScale);
  const targetAvgRatio = value === null ? 0 : computeSharedRatio(avgNum, minScale, maxScale);
  const targetFloorRatio = value === null ? 0 : computeSharedRatio(floorNum, minScale, maxScale);

  const [anim, setAnim] = useState<RingAnimState>(() =>
    prefersReducedMotion() || value === null
      ? {
          ceilingRatio: targetCeilingRatio,
          avgRatio: targetAvgRatio,
          floorRatio: targetFloorRatio,
          avgVal: avgNum,
          ceilingVal: ceilingNum,
          floorVal: floorNum,
        }
      : ZERO_RING_ANIM_STATE
  );
  const currentRef = useRef<RingAnimState>(anim);
  const prevMetricKeyRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const target: RingAnimState = {
      ceilingRatio: targetCeilingRatio,
      avgRatio: targetAvgRatio,
      floorRatio: targetFloorRatio,
      avgVal: avgNum,
      ceilingVal: ceilingNum,
      floorVal: floorNum,
    };

    if (value === null || prefersReducedMotion()) {
      currentRef.current = target;
      prevMetricKeyRef.current = metricDef.key;
      setAnim(target);
      return;
    }

    const isMetricSwitch = prevMetricKeyRef.current !== metricDef.key;
    prevMetricKeyRef.current = metricDef.key;

    const from: RingAnimState = isMetricSwitch ? ZERO_RING_ANIM_STATE : { ...currentRef.current };
    const duration = isMetricSwitch ? 760 : 540;
    const startTime = performance.now();

    const step = (now: number) => {
      const rawT = Math.min(Math.max((now - startTime) / duration, 0), 1);

      // Subtle concentric stagger on metric switch so the 3 rings visibly sweep in
      const pCeil = isMetricSwitch ? segmentProgress(rawT, 0, 0.9) : easeOutCubic(rawT);
      const pAvg = isMetricSwitch ? segmentProgress(rawT, 0.06, 0.96) : easeOutCubic(rawT);
      const pFloor = isMetricSwitch ? segmentProgress(rawT, 0.12, 1) : easeOutCubic(rawT);

      const next: RingAnimState =
        rawT >= 1
          ? target
          : {
              ceilingRatio: from.ceilingRatio + (target.ceilingRatio - from.ceilingRatio) * pCeil,
              avgRatio: from.avgRatio + (target.avgRatio - from.avgRatio) * pAvg,
              floorRatio: from.floorRatio + (target.floorRatio - from.floorRatio) * pFloor,
              avgVal: from.avgVal + (target.avgVal - from.avgVal) * pAvg,
              ceilingVal: from.ceilingVal + (target.ceilingVal - from.ceilingVal) * pCeil,
              floorVal: from.floorVal + (target.floorVal - from.floorVal) * pFloor,
            };

      currentRef.current = next;
      setAnim(next);

      if (rawT < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    if (isMetricSwitch) {
      currentRef.current = ZERO_RING_ANIM_STATE;
      setAnim(ZERO_RING_ANIM_STATE);
    }

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    metricDef.key,
    value,
    targetCeilingRatio,
    targetAvgRatio,
    targetFloorRatio,
    avgNum,
    ceilingNum,
    floorNum,
    hasObservedRange,
  ]);

  const displayValue =
    value !== null && formatAnimatedValue
      ? formatPodiumMetricValue(formatAnimatedValue(anim.avgVal))
      : finalDisplayValue;

  const cx = 80;
  const cy = 80;
  const rings = [
    {
      key: 'ceiling',
      r: 74,
      ratio: anim.ceilingRatio,
      gradId: `tr-ceil-${instanceId}`,
      c1: '#FF7A18',
      c2: '#FFD166',
      dotColor: '#FFB347',
    },
    {
      key: 'avg',
      r: 67,
      ratio: anim.avgRatio,
      gradId: `tr-avg-${instanceId}`,
      c1: '#00F5B8',
      c2: '#7CFFC8',
      dotColor: '#4ADE80',
    },
    {
      key: 'floor',
      r: 60,
      ratio: anim.floorRatio,
      gradId: `tr-floor-${instanceId}`,
      c1: '#008BFF',
      c2: '#38BDF8',
      dotColor: '#60A5FA',
    },
  ];

  const finalCeilingLabel = hasObservedRange ? formatCompactExtreme(ceilingNum, metricDef) : '—';
  const finalFloorLabel = hasObservedRange ? formatCompactExtreme(floorNum, metricDef) : '—';
  const ceilingLabel = hasObservedRange ? formatCompactExtreme(anim.ceilingVal, metricDef) : '—';
  const floorLabel = hasObservedRange ? formatCompactExtreme(anim.floorVal, metricDef) : '—';
  const scaleCaption = isPct
    ? 'Escala 0–100%'
    : isHandicap
    ? `Escala ${minScale.toFixed(0)} a +${maxScale.toFixed(0)}`
    : `Escala 0–${Math.round(maxScale)}`;

  const valueLen = Math.max(displayValue.length, finalDisplayValue.length);
  const valueFontSize = valueLen >= 6 ? '16cqw' : valueLen === 5 ? '18.5cqw' : '21.5cqw';

  return (
    <div
      className="relative w-full max-w-[216px] aspect-square shrink-0 select-none [container-type:inline-size]"
      data-podium-badge="triple-ring"
      title={`Promedio ${periodLabel}: ${finalDisplayValue} ${unitText} · Techo: ${finalCeilingLabel} · Piso: ${finalFloorLabel} (${scaleCaption})`}
      aria-label={`Promedio ${finalDisplayValue} ${unitText}, techo ${finalCeilingLabel}, piso ${finalFloorLabel}`}
    >
      <svg viewBox="0 0 160 160" className="w-full h-full block overflow-visible" aria-hidden="true">
        <defs>
          {rings.map((ring) => (
            <linearGradient key={ring.gradId} id={ring.gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={ring.c1} />
              <stop offset="100%" stopColor={ring.c2} />
            </linearGradient>
          ))}
        </defs>

        {/* Outer thin boundary circle */}
        <circle
          cx={cx}
          cy={cy}
          r={78.5}
          fill="rgba(8, 13, 24, 0.78)"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth={1}
        />

        {/* Inner dark disc for crisp center readability */}
        <circle cx={cx} cy={cy} r={55.5} fill="rgba(7, 12, 22, 0.94)" />

        {/* Subtle shared background tracks */}
        {rings.map((ring) => (
          <circle
            key={`track-${ring.key}`}
            cx={cx}
            cy={cy}
            r={ring.r}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth={4.5}
          />
        ))}

        {/* Active concentric arcs starting cleanly at 9 o'clock clockwise */}
        {rings.map((ring) => {
          const circumference = 2 * Math.PI * ring.r;
          const dashOffset = circumference * (1 - ring.ratio);
          const endAngle = Math.PI + ring.ratio * 2 * Math.PI;
          const dotX = cx + ring.r * Math.cos(endAngle);
          const dotY = cy + ring.r * Math.sin(endAngle);
          const dotOpacity = ring.ratio <= 0.015 ? 0 : Math.min((ring.ratio - 0.015) / 0.04, 1);

          return (
            <g key={`active-${ring.key}`}>
              <circle
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="none"
                stroke={`url(#${ring.gradId})`}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(180 ${cx} ${cy})`}
              />
              {dotOpacity > 0 && (
                <circle
                  cx={dotX}
                  cy={dotY}
                  r={2.9}
                  fill="#FFFFFF"
                  stroke={ring.dotColor}
                  strokeWidth={1.3}
                  opacity={dotOpacity}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Center compact summary (Variante 06) */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-[14%]">
        <span className="text-[5.2cqw] font-bold uppercase tracking-[0.07em] text-[#00F5B8] leading-none whitespace-nowrap">
          PROM. · {periodLabel.replace(/\.$/, '').toUpperCase()}
        </span>
        <span
          className="mt-[2.2cqw] font-black text-white tabular-nums leading-none tracking-[-0.03em] whitespace-nowrap"
          style={{ fontSize: valueFontSize }}
        >
          {displayValue}
        </span>
        <span className="mt-[1.5cqw] text-[5.6cqw] font-medium text-[#E2E8F0] leading-tight truncate max-w-[92%]">
          {unitText}
        </span>
        <span className="mt-[3cqw] inline-flex items-center gap-[4.5cqw] px-[4.5cqw] py-[1.6cqw] rounded-full bg-[#060B16]/95 border border-white/20 leading-none whitespace-nowrap shadow-sm">
          <span className="text-[6.1cqw] font-extrabold text-[#FFB347] tabular-nums">
            ↑ {ceilingLabel}
          </span>
          <span className="text-[6.1cqw] font-extrabold text-[#38BDF8] tabular-nums">
            ↓ {floorLabel}
          </span>
        </span>
      </div>
    </div>
  );
};
