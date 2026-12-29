import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Info, Minus, X } from 'lucide-react';
import type {
  CompetitiveLoadData,
  IccLevel,
  LoadDiffTone,
  LoadWindowKey,
} from './competitiveLoadData';

export interface CompetitiveLoadCardProps {
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  onChangeWindow: (next: LoadWindowKey) => void;
  onOpenDashboard?: () => void;
  isDashboardActive?: boolean;
}

type InfoPopoverKey = 'icc' | 'sets' | 'games' | 'tb' | 'rest' | null;
type PillTone = 'emerald' | 'sky' | 'coral';

interface TierVisual {
  label: string;
  accent: string;
  textClass: string;
  ambientGlow: string;
  fillGlow: string;
  puckBorder: string;
  puckCore: string;
  puckShadow: string;
  rangeMin: number;
  rangeMax: number;
}

const ICC_TIER_VISUAL: Record<IccLevel, TierVisual> = {
  BAJA: {
    label: 'Baja',
    accent: '#10B981',
    textClass: 'text-emerald-400',
    ambientGlow: 'rgba(16, 185, 129, 0.16)',
    fillGlow: 'rgba(16, 185, 129, 0.45)',
    puckBorder: '#34D399',
    puckCore: '#059669',
    puckShadow: '0 0 0 1px rgba(255,255,255,0.85), 0 0 12px rgba(16,185,129,0.65), 0 2px 6px rgba(2,6,23,0.9)',
    rangeMin: 0,
    rangeMax: 44,
  },
  MEDIA: {
    label: 'Media',
    accent: '#0EA5E9',
    textClass: 'text-sky-400',
    ambientGlow: 'rgba(14, 165, 233, 0.17)',
    fillGlow: 'rgba(14, 165, 233, 0.46)',
    puckBorder: '#38BDF8',
    puckCore: '#0284C7',
    puckShadow: '0 0 0 1px rgba(255,255,255,0.85), 0 0 12px rgba(14,165,233,0.65), 0 2px 6px rgba(2,6,23,0.9)',
    rangeMin: 45,
    rangeMax: 69,
  },
  ALTA: {
    label: 'Alta',
    accent: '#F97316',
    textClass: 'text-orange-400',
    ambientGlow: 'rgba(249, 115, 22, 0.18)',
    fillGlow: 'rgba(249, 115, 22, 0.48)',
    puckBorder: '#FB923C',
    puckCore: '#EA580C',
    puckShadow: '0 0 0 1px rgba(255,255,255,0.85), 0 0 12px rgba(249,115,22,0.68), 0 2px 6px rgba(2,6,23,0.9)',
    rangeMin: 70,
    rangeMax: 84,
  },
  'CRÍTICA': {
    label: 'Crítica',
    accent: '#EF4444',
    textClass: 'text-rose-400',
    ambientGlow: 'rgba(239, 68, 68, 0.22)',
    fillGlow: 'rgba(239, 68, 68, 0.58)',
    puckBorder: '#F87171',
    puckCore: '#DC2626',
    puckShadow: '0 0 0 1px rgba(255,255,255,0.88), 0 0 14px rgba(239,68,68,0.75), 0 2px 6px rgba(2,6,23,0.92)',
    rangeMin: 85,
    rangeMax: 100,
  },
};

/** Exact ICC zone scale stops aligned strictly to real thresholds: 0–44 | 45–69 | 70–84 | 85–100 */
const THERMAL_SEGMENTS = [
  { id: 'BAJA', leftPct: 0, widthPct: 45, fill: 'linear-gradient(90deg, #059669 0%, #10B981 100%)', dim: 'rgba(16,185,129,0.20)' },
  { id: 'MEDIA', leftPct: 45, widthPct: 25, fill: 'linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)', dim: 'rgba(14,165,233,0.20)' },
  { id: 'ALTA', leftPct: 70, widthPct: 15, fill: 'linear-gradient(90deg, #EA580C 0%, #FB923C 100%)', dim: 'rgba(249,115,22,0.22)' },
  { id: 'CRÍTICA', leftPct: 85, widthPct: 15, fill: 'linear-gradient(90deg, #DC2626 0%, #F87171 100%)', dim: 'rgba(239,68,68,0.24)' },
] as const;

