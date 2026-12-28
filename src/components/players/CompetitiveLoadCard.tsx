import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Info, Minus, X } from 'lucide-react';
import type {
  CompetitiveLoadData,
  IccLevel,
  LoadDiffTone,
  LoadWindowKey,
} from './competitiveLoadData';
import { NEON_SECONDARY_ACTIVE } from './neonStyles';

export interface CompetitiveLoadCardProps {
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  onChangeWindow: (next: LoadWindowKey) => void;
  onOpenDashboard?: () => void;
  isDashboardActive?: boolean;
}

type InfoPopoverKey = 'icc' | 'sets' | 'games' | 'tb' | 'rest' | null;

const ICC_BADGE_CLASSES: Record<IccLevel, string> = {
  BAJA: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400',
  MEDIA: 'bg-sky-500/15 border-sky-500/40 text-sky-400',
  ALTA: 'bg-orange-500/15 border-orange-500/40 text-orange-400',
  'CRÍTICA': 'bg-red-500/20 border-red-500/50 text-red-400',
};

const DIFF_DELTA_CHIP_CLASS: Record<LoadDiffTone, string> = {
  low: 'podium-chip-delta podium-chip-delta--positive',
  avg: 'podium-chip-delta podium-chip-delta--neutral',
  high: 'podium-chip-delta podium-chip-delta--negative',
};

const THERMAL_GRADIENT =
  'linear-gradient(90deg, #10B981 0%, #06B6D4 30%, #FACC15 58%, #F97316 80%, #EF4444 100%)';

const MARKER_RING_STYLE: Record<
  IccLevel,
  { border: string; core: string; bloom: string; shadow: string; trackGlow: string }
> = {
  BAJA: {
    border: '#10B981',
    core: '#059669',
    bloom: 'rgba(16, 185, 129, 0.32)',
    shadow: '0 0 0 1px rgba(255,255,255,0.72), 0 0 6px rgba(16,185,129,0.35), 0 2px 5px rgba(2,6,23,0.72)',
    trackGlow: 'rgba(16, 185, 129, 0.4)',
  },
  MEDIA: {
    border: '#38BDF8',
    core: '#0284C7',
    bloom: 'rgba(56, 189, 248, 0.34)',
    shadow: '0 0 0 1px rgba(255,255,255,0.72), 0 0 6px rgba(14,165,233,0.36), 0 2px 5px rgba(2,6,23,0.72)',
    trackGlow: 'rgba(14, 165, 233, 0.42)',
  },
  ALTA: {
    border: '#FB923C',
    core: '#EA580C',
    bloom: 'rgba(249, 115, 22, 0.36)',
    shadow: '0 0 0 1px rgba(255,255,255,0.72), 0 0 6px rgba(249,115,22,0.38), 0 2px 5px rgba(2,6,23,0.72)',
    trackGlow: 'rgba(249, 115, 22, 0.45)',
  },
  'CRÍTICA': {
    border: '#F87171',
    core: '#DC2626',
    bloom: 'rgba(239, 68, 68, 0.44)',
    shadow: '0 0 0 1px rgba(255,255,255,0.78), 0 0 8px rgba(239,68,68,0.55), 0 2px 5px rgba(2,6,23,0.78)',
    trackGlow: 'rgba(239, 68, 68, 0.56)',
  },
};

type PillTone = 'emerald' | 'sky' | 'coral';

const PILL_BAR_COLOR: Record<PillTone, string> = {
  emerald: '#10B981',
  sky: '#0EA5E9',
  coral: '#F97316',
};

const PILL_TONE_LABEL: Record<PillTone, { text: string; colorClass: string }> = {
  coral: { text: 'Mayor carga', colorClass: 'text-orange-400' },
  sky: { text: 'En media', colorClass: 'text-sky-400' },
  emerald: { text: 'Menor carga', colorClass: 'text-emerald-400' },
};