const RULER_TICKS = [
  { pos: 0, label: '0', align: 'left' as const },
  { pos: 45, label: '45', align: 'center' as const },
  { pos: 70, label: '70', align: 'center' as const },
  { pos: 85, label: '85', align: 'center' as const },
  { pos: 100, label: '100', align: 'right' as const },
];

const DIFF_CHIP_STYLES: Record<LoadDiffTone, string> = {
  low: 'podium-chip-delta podium-chip-delta--positive',
  avg: 'podium-chip-delta podium-chip-delta--neutral',
  high: 'podium-chip-delta podium-chip-delta--negative',
};

const PILL_ACCENT_COLOR: Record<PillTone, string> = {
  emerald: '#10B981',
  sky: '#0EA5E9',
  coral: '#F97316',
};

const PILL_TONE_META: Record<PillTone, { text: string; colorClass: string }> = {
  coral: { text: 'Mayor carga', colorClass: 'text-orange-400' },
  sky: { text: 'En media', colorClass: 'text-sky-400' },
  emerald: { text: 'Menor carga', colorClass: 'text-emerald-400' },
};

const ARROW_COLOR_CLASS: Record<'good' | 'bad' | 'neutral', { text: string; bar: string }> = {
  good: { text: 'text-emerald-400', bar: '#10B981' },
  bad: { text: 'text-rose-400', bar: '#F43F5E' },
  neutral: { text: 'text-slate-400', bar: '#38BDF8' },
};

interface LoadMetricCellProps {
  pillKey: 'sets' | 'games' | 'tb' | 'rest';
  shortLabel: string;
  valueNum: string;
  valueUnit: string;
  baselineText: string;
  deltaPctText: string | null;
  rawValue: number;
  baselineValue: number;
  hasSample?: boolean;
  tone: PillTone;
  direction: 'up' | 'down' | 'flat';
  arrowTone: 'good' | 'bad' | 'neutral';
  infoTitle: string;
  infoDescription: string;
  infoImpact: string;
  infoComparison: string;
  infoStatusLabel: string;
  alignRight?: boolean;
  borderClasses?: string;
  isInfoOpen: boolean;
  onToggleInfo: (key: 'sets' | 'games' | 'tb' | 'rest') => void;
  onCloseInfo: () => void;
}