interface LoadMiniPillProps {
  pillKey: 'sets' | 'games' | 'tb' | 'rest';
  shortLabel: string;
  valueText: string;
  baselineText: string;
  deltaPctText: string | null;
  tone: PillTone;
  direction: 'up' | 'down' | 'flat';
  arrowTone: 'good' | 'bad' | 'neutral';
  infoTitle: string;
  infoDescription: string;
  infoImpact: string;
  infoComparison: string;
  infoStatusLabel: string;
  alignRight?: boolean;
  isInfoOpen: boolean;
  onToggleInfo: (key: 'sets' | 'games' | 'tb' | 'rest') => void;
  onCloseInfo: () => void;
}

const ARROW_TONE_STYLES: Record<
  'good' | 'bad' | 'neutral',
  {
    surface: string;
    border: string;
    topBar: string;
    badge: string;
    deltaText: string;
  }
> = {
  good: {
    surface: 'bg-gradient-to-b from-[#0C2B26] to-[#0D1626]',
    border: 'border-emerald-400/50',
    topBar: '#10B981',
    badge: 'bg-emerald-500/22 border-emerald-400/70 text-[#6EE7B7] shadow-[0_0_8px_rgba(16,185,129,0.28)]',
    deltaText: 'text-[#6EE7B7]',
  },
  bad: {
    surface: 'bg-gradient-to-b from-[#2E131D] to-[#111726]',
    border: 'border-rose-400/50',
    topBar: '#F43F5E',
    badge: 'bg-rose-500/22 border-rose-400/70 text-[#FDA4AF] shadow-[0_0_8px_rgba(244,63,94,0.28)]',
    deltaText: 'text-[#FDA4AF]',
  },
  neutral: {
    surface: 'bg-[#111B2E]',
    border: 'border-slate-700/80',
    topBar: '#0EA5E9',
    badge: 'bg-slate-700/45 border-slate-500/50 text-slate-100',
    deltaText: 'text-slate-100',
  },
};

const LoadMiniPill: React.FC<LoadMiniPillProps> = ({
  pillKey,
  shortLabel,
  valueText,
  baselineText,
  deltaPctText,
  tone,
  direction,
  arrowTone,
  infoTitle,
  infoDescription,
  infoImpact,
  infoComparison,
  infoStatusLabel,
  alignRight = false,
  isInfoOpen,
  onToggleInfo,
  onCloseInfo,
}) => {
  const toneStyle = ARROW_TONE_STYLES[arrowTone];

  return (
    <div
      className={`relative border rounded-lg flex flex-col min-w-0 transition-colors ${toneStyle.surface} ${
        isInfoOpen
          ? 'border-sky-400/80 shadow-[0_0_12px_rgba(14,165,233,0.3)]'
          : toneStyle.border
      }`}
    >
      {/* Bold semantic top bar aligned with arrow good/bad meaning */}
      <div
        className="h-[4px] w-full shrink-0 rounded-t-[7px]"
        style={{ backgroundColor: toneStyle.topBar }}
        aria-hidden="true"
      />

      <div className="px-1.5 py-[5px] flex flex-col gap-[3px] min-w-0">
        {/* Top inner row: short metric label + (i) button */}
        <div className="flex items-center justify-between gap-1 min-w-0 leading-none">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wide text-white truncate">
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
            className={`pointer-events-auto w-[15px] h-[15px] rounded-full inline-flex items-center justify-center border transition-all duration-150 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
              isInfoOpen
                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                : 'bg-[#0B1220]/90 border-slate-400/80 text-slate-100 hover:border-sky-400 hover:text-white'
            }`}
          >
            <Info className="w-[9.5px] h-[9.5px]" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        {/* Middle inner row: bold value + high-impact directional arrow badge */}
        <div className="flex items-center justify-between gap-1 min-w-0 leading-none">
          <span className="text-[15.5px] font-extrabold text-white tabular-nums whitespace-nowrap">
            {valueText}
          </span>
          <span
            className={`w-[22px] h-[20px] rounded-md border inline-flex items-center justify-center shrink-0 ${toneStyle.badge}`}
            aria-hidden="true"
          >
            {direction === 'up' ? (
              <ArrowUp className="w-3.5 h-3.5" strokeWidth={3} />
            ) : direction === 'down' ? (
              <ArrowDown className="w-3.5 h-3.5" strokeWidth={3} />
            ) : (
              <Minus className="w-3 h-3" strokeWidth={2.6} />
            )}
          </span>
        </div>

        {/* Bottom inner row: crisp baseline reference + prominent italic delta % */}
        <div className="flex items-baseline justify-between gap-1 min-w-0 leading-none pt-[2px]">
          <span className="text-[10.5px] font-bold text-[#E2E8F0] tabular-nums whitespace-nowrap tracking-tight">
            {baselineText}
          </span>
          {deltaPctText && (
            <span
              className={`text-[13.5px] font-black italic tabular-nums whitespace-nowrap shrink-0 tracking-tight ${toneStyle.deltaText}`}
            >
              {deltaPctText}
            </span>
          )}
        </div>
      </div>

      {/* Per-pill info popover */}
      {isInfoOpen && (
        <div
          role="dialog"
          aria-label={`Explicación de ${infoTitle}`}
          data-testid={`load-pill-popover-${pillKey}`}
          onClick={(e) => e.stopPropagation()}
          className={`pointer-events-auto absolute top-full mt-2 w-[264px] max-w-[82vw] rounded-xl bg-[#0B1220]/98 border border-slate-700/90 shadow-[0_16px_40px_rgba(2,6,23,0.9)] backdrop-blur-md p-3 text-left z-[70] ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: PILL_BAR_COLOR[tone] }}
                aria-hidden="true"
              />
              <span className="text-xs font-bold text-[#F8FAFC] leading-tight">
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
              className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#111B2E] border border-[#1E293B] rounded-lg px-2.5 py-1.5 mb-2 text-[10.5px] tabular-nums">
            <span className="text-slate-200 font-semibold">{infoComparison}</span>
            <span className={`font-bold whitespace-nowrap ${PILL_TONE_LABEL[tone].colorClass}`}>
              {infoStatusLabel}
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-snug mb-1.5">
            {infoDescription}
          </p>
          <p className="text-[10px] text-slate-400 leading-snug border-t border-[#1E293B] pt-1.5">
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
  const markerPos = Math.min(93, Math.max(7, data.icc));
  const baselinePos = Math.min(90, Math.max(10, data.baseline.icc));
  const markerStyle = MARKER_RING_STYLE[data.iccLevel];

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

  const restValueText = restHasSample ? `${data.avgRestHours}h` : '—';
  const restBaselineText = `m.${data.baseline.avgRestHours}h`;

  const setsArrowTone = setsDir === 'down' ? 'good' : setsDir === 'up' ? 'bad' : 'neutral';
  const gamesArrowTone = gamesDir === 'down' ? 'good' : gamesDir === 'up' ? 'bad' : 'neutral';
  const tbArrowTone = tbDir === 'down' ? 'good' : tbDir === 'up' ? 'bad' : 'neutral';
  const restArrowTone = restDir === 'up' ? 'good' : restDir === 'down' ? 'bad' : 'neutral';

  return (
    <div
      ref={cardRef}
      data-testid="competitive-load-card"
      className={`relative min-w-0 w-full h-full rounded-xl bg-[#0B1220]/95 border px-2.5 py-2 flex flex-col justify-between text-[#F8FAFC] transition-all duration-200 cursor-pointer hover:border-slate-600/80 hover:bg-[#0F172A]/95 ${
        isDashboardActive
          ? 'border-sky-400/75 shadow-[0_0_16px_rgba(14,165,233,0.3)]'
          : 'border-[#1E293B]'
      }`}
    >
      {/* Full-card native accessible button overlay (sits beneath the toggle and (i) buttons) */}
      <button
        type="button"
        onClick={() => onOpenDashboard?.()}
        aria-pressed={isDashboardActive}
        aria-label={`Abrir Dashboard de Carga Competitiva (ICC ${data.icc}, ${data.iccLevel}, ${data.diffLabel})`}
        className="absolute inset-0 rounded-xl cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 z-0"
      />

      {/* Row 1: Header + Segmented 14D | 30D Toggle */}
      <div className="relative z-20 pointer-events-none flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[13px] font-bold text-white tracking-tight leading-none whitespace-nowrap">
            Carga vs. {tourLabel}
          </span>
          {data.formatFilter && data.formatFilter !== 'MIXTO' && (
            <span
              className={`text-[10px] font-bold tabular-nums leading-none whitespace-nowrap ${
                data.formatFilter === 'BO5' ? 'text-amber-300' : 'text-sky-300'
              }`}
            >
              · {data.formatFilter}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Ventana de carga competitiva"
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto inline-flex items-center gap-0.5 rounded-lg bg-[#080F1E] border border-[#1E293B] p-[2px] shrink-0"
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
                className={`h-[19px] px-2.5 rounded-md text-[11px] tabular-nums leading-none whitespace-nowrap transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                  isActive
                    ? `${NEON_SECONDARY_ACTIVE} !border-transparent`
                    : 'text-slate-200 font-semibold hover:text-white'
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: ICC Score + Level Badge + Skewed Neon % vs Tour Delta Chip with (i) */}
      <div className="relative z-30 pointer-events-none flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[19px] font-extrabold text-white tracking-tight tabular-nums leading-none whitespace-nowrap">
            ICC {data.icc}
          </span>
          <span
            className={`text-[10.5px] font-bold uppercase tracking-wider px-1.5 py-[2px] rounded-md border leading-none whitespace-nowrap ${ICC_BADGE_CLASSES[data.iccLevel]}`}
          >
            {data.iccLevel}
          </span>
        </div>

        <div className="relative pointer-events-auto inline-flex items-center gap-1.5 shrink-0">
          <span
            data-testid="competitive-load-diff-badge"
            className={`${DIFF_DELTA_CHIP_CLASS[data.diffTone]} inline-flex items-center justify-center px-3 py-[5.5px] text-[13px] tabular-nums whitespace-nowrap select-none`}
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
            className={`w-[19px] h-[19px] rounded-full inline-flex items-center justify-center border transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 shrink-0 ${
              openInfoKey === 'icc'
                ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-[0_0_10px_rgba(14,165,233,0.45)]'
                : 'bg-[#111B2E] border-slate-500/90 text-slate-200 hover:border-sky-400/80 hover:text-white'
            }`}
          >
            <Info className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
          </button>

          {openInfoKey === 'icc' && (
            <div
              role="dialog"
              aria-label={`Detalle de ${data.diffLabel}`}
              data-testid="competitive-load-info-popover"
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-2 w-[316px] max-w-[85vw] rounded-xl bg-[#0B1220]/98 border border-slate-700/90 shadow-[0_16px_40px_rgba(2,6,23,0.85)] backdrop-blur-md p-3.5 text-left z-[70]"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="text-xs font-bold text-[#F8FAFC] leading-tight">
                    Índice de Carga Competitiva (ICC v2)
                  </div>
                  <div className="text-[10.5px] text-sky-300 font-semibold mt-0.5 tabular-nums">
                    {data.matchesCount} part. · {data.courtHours.toFixed(1)}h · C_acum {(data.accumulatedLoad ?? 0).toFixed(2)}h eq.
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar información de ICC"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenInfoKey(null);
                  }}
                  className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2 text-[11px] text-slate-200 leading-snug">
                <div className="bg-[#111B2E] border border-[#1E293B] rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 tabular-nums">
                  Estrato: {data.stratum} {tourLabel} · {windowKey} · F_cong {(data.congestionFactor ?? 1).toFixed(2)}×
                </div>

                <p className="text-slate-300">
                  Modelo fisiológico acumulativo (decaimiento τ=5.5d, factor de superficie y congestión 7D acotada [1.00–1.35×]) frente a{' '}
                  <strong className="text-white">
                    {data.baseline.samplePlayers} jugadores ({data.stratum})
                  </strong>{' '}
                  con base <strong className="text-white">ICC {data.baseline.icc}</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#F97316]" />
                    Mayor carga / menos descanso
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#10B981]" />
                    Menor carga / mejor recuperación
                  </span>
                </div>

                <p className="text-[10.5px] text-slate-300 border-t border-[#1E293B] pt-1.5">
                  BAJA 0–44 · MEDIA 45–69 · ALTA 70–84 · CRÍTICA 85–100.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: High-Impact Broadcast Telemetry ICC Thermometer */}
      <div
        className="relative z-10 pointer-events-none flex items-center h-[24px] w-full my-[1px]"
        aria-hidden="true"
      >
        {/* Ambient neon under-glow clipped strictly to the active player score */}
        <div
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[14px] rounded-full blur-[7px] opacity-65 transition-all duration-300"
          style={{
            background: THERMAL_GRADIENT,
            clipPath: `inset(0 ${100 - markerPos}% 0 0 round 9999px)`,
          }}
        />

        {/* Recessed dark glass trough */}
        <div className="relative w-full h-[13px] rounded-full bg-[#050A14] border border-white/15 shadow-[inset_0_2px_4px_rgba(2,6,23,0.9)] overflow-hidden">
          {/* Ghosted full thermal spectrum so the unreached scale reads subtly */}
          <div
            className="absolute inset-0 opacity-[0.22]"
            style={{ background: THERMAL_GRADIENT }}
          />

          {/* Active illuminated thermal fill locked to exact 0–100% color stops */}
          <div
            className="absolute inset-0 transition-[clip-path] duration-300"
            style={{
              background: THERMAL_GRADIENT,
              clipPath: `inset(0 ${100 - markerPos}% 0 0 round 9999px)`,
              boxShadow: `0 0 12px ${markerStyle.trackGlow}`,
            }}
          />

          {/* Crisp specular glass highlight along the upper edge of the active fill */}
          <div
            className="absolute inset-x-0 top-0 h-[5px] transition-[clip-path] duration-300"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.08) 70%, rgba(255,255,255,0) 100%)',
              clipPath: `inset(0 ${100 - markerPos}% 0 0)`,
            }}
          />

          {/* Precision telemetry micro-segment dividers */}
          {[25, 50, 75].map((tick) => (
            <span
              key={tick}
              className="absolute top-0 bottom-0 w-[1.5px] bg-[#050A14]/65"
              style={{ left: `${tick}%` }}
            />
          ))}
        </div>

        {/* Crisp baseline reference hairline (no confusing numeric text) */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[2px] h-[20px] rounded-full bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.55)]"
          style={{ left: `${baselinePos}%` }}
        />

        {/* Subtle ambient halo behind the player indicator orb */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[22px] h-[22px] rounded-full blur-[5px] opacity-35 transition-all duration-300"
          style={{
            left: `${markerPos}%`,
            backgroundColor: markerStyle.bloom,
          }}
        />

        {/* Crisp white-rimmed player marker orb */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-[#E2E8F0] border-[2.5px] flex items-center justify-center transition-all duration-300"
          style={{
            left: `${markerPos}%`,
            borderColor: markerStyle.border,
            boxShadow: markerStyle.shadow,
          }}
        >
          <span
            className="w-[7px] h-[7px] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.5)]"
            style={{ backgroundColor: markerStyle.core }}
          />
        </div>
      </div>

      {/* Row 4: Single Row of 4 High-Impact Pills with Crisp Baseline & Delta % */}
      <div className="relative z-20 pointer-events-none grid grid-cols-4 gap-1.5 min-w-0">
        <LoadMiniPill
          pillKey="sets"
          shortLabel="Sets"
          valueText={`${data.setsPlayed}s`}
          baselineText={`m.${data.baseline.setsPlayed}`}
          deltaPctText={formatDeltaPct(data.setsPlayed, data.baseline.setsPlayed)}
          tone={setsTone}
          direction={setsDir}
          arrowTone={setsArrowTone}
          infoTitle="Sets disputados"
          infoComparison={`${data.setsPlayed} sets vs. med ${data.baseline.setsPlayed}`}
          infoStatusLabel={PILL_TONE_LABEL[setsTone].text}
          infoDescription={`Cantidad total de sets jugados por el tenista en los últimos ${windowKey}, comparados contra la media real de ${data.stratum} (${tourLabel}).`}
          infoImpact="Más sets acumulados indican mayor volumen de esfuerzo y desgaste neuromuscular en la ventana."
          isInfoOpen={openInfoKey === 'sets'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMiniPill
          pillKey="games"
          shortLabel="Games"
          valueText={`${data.gamesPlayed}g`}
          baselineText={`m.${data.baseline.gamesPlayed}`}
          deltaPctText={formatDeltaPct(data.gamesPlayed, data.baseline.gamesPlayed)}
          tone={gamesTone}
          direction={gamesDir}
          arrowTone={gamesArrowTone}
          infoTitle="Games totales"
          infoComparison={`${data.gamesPlayed} games vs. med ${data.baseline.gamesPlayed}`}
          infoStatusLabel={PILL_TONE_LABEL[gamesTone].text}
          infoDescription={`Suma de todos los games disputados en ${windowKey} (propios y del rival), frente al promedio real de ${data.stratum} (${tourLabel}).`}
          infoImpact="Es la base directa del volumen de juego en la fórmula del ICC; partidos largos elevan rápidamente este valor."
          isInfoOpen={openInfoKey === 'games'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMiniPill
          pillKey="tb"
          shortLabel="TB"
          valueText={`${data.tiebreaksPlayed} TB`}
          baselineText={`m.${data.baseline.tiebreaksPlayed}`}
          deltaPctText={formatDeltaPct(data.tiebreaksPlayed, data.baseline.tiebreaksPlayed)}
          tone={tbTone}
          direction={tbDir}
          arrowTone={tbArrowTone}
          infoTitle="Tiebreaks (7-6 / 6-7)"
          infoComparison={`${data.tiebreaksPlayed} TB vs. med ${data.baseline.tiebreaksPlayed}`}
          infoStatusLabel={PILL_TONE_LABEL[tbTone].text}
          infoDescription={`Sets definidos en tiebreak dentro de los últimos ${windowKey}, comparados contra la media de ${data.stratum} (${tourLabel}).`}
          infoImpact="Cada tiebreak suma +0.25h equivalentes (+15 min) en el ICC v2 por su alta tensión neuromuscular."
          alignRight
          isInfoOpen={openInfoKey === 'tb'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
        <LoadMiniPill
          pillKey="rest"
          shortLabel="Desc."
          valueText={restValueText}
          baselineText={restBaselineText}
          deltaPctText={
            restHasSample ? formatDeltaPct(data.avgRestHours, data.baseline.avgRestHours) : null
          }
          tone={restTone}
          direction={restDir}
          arrowTone={restArrowTone}
          infoTitle="Horas sin jugar (Desc.)"
          infoComparison={
            restHasSample
              ? `${data.avgRestHours}h vs. med ${data.baseline.avgRestHours}h`
              : `Fallback 72h vs. med ${data.baseline.avgRestHours}h`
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
              ? `Promedio de horas reales sin jugar entre partidos consecutivos (fin del partido previo → inicio del siguiente) en ${windowKey}, comparado contra ${data.stratum} (${tourLabel}). En total acumula ${data.offCourtHours.toFixed(1)}h sin jugar de ${data.windowTotalHours}h.`
              : `Con menos de 2 partidos en ${windowKey} no se puede medir un intervalo real, por lo que se aplica un fallback saludable de 72h. En la ventana acumula ${data.offCourtHours.toFixed(1)}h sin jugar de ${data.windowTotalHours}h.`
          }
          infoImpact="El descanso de los últimos 7D calibra el factor de congestión acotado F_cong [1.00–1.35×] del ICC v2."
          alignRight
          isInfoOpen={openInfoKey === 'rest'}
          onToggleInfo={toggleInfo}
          onCloseInfo={() => setOpenInfoKey(null)}
        />
      </div>
    </div>
  );
};