const LoadMetricCell: React.FC<LoadMetricCellProps> = ({
  pillKey,
  shortLabel,
  valueNum,
  valueUnit,
  baselineText,
  deltaPctText,
  rawValue,
  baselineValue,
  hasSample = true,
  tone,
  direction,
  arrowTone,
  infoTitle,
  infoDescription,
  infoImpact,
  infoComparison,
  infoStatusLabel,
  alignRight = false,
  borderClasses = '',
  isInfoOpen,
  onToggleInfo,
  onCloseInfo,
}) => {
  const semantic = ARROW_COLOR_CLASS[arrowTone];

  // Signed normalized deviation relative to baseline for the centered micro-bar (-1..+1 -> max 48% arm)
  const normRatio =
    hasSample && baselineValue > 0
      ? Math.max(-1, Math.min(1, (rawValue - baselineValue) / (baselineValue * 0.65)))
      : 0;
  const barWidthPct = Math.abs(normRatio) * 48;
  const isRightArm = normRatio > 0;

  return (
    <div
      className={`group/cell relative px-2 py-[5px] flex flex-col justify-between gap-[2.5px] min-w-0 transition-colors duration-150 ${borderClasses} ${
        isInfoOpen ? 'bg-sky-500/[0.08]' : 'hover:bg-white/[0.03]'
      }`}
    >
      {/* Top line: metric label + quiet info trigger */}
      <div className="flex items-center justify-between gap-1 min-w-0 leading-none">
        <span className="text-[10.5px] font-semibold tracking-[0.01em] text-slate-400 group-hover/cell:text-slate-200 transition-colors truncate">
          {shortLabel}
        </span>
        <button
          type="button"
          aria-label={`Qué significa ${infoTitle}`}
          aria-expanded={isInfoOpen}
          data-testid={`load-pill-info-${pillKey}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleInfo(pillKey);
          }}
          className={`pointer-events-auto w-[14px] h-[14px] rounded-full inline-flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
            isInfoOpen
              ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-400/70'
              : 'text-slate-500 hover:text-sky-300 hover:bg-white/[0.08]'
          }`}
        >
          <Info className="w-[10px] h-[10px]" strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      {/* Middle line: crisp tabular hero figure + muted unit + semantic delta */}
      <div className="flex items-baseline justify-between gap-1 min-w-0 leading-none">
        <div className="inline-flex items-baseline gap-[2px] min-w-0 whitespace-nowrap">
          <span className="font-mono text-[14.5px] font-bold text-white tabular-nums tracking-[-0.03em]">
            {valueNum}
          </span>
          {valueUnit && (
            <span className="font-mono text-[9.5px] font-semibold text-slate-400 tabular-nums">
              {valueUnit}
            </span>
          )}
        </div>
        {deltaPctText && (
          <span
            className={`inline-flex items-center gap-[1px] font-mono text-[10.5px] font-bold tabular-nums whitespace-nowrap shrink-0 ${semantic.text}`}
          >
            {direction === 'up' ? (
              <ArrowUp className="w-[9.5px] h-[9.5px]" strokeWidth={2.8} aria-hidden="true" />
            ) : direction === 'down' ? (
              <ArrowDown className="w-[9.5px] h-[9.5px]" strokeWidth={2.8} aria-hidden="true" />
            ) : (
              <Minus className="w-[9px] h-[9px]" strokeWidth={2.4} aria-hidden="true" />
            )}
            <span>{deltaPctText.replace(/^\+/, '')}</span>
          </span>
        )}
      </div>

      {/* Bottom micro comparison rail centered on exact Tour mean tick */}
      <div className="flex items-center gap-1.5 min-w-0 leading-none pt-[1px]">
        <div
          className="relative flex-1 h-[3px] rounded-full bg-white/[0.08] overflow-hidden"
          aria-hidden="true"
        >
          {/* Active deviation arm radiating from 50% Tour average */}
          {barWidthPct > 1.5 && (
            <span
              className="absolute top-0 bottom-0 rounded-full transition-all duration-300"
              style={{
                backgroundColor: semantic.bar,
                left: isRightArm ? '50%' : `${50 - barWidthPct}%`,
                width: `${barWidthPct}%`,
                opacity: 0.9,
              }}
            />
          )}
          {/* Crisp Tour mean center hairline */}
          <span className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-[1.5px] bg-white/75" />
        </div>
        <span className="font-mono text-[9.5px] font-medium text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          {baselineText}
        </span>
      </div>

      {/* Contextual glass popover (plain Spanish, zero raw formulas) */}
      {isInfoOpen && (
        <div
          role="dialog"
          aria-label={`Explicación de ${infoTitle}`}
          data-testid={`load-pill-popover-${pillKey}`}
          onClick={(e) => e.stopPropagation()}
          className={`pointer-events-auto absolute top-full mt-2.5 w-[268px] max-w-[82vw] rounded-xl bg-[#0A111F]/98 border border-white/[0.12] shadow-[0_20px_48px_rgba(2,6,23,0.92)] backdrop-blur-xl p-3.5 text-left z-[70] ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: PILL_ACCENT_COLOR[tone] }}
                aria-hidden="true"
              />
              <span className="text-[12px] font-bold text-white leading-tight">
                {infoTitle}
              </span>
            </div>
            <button
              type="button"
              aria-label={`Cerrar información de ${infoTitle}`}
              onClick={(e) => {
                e.stopPropagation();
                onCloseInfo();
              }}
              className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 bg-white/[0.04] border border-white/[0.07] rounded-lg px-2.5 py-1.5 mb-2.5 text-[11px] font-mono tabular-nums">
            <span className="text-slate-100 font-semibold">{infoComparison}</span>
            <span className={`font-sans font-bold whitespace-nowrap ${PILL_TONE_META[tone].colorClass}`}>
              {infoStatusLabel}
            </span>
          </div>

          <p className="text-[11.5px] text-slate-300 leading-relaxed mb-2">
            {infoDescription}
          </p>
          <p className="text-[10.5px] text-slate-400 leading-snug border-t border-white/[0.07] pt-2">
            {infoImpact}
          </p>
        </div>
      )}
    </div>
  );
};

function getLoadStressPillTone(value: number, baseline: number): PillTone {
  if (!baseline) return 'sky';
  const ratio = value / baseline;
  if (ratio > 1.2) return 'coral';
  if (ratio < 0.85) return 'emerald';
  return 'sky';
}

function getLoadDirection(value: number, baseline: number): 'up' | 'down' | 'flat' {
  if (!baseline || Math.abs(value - baseline) < 0.05) return 'flat';
  return value > baseline ? 'up' : 'down';
}

function formatDeltaPct(value: number, baseline: number): string | null {
  if (!baseline) return null;
  const pct = Math.round(((value - baseline) / baseline) * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

export const CompetitiveLoadCard: React.FC<CompetitiveLoadCardProps> = ({
  data,
  windowKey,
  onChangeWindow,
  onOpenDashboard,
  isDashboardActive = false,
}) => {
  const [openInfoKey, setOpenInfoKey] = useState<InfoPopoverKey>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openInfoKey) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        setOpenInfoKey(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenInfoKey(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openInfoKey]);

  const toggleInfo = (key: Exclude<InfoPopoverKey, null>) => {
    setOpenInfoKey((prev) => (prev === key ? null : key));
  };

  const tourLabel = data.tour;
  const tierVisual = ICC_TIER_VISUAL[data.iccLevel];
  const markerPos = Math.min(97, Math.max(3, data.icc));
  const baselinePos = Math.min(94, Math.max(6, data.baseline.icc));

  const setsDir = getLoadDirection(data.setsPlayed, data.baseline.setsPlayed);
  const gamesDir = getLoadDirection(data.gamesPlayed, data.baseline.gamesPlayed);
  const tbDir = getLoadDirection(data.tiebreaksPlayed, data.baseline.tiebreaksPlayed);

  const setsTone = getLoadStressPillTone(data.setsPlayed, data.baseline.setsPlayed);
  const gamesTone = getLoadStressPillTone(data.gamesPlayed, data.baseline.gamesPlayed);
  const tbTone = getLoadStressPillTone(data.tiebreaksPlayed, data.baseline.tiebreaksPlayed);

  const restHasSample = data.hasRestSample;
  const restDir: 'up' | 'down' | 'flat' = restHasSample
    ? getLoadDirection(data.avgRestHours, data.baseline.avgRestHours)
    : 'flat';
  const restTone: PillTone = !restHasSample
    ? 'sky'
    : data.avgRestHours < data.baseline.avgRestHours * 0.9
    ? 'coral'
    : data.avgRestHours > data.baseline.avgRestHours * 1.1
    ? 'emerald'
    : 'sky';

  const setsArrowTone = setsDir === 'down' ? 'good' : setsDir === 'up' ? 'bad' : 'neutral';
  const gamesArrowTone = gamesDir === 'down' ? 'good' : gamesDir === 'up' ? 'bad' : 'neutral';
  const tbArrowTone = tbDir === 'down' ? 'good' : tbDir === 'up' ? 'bad' : 'neutral';
  const restArrowTone = restDir === 'up' ? 'good' : restDir === 'down' ? 'bad' : 'neutral';

  return (
    <div
      ref={cardRef}
      data-testid="competitive-load-card"
      className={`group/card relative min-w-0 w-full h-full rounded-xl bg-[#0A111F] border px-3 py-[7px] flex flex-col justify-between gap-[4px] text-[#F8FAFC] transition-all duration-200 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] ${
        isDashboardActive
          ? 'border-sky-400/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_20px_rgba(14,165,233,0.28)]'
          : 'border-white/[0.09] hover:border-white/[0.20] hover:bg-[#0C1426]'
      }`}
    >
      {/* Subtle clipped ambient studio glow anchored behind the hero ICC figure */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden z-0"
      >
        <div
          className="w-full h-full transition-opacity duration-300"
          style={{
            background: `radial-gradient(240px 100px at 14% 22%, ${tierVisual.ambientGlow}, transparent 72%)`,
          }}
        />
      </div>

      {/* Full-card accessible click overlay */}
      <button
        type="button"
        onClick={() => onOpenDashboard?.()}
        aria-pressed={isDashboardActive}
        aria-label={`Abrir Dashboard de Carga Competitiva (ICC ${data.icc}, ${data.iccLevel}, ${data.diffLabel})`}
        className="absolute inset-0 rounded-xl cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 z-0"
      />

      {/* ZONE A: Editorial Header + Hero ICC Lockup (left) | Window Toggle + Delta vs Tour (right) */}
      <div className="relative z-30 pointer-events-none flex items-center justify-between gap-2.5 min-w-0">
        {/* Left: Quiet kicker + dominant tabular ICC readout + clean unboxed tier label */}
        <div className="flex flex-col gap-[2px] min-w-0">
          <div className="flex items-center gap-1.5 text-[10.5px] leading-none min-w-0">
            <span className="font-semibold text-slate-300 tracking-[0.01em] whitespace-nowrap">
              Carga vs. {tourLabel}
            </span>
            {data.formatFilter && data.formatFilter !== 'MIXTO' && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={`font-mono text-[10px] font-bold tabular-nums whitespace-nowrap ${
                    data.formatFilter === 'BO5' ? 'text-amber-300' : 'text-sky-300'
                  }`}
                >
                  {data.formatFilter}
                </span>
              </>
            )}
            <span aria-hidden="true" className="hidden sm:inline text-slate-600">·</span>
            <span className="hidden sm:inline font-mono text-[10px] font-medium text-slate-400 tabular-nums whitespace-nowrap">
              Base {data.baseline.icc}
            </span>
            <span aria-hidden="true" className="hidden xl:inline text-slate-600">·</span>
            <span className="hidden xl:inline text-[10px] font-medium text-slate-500 whitespace-nowrap truncate">
              {data.stratum}
            </span>
          </div>

          <div className="flex items-baseline gap-2 min-w-0 leading-none">
            <span className="font-mono text-[25px] font-extrabold text-white tabular-nums tracking-[-0.045em] leading-[0.95]">
              {data.icc}
            </span>
            <span className="flex items-center gap-1.5 leading-none whitespace-nowrap">
              <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-slate-400">
                ICC
              </span>
              <span aria-hidden="true" className="h-[10px] w-px bg-white/[0.16]" />
              <span
                className={`text-[11px] font-extrabold tracking-[0.04em] uppercase ${tierVisual.textClass}`}
              >
                {data.iccLevel}
              </span>
            </span>
          </div>
        </div>

        {/* Right: Segmented 14D | 30D switch stacked over sharp % vs Tour chip + (i) */}
        <div className="flex flex-col items-end gap-[3px] shrink-0">
          <div
            role="group"
            aria-label="Ventana de carga competitiva"
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto inline-flex items-center gap-[2px] rounded-md bg-[#050912] border border-white/[0.08] p-[2px]"
          >
            {(['14D', '30D'] as const).map((w) => {
              const isActive = windowKey === w;
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={isActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeWindow(w);
                  }}
                  className={`h-[16px] px-2 rounded-[4px] font-mono text-[10px] font-bold tabular-nums leading-none whitespace-nowrap transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                    isActive
                      ? 'bg-gradient-to-b from-[#1D3557] to-[#12223A] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_3px_rgba(2,6,23,0.65)] ring-1 ring-sky-400/50'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>

          <div className="relative pointer-events-auto inline-flex items-center gap-1.5">
            <span
              data-testid="competitive-load-diff-badge"
              className={`${DIFF_CHIP_STYLES[data.diffTone]} inline-flex items-center justify-center px-2.5 py-[3px] font-mono text-[11px] font-extrabold tabular-nums whitespace-nowrap select-none`}
            >
              <span style={{ transform: 'skewX(11deg)' }}>{data.diffLabel}</span>
            </span>

            <button
              type="button"
              aria-label={`Información sobre ${data.diffLabel} y carga ICC`}
              aria-expanded={openInfoKey === 'icc'}
              data-testid="competitive-load-info-btn"
              onClick={(e) => {
                e.stopPropagation();
                toggleInfo('icc');
              }}
              className={`w-[18px] h-[18px] rounded-full inline-flex items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 shrink-0 ${
                openInfoKey === 'icc'
                  ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/80'
                  : 'bg-white/[0.05] text-slate-300 ring-1 ring-white/[0.15] hover:ring-sky-400/70 hover:text-white'
              }`}
            >
              <Info className="w-[10.5px] h-[10.5px]" strokeWidth={2.4} aria-hidden="true" />
            </button>

            {openInfoKey === 'icc' && (
              <div
                role="dialog"
                aria-label={`Detalle de ${data.diffLabel}`}
                data-testid="competitive-load-info-popover"
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-2.5 w-[320px] max-w-[85vw] rounded-xl bg-[#0A111F]/98 border border-white/[0.12] shadow-[0_20px_50px_rgba(2,6,23,0.92)] backdrop-blur-xl p-4 text-left z-[70]"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div>
                    <div className="text-[12.5px] font-bold text-white leading-tight">
                      Índice de Carga Competitiva (ICC)
                    </div>
                    <div className="text-[10.5px] text-sky-300 font-medium mt-0.5 tabular-nums">
                      {data.matchesCount} part. · {data.courtHours.toFixed(1)}h en cancha · Ventana {windowKey}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar información de ICC"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenInfoKey(null);
                    }}
                    className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2.5 text-[11.5px] text-slate-300 leading-relaxed">
                  <div className="bg-white/[0.04] border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-100 tabular-nums">
                    Comparativa: {data.stratum} {tourLabel} · Base ICC {data.baseline.icc}
                  </div>

                  <p>
                    Resume el desgaste físico acumulado considerando el tiempo en cancha, la
                    superficie, los tiebreaks, las horas de descanso y la recuperación natural
                    entre partidos, frente a{' '}
                    <strong className="text-white font-semibold">
                      {data.baseline.samplePlayers} jugadores de su nivel
                    </strong>
                    .
                  </p>

                  <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10.5px] tabular-nums">
                    <span className="flex items-center gap-1.5 text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                      Baja · 0–44
                    </span>
                    <span className="flex items-center gap-1.5 text-sky-300">
                      <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" />
                      Media · 45–69
                    </span>
                    <span className="flex items-center gap-1.5 text-orange-300">
                      <span className="w-2 h-2 rounded-full bg-[#F97316]" />
                      Alta · 70–84
                    </span>
                    <span className="flex items-center gap-1.5 text-rose-300">
                      <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                      Crítica · 85–100
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ZONE B: Precision 4-Zone Hawk-Eye Thermal Gauge (exact real thresholds 0 | 45 | 70 | 85 | 100) */}
      <div
        className="relative z-10 pointer-events-none flex flex-col gap-[2px] w-full"
        aria-hidden="true"
      >
        <div className="relative flex items-center h-[15px] w-full">
          {/* Controlled neon under-glow clipped strictly to the active score */}
          <div
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[10px] rounded-full blur-[6px] opacity-55 transition-all duration-300"
            style={{
              backgroundColor: tierVisual.accent,
              clipPath: `inset(0 ${100 - markerPos}% 0 0 round 9999px)`,
            }}
          />

          {/* 4-zone segmented recessed glass track */}
          <div className="relative w-full h-[9px] rounded-full bg-[#050912] ring-1 ring-white/[0.10] overflow-hidden">
            {THERMAL_SEGMENTS.map((seg, idx) => (
              <React.Fragment key={seg.id}>
                {/* Translucent inactive zone */}
                <span
                  className="absolute top-0 bottom-0"
                  style={{
                    left: `${seg.leftPct}%`,
                    width: `${seg.widthPct}%`,
                    backgroundColor: seg.dim,
                  }}
                />
                {/* Active illuminated fill clipped precisely inside each zone */}
                <span
                  className="absolute top-0 bottom-0 transition-[clip-path] duration-300"
                  style={{
                    left: `${seg.leftPct}%`,
                    width: `${seg.widthPct}%`,
                    background: seg.fill,
                    clipPath:
                      markerPos <= seg.leftPct
                        ? 'inset(0 100% 0 0)'
                        : markerPos >= seg.leftPct + seg.widthPct
                        ? 'inset(0 0% 0 0)'
                        : `inset(0 ${((seg.leftPct + seg.widthPct - markerPos) / seg.widthPct) * 100}% 0 0)`,
                  }}
                />
                {/* Physical hairline seam at exact 45%, 70%, 85% boundaries */}
                {idx > 0 && (
                  <span
                    className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-[#050912]/95 z-10"
                    style={{ left: `${seg.leftPct}%` }}
                  />
                )}
              </React.Fragment>
            ))}

            {/* Crisp glass upper specular sheen */}
            <span
              className="absolute inset-x-0 top-0 h-[3.5px] pointer-events-none z-10"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)',
              }}
            />
          </div>

          {/* Tour baseline reference marker (crisp white hairline + micro diamond cap) */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center z-20"
            style={{ left: `${baselinePos}%` }}
          >
            <span className="w-[5px] h-[5px] rotate-45 bg-white shadow-[0_0_6px_rgba(255,255,255,0.75)] -mb-[1.5px]" />
            <span className="w-[1.5px] h-[12px] bg-white/95 rounded-full shadow-[0_0_5px_rgba(255,255,255,0.6)]" />
          </div>

          {/* Machined player telemetry puck */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[16px] h-[16px] rounded-full bg-[#F8FAFC] border-[2.5px] flex items-center justify-center transition-all duration-300 z-30"
            style={{
              left: `${markerPos}%`,
              borderColor: tierVisual.puckBorder,
              boxShadow: tierVisual.puckShadow,
            }}
          >
            <span
              className="w-[5.5px] h-[5.5px] rounded-full"
              style={{ backgroundColor: tierVisual.puckCore }}
            />
          </div>
        </div>

        {/* Exact threshold ruler directly aligned beneath the 4 zones */}
        <div className="relative h-[10px] w-full font-mono text-[9px] font-medium text-slate-500 tabular-nums leading-none">
          {RULER_TICKS.map((t) => {
            const posClass =
              t.align === 'left'
                ? 'left-0'
                : t.align === 'right'
                ? 'right-0'
                : '-translate-x-1/2';
            const isHighlighted =
              (t.pos === 45 && data.icc >= 45 && data.icc < 70) ||
              (t.pos === 70 && data.icc >= 70 && data.icc < 85) ||
              (t.pos === 85 && data.icc >= 85);
            return (
              <span
                key={t.pos}
                className={`absolute top-0 ${posClass} ${
                  isHighlighted ? 'text-slate-200 font-bold' : ''
                }`}
                style={t.align === 'center' ? { left: `${t.pos}%` } : undefined}
              >
                {t.label}
              </span>
            );
          })}
          {/* Tiny subtle Tour baseline numeric indicator tucked near marker when not overlapping ticks */}
          {[0, 45, 70, 85, 100].every((tk) => Math.abs(tk - baselinePos) >= 7) && (
            <span
              className="absolute top-0 -translate-x-1/2 text-slate-300 font-semibold whitespace-nowrap"
              style={{ left: `${baselinePos}%` }}
            >
              {tourLabel} {data.baseline.icc}
            </span>
          )}
        </div>
      </div>

      {/* ZONE C: Unified Single-Elevation 4-Driver Telemetry Strip (zero nested card clutter) */}
      <div className="relative z-20 pointer-events-none grid grid-cols-2 sm:grid-cols-4 rounded-lg bg-[#050A14]/90 border border-white/[0.07] min-w-0">
        <LoadMetricCell
          pillKey="sets"
          shortLabel="Sets"
          valueNum={String(data.setsPlayed)}
          valueUnit="s"
          baselineText={`med ${data.baseline.setsPlayed}`}
          deltaPctText={formatDeltaPct(data.setsPlayed, data.baseline.setsPlayed)}
          rawValue={data.setsPlayed}
          baselineValue={data.baseline.setsPlayed}
          tone={setsTone}
          direction={setsDir}
          arrowTone={setsArrowTone}
          borderClasses="border-r border-b sm:border-b-0 border-white/[0.06]"
          infoTitle="Sets disputados"
          infoComparison={`${data.setsPlayed} sets vs. med ${data.baseline.setsPlayed}`}
          infoStatusLabel={PILL_TONE_META[setsTone].text}
          infoDescription={`Cantidad total de sets jugados por el tenista en los últimos ${windowKey}, comparados contra la media real de ${data.stratum} (${tourLabel}).`}
          infoImpact="Más sets acumulados indican mayor volumen de esfuerzo y desgaste físico en la ventana."
          isInfoOpen={openInfoKey === 'sets'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMetricCell
          pillKey="games"
          shortLabel="Games"
          valueNum={String(data.gamesPlayed)}
          valueUnit="g"
          baselineText={`med ${data.baseline.gamesPlayed}`}
          deltaPctText={formatDeltaPct(data.gamesPlayed, data.baseline.gamesPlayed)}
          rawValue={data.gamesPlayed}
          baselineValue={data.baseline.gamesPlayed}
          tone={gamesTone}
          direction={gamesDir}
          arrowTone={gamesArrowTone}
          borderClasses="sm:border-r border-b sm:border-b-0 border-white/[0.06]"
          infoTitle="Games totales"
          infoComparison={`${data.gamesPlayed} games vs. med ${data.baseline.gamesPlayed}`}
          infoStatusLabel={PILL_TONE_META[gamesTone].text}
          infoDescription={`Suma de todos los games disputados en ${windowKey} (propios y del rival), frente al promedio real de ${data.stratum} (${tourLabel}).`}
          infoImpact="A mayor cantidad de games disputados, mayor desgaste sostenido en la ventana."
          isInfoOpen={openInfoKey === 'games'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMetricCell
          pillKey="tb"
          shortLabel="TB"
          valueNum={String(data.tiebreaksPlayed)}
          valueUnit="TB"
          baselineText={`med ${data.baseline.tiebreaksPlayed}`}
          deltaPctText={formatDeltaPct(data.tiebreaksPlayed, data.baseline.tiebreaksPlayed)}
          rawValue={data.tiebreaksPlayed}
          baselineValue={data.baseline.tiebreaksPlayed}
          tone={tbTone}
          direction={tbDir}
          arrowTone={tbArrowTone}
          borderClasses="border-r border-white/[0.06]"
          infoTitle="Tiebreaks (7-6 / 6-7)"
          infoComparison={`${data.tiebreaksPlayed} TB vs. med ${data.baseline.tiebreaksPlayed}`}
          infoStatusLabel={PILL_TONE_META[tbTone].text}
          infoDescription={`Sets definidos en tiebreak dentro de los últimos ${windowKey}, comparados contra la media de ${data.stratum} (${tourLabel}).`}
          infoImpact="Los tiebreaks añaden exigencia extra al ICC por su alta tensión física y mental."
          alignRight
          isInfoOpen={openInfoKey === 'tb'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMetricCell
          pillKey="rest"
          shortLabel="Descanso"
          valueNum={restHasSample ? String(data.avgRestHours) : '—'}
          valueUnit={restHasSample ? 'h' : ''}
          baselineText={`med ${data.baseline.avgRestHours}h`}
          deltaPctText={
            restHasSample ? formatDeltaPct(data.avgRestHours, data.baseline.avgRestHours) : null
          }
          rawValue={data.avgRestHours}
          baselineValue={data.baseline.avgRestHours}
          hasSample={restHasSample}
          tone={restTone}
          direction={restDir}
          arrowTone={restArrowTone}
          infoTitle="Horas sin jugar (Descanso)"
          infoComparison={
            restHasSample
              ? `${data.avgRestHours}h vs. med ${data.baseline.avgRestHours}h`
              : `Referencia 72h vs. med ${data.baseline.avgRestHours}h`
          }
          infoStatusLabel={
            !restHasSample
              ? 'Muestra baja'
              : restTone === 'coral'
              ? 'Menos descanso'
              : restTone === 'emerald'
              ? 'Buena recup.'
              : 'En media'
          }
          infoDescription={
            restHasSample
              ? `Promedio de horas reales sin jugar entre partidos consecutivos en ${windowKey}, comparado contra ${data.stratum} (${tourLabel}). En total acumula ${data.offCourtHours.toFixed(1)}h fuera de cancha de ${data.windowTotalHours}h.`
              : `Con menos de 2 partidos en ${windowKey} no se puede medir un intervalo real, por lo que se usa una referencia saludable de 72h. En la ventana acumula ${data.offCourtHours.toFixed(1)}h fuera de cancha de ${data.windowTotalHours}h.`
          }
          infoImpact="Menos horas de descanso entre partidos consecutivos aumentan la fatiga acumulada."
          alignRight
          isInfoOpen={openInfoKey === 'rest'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
      </div>
    </div>
  );
};
