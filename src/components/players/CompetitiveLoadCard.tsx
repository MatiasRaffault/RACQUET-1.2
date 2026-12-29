import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  CompetitiveLoadData,
  IccLevel,
  LoadWindowKey,
} from './competitiveLoadData';
import { NeonTickRing } from './NeonTickRing';

export interface CompetitiveLoadCardProps {
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  onChangeWindow: (next: LoadWindowKey) => void;
  onOpenDashboard?: () => void;
  isDashboardActive?: boolean;
}

type InfoPopoverKey = 'icc' | 'sets' | 'games' | 'tb' | 'rest' | null;
type CapsulePopoverKey = 'sets' | 'games' | 'tb' | 'rest';
type PillTone = 'emerald' | 'sky' | 'coral';

interface TierPalette {
  color: string;
  glow: string;
  specular: string;
}

/** Exact Blueprint A semantic palette by ICC v2 tier */
const ICC_TIER_PALETTE: Record<IccLevel, TierPalette> = {
  BAJA: {
    color: '#10B981',
    glow: 'rgba(16,185,129,0.55)',
    specular: 'rgba(16,185,129,0.45)',
  },
  MEDIA: {
    color: '#0EA5E9',
    glow: 'rgba(14,165,233,0.55)',
    specular: 'rgba(14,165,233,0.45)',
  },
  ALTA: {
    color: '#F97316',
    glow: 'rgba(249,115,22,0.55)',
    specular: 'rgba(249,115,22,0.45)',
  },
  'CRÍTICA': {
    color: '#F97316',
    glow: 'rgba(249,115,22,0.55)',
    specular: 'rgba(249,115,22,0.45)',
  },
};

const RULER_MARKS = [
  { pos: 0, label: '0', align: 'left' as const },
  { pos: 70, label: '70', align: 'center' as const },
  { pos: 85, label: '85', align: 'center' as const },
  { pos: 100, label: '100', align: 'right' as const },
];

const PILL_ACCENT_COLOR: Record<PillTone, string> = {
  emerald: '#10B981',
  sky: '#0EA5E9',
  coral: '#F97316',
};

const PILL_TONE_META: Record<PillTone, { text: string; colorClass: string }> = {
  coral: { text: 'Mayor carga', colorClass: 'text-[#F97316]' },
  sky: { text: 'En media', colorClass: 'text-[#0EA5E9]' },
  emerald: { text: 'Menor carga', colorClass: 'text-[#10B981]' },
};

interface ObsidianCapsuleProps {
  pillKey: CapsulePopoverKey;
  title: string;
  valueText: string;
  baselineText: string;
  rawValue: number;
  baselineValue: number;
  hasSample?: boolean;
  accent: '#10B981' | '#F97316';
  tone: PillTone;
  infoTitle: string;
  infoDescription: string;
  infoImpact: string;
  infoComparison: string;
  infoStatusLabel: string;
  alignRight?: boolean;
  isInfoOpen: boolean;
  onToggleInfo: (key: CapsulePopoverKey) => void;
  onHoverStart: (key: CapsulePopoverKey) => void;
  onHoverEnd: (key: CapsulePopoverKey) => void;
  onCloseInfo: () => void;
}

const ObsidianCapsule: React.FC<ObsidianCapsuleProps> = ({
  pillKey,
  title,
  valueText,
  baselineText,
  rawValue,
  baselineValue,
  hasSample = true,
  accent,
  tone,
  infoTitle,
  infoDescription,
  infoImpact,
  infoComparison,
  infoStatusLabel,
  alignRight = false,
  isInfoOpen,
  onToggleInfo,
  onHoverStart,
  onHoverEnd,
  onCloseInfo,
}) => {
  const pctOfMed =
    hasSample && baselineValue > 0
      ? Math.max(0, Math.round((rawValue / baselineValue) * 100))
      : 0;
  const barWidthPct = hasSample ? Math.min(100, pctOfMed) : 0;

  return (
    <div
      className="relative min-w-0 pointer-events-auto"
      onMouseEnter={() => onHoverStart(pillKey)}
      onMouseLeave={() => onHoverEnd(pillKey)}
    >
      <button
        type="button"
        aria-label={`${infoTitle}: ${valueText}. ${infoComparison}`}
        aria-expanded={isInfoOpen}
        data-testid={`load-pill-info-${pillKey}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleInfo(pillKey);
        }}
        className={`relative overflow-hidden w-full min-h-[60px] rounded-[10px] border bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] px-1.5 min-[1360px]:px-2 pt-1.5 pb-[9px] flex flex-col justify-between gap-1 min-w-0 shadow-[0_6px_14px_rgba(0,0,0,0.4)] transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] ${
          isInfoOpen ? 'border-[#3B5275]' : 'border-[#26354D] hover:border-[#3B5275]'
        }`}
      >
        {/* Línea 1: Título izquierda | % relativo derecha */}
        <div className="flex items-center justify-between gap-1 leading-none w-full min-w-0">
          <span className="text-[11.5px] min-[1360px]:text-[12px] font-semibold text-[#CBD5E1] whitespace-nowrap leading-none">
            {title}
          </span>
          <span
            className="text-[11.5px] min-[1360px]:text-[12px] font-bold tabular-nums whitespace-nowrap leading-none shrink-0"
            style={{ color: accent }}
          >
            {hasSample ? `${pctOfMed}%` : '—'}
          </span>
        </div>

        {/* Línea 2: Valor principal izquierda | med derecha (0% recorte) */}
        <div className="flex items-baseline justify-between gap-0.5 min-[1360px]:gap-1 min-w-0 leading-none w-full">
          <span className="text-[15px] min-[1360px]:text-[16.5px] font-black text-white tabular-nums whitespace-nowrap shrink-0 leading-none">
            {valueText}
          </span>
          <span className="text-[11.5px] font-semibold text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0 leading-none">
            {baselineText}
          </span>
        </div>

        {/* Línea 3: Micro-barra horizontal completa */}
        <div
          className="w-full h-[3.5px] rounded-full bg-[#1E293B] overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${barWidthPct}%`, backgroundColor: accent }}
          />
        </div>

        {/* Tira luminosa inferior obligatoria (3px con brillo visible) */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px]"
          style={{
            backgroundColor: accent,
            boxShadow: `0 -2px 12px ${accent}, 0 0 10px ${accent}`,
          }}
        />
      </button>

      {/* Popover contextual (conserva toda la lógica real) */}
      {isInfoOpen && (
        <div
          role="dialog"
          aria-label={`Explicación de ${infoTitle}`}
          data-testid={`load-pill-popover-${pillKey}`}
          onClick={(e) => e.stopPropagation()}
          className={`pointer-events-auto absolute top-full mt-2.5 w-[268px] max-w-[82vw] rounded-[12px] bg-[#0B1220]/98 border border-[#1E293B] shadow-[0_20px_48px_rgba(0,0,0,0.85)] backdrop-blur-xl p-3.5 text-left z-[70] ${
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
              <span className="text-[12px] font-bold text-[#F8FAFC] leading-tight">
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
              className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B]/60 cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#111B2E] border border-[#1E293B] rounded-[8px] px-2.5 py-1.5 mb-2.5 text-[11px] tabular-nums">
            <span className="text-[#F8FAFC] font-semibold">{infoComparison}</span>
            <span className={`font-bold whitespace-nowrap ${PILL_TONE_META[tone].colorClass}`}>
              {infoStatusLabel}
            </span>
          </div>

          <p className="text-[11.5px] text-slate-300 leading-relaxed mb-2">
            {infoDescription}
          </p>
          <p className="text-[10.5px] text-[#94A3B8] leading-snug border-t border-[#1E293B] pt-2">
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

function formatUtcEndClock(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

export const CompetitiveLoadCard: React.FC<CompetitiveLoadCardProps> = ({
  data,
  windowKey,
  onChangeWindow,
  onOpenDashboard,
  isDashboardActive = false,
}) => {
  const [pinnedInfoKey, setPinnedInfoKey] = useState<InfoPopoverKey>(null);
  const [hoveredInfoKey, setHoveredInfoKey] = useState<CapsulePopoverKey | null>(null);
  const hoverEnterTimerRef = useRef<number | null>(null);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const openInfoKey: InfoPopoverKey = pinnedInfoKey ?? hoveredInfoKey;

  const clearHoverTimers = () => {
    if (hoverEnterTimerRef.current !== null) {
      window.clearTimeout(hoverEnterTimerRef.current);
      hoverEnterTimerRef.current = null;
    }
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverTimers();
  }, []);

  useEffect(() => {
    if (!openInfoKey) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        clearHoverTimers();
        setPinnedInfoKey(null);
        setHoveredInfoKey(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clearHoverTimers();
        setPinnedInfoKey(null);
        setHoveredInfoKey(null);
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
    clearHoverTimers();
    setHoveredInfoKey(null);
    setPinnedInfoKey((prev) => (prev === key ? null : key));
  };

  const handleCapsuleHoverStart = (key: CapsulePopoverKey) => {
    if (pinnedInfoKey !== null) return;
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    if (hoverEnterTimerRef.current !== null) {
      window.clearTimeout(hoverEnterTimerRef.current);
    }
    hoverEnterTimerRef.current = window.setTimeout(() => {
      setHoveredInfoKey(key);
    }, 180);
  };

  const handleCapsuleHoverEnd = (key: CapsulePopoverKey) => {
    if (hoverEnterTimerRef.current !== null) {
      window.clearTimeout(hoverEnterTimerRef.current);
      hoverEnterTimerRef.current = null;
    }
    if (pinnedInfoKey !== null) return;
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      setHoveredInfoKey((prev) => (prev === key ? null : prev));
    }, 120);
  };

  const closeAllPopovers = () => {
    clearHoverTimers();
    setPinnedInfoKey(null);
    setHoveredInfoKey(null);
  };

  const tourLabel = data.tour;
  const tier = ICC_TIER_PALETTE[data.iccLevel];
  const clampedIcc = Math.min(100, Math.max(0, data.icc));
  const pillPos = Math.min(96, Math.max(4, data.icc));
  const isHighOverload = data.diffPct >= 20;

  const setsTone = getLoadStressPillTone(data.setsPlayed, data.baseline.setsPlayed);
  const gamesTone = getLoadStressPillTone(data.gamesPlayed, data.baseline.gamesPlayed);
  const tbTone = getLoadStressPillTone(data.tiebreaksPlayed, data.baseline.tiebreaksPlayed);

  const hasLiveRest = typeof data.hoursSinceLastMatch === 'number';
  const displayedRestHours = hasLiveRest ? data.hoursSinceLastMatch! : data.avgRestHours;
  const restHasSample = hasLiveRest || data.hasRestSample;

  const setsAccent: '#10B981' | '#F97316' =
    data.setsPlayed <= data.baseline.setsPlayed ? '#10B981' : '#F97316';
  const gamesAccent: '#10B981' | '#F97316' =
    data.gamesPlayed <= data.baseline.gamesPlayed ? '#10B981' : '#F97316';
  const tbAccent: '#10B981' | '#F97316' =
    data.tiebreaksPlayed <= data.baseline.tiebreaksPlayed ? '#10B981' : '#F97316';
  const restIsAlert =
    restHasSample && (displayedRestHours < 36 || displayedRestHours < data.baseline.avgRestHours);
  const restAccent: '#10B981' | '#F97316' = restIsAlert ? '#F97316' : '#10B981';

  const restTone: PillTone = !restHasSample
    ? 'sky'
    : restIsAlert
    ? 'coral'
    : displayedRestHours > data.baseline.avgRestHours * 1.1
    ? 'emerald'
    : 'sky';

  return (
    <div
      ref={cardRef}
      data-testid="competitive-load-card"
      className={`relative rounded-[16px] bg-[#0B1220] border p-2.5 min-[1360px]:p-4 flex flex-col justify-between gap-2.5 min-h-[156px] h-full cursor-pointer transition-colors shadow-[0_12px_32px_rgba(0,0,0,0.55)] font-['Inter',system-ui,sans-serif] ${
        isDashboardActive
          ? 'border-[#0EA5E9]/70'
          : 'border-[#1E293B] hover:border-[#334155]'
      }`}
    >
      {/* Clipped inner layer for the 1px specular top edge (keeps popovers unclipped) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] overflow-hidden z-0"
      >
        <div
          className="absolute inset-x-8 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent, ${tier.specular}, transparent)`,
          }}
        />
      </div>

      {/* Full-card accessible click target -> navigates to ICC Dashboard */}
      <button
        type="button"
        onClick={() => onOpenDashboard?.()}
        aria-pressed={isDashboardActive}
        aria-label={`Abrir Dashboard de Carga Competitiva (ICC ${data.icc}, ${data.iccLevel}, ${data.diffLabel})`}
        className="absolute inset-0 rounded-[16px] cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] z-0"
      />

      {/* 1. Fila 1 — Header (h: 44px) */}
      <div className="relative z-30 pointer-events-none min-h-[44px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        {/* Bloque Izquierdo */}
        <div className="flex items-center gap-3 min-w-0">
          <NeonTickRing value={data.icc} size={44} color={tier.color} glow={tier.glow} />

          <div className="flex flex-col min-w-0 gap-0.5">
            <div className="text-[15px] leading-[18px] tracking-[-0.01em] whitespace-nowrap">
              <span className="font-extrabold text-white">ICC · </span>
              <span className="font-extrabold" style={{ color: tier.color }}>
                {data.iccLevel}
              </span>
            </div>
            <div className="text-[13px] font-semibold text-[#CBD5E1] leading-[16px] truncate tabular-nums">
              Base {data.baseline.icc} · {data.stratum}
            </div>
          </div>
        </div>

        {/* Bloque Derecho */}
        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0 pointer-events-auto">
          {/* Toggle [14D | 30D] */}
          <div
            role="group"
            aria-label="Ventana de carga competitiva"
            onClick={(e) => e.stopPropagation()}
            className="h-[28px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] p-[2px] flex items-center"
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
                  className={`h-full px-2.5 rounded-[6px] tabular-nums whitespace-nowrap cursor-pointer transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-[12.5px] font-bold text-white shadow-[0_0_10px_rgba(14,165,233,0.35)]'
                      : 'text-[12.5px] font-semibold text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>

          {/* Pill comparativa */}
          <div className="relative">
            <button
              type="button"
              data-testid="competitive-load-diff-badge"
              aria-label={`Información sobre ${data.diffLabel} y carga ICC`}
              aria-expanded={openInfoKey === 'icc'}
              onClick={(e) => {
                e.stopPropagation();
                toggleInfo('icc');
              }}
              className={`h-[28px] px-2.5 rounded-full border flex items-center text-[12.5px] font-bold tabular-nums whitespace-nowrap cursor-pointer transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] ${
                isHighOverload
                  ? 'border-[#F97316]/70 bg-[#F97316]/12 text-[#FB923C] hover:bg-[#F97316]/20'
                  : 'border-[#0EA5E9]/65 bg-[#0EA5E9]/10 text-[#38BDF8] hover:bg-[#0EA5E9]/20'
              }`}
            >
              {data.diffLabel}
            </button>

            {openInfoKey === 'icc' && (
              <div
                role="dialog"
                aria-label={`Detalle de ${data.diffLabel}`}
                data-testid="competitive-load-info-popover"
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-2.5 w-[310px] max-w-[85vw] rounded-[12px] bg-[#0B1220]/98 border border-[#1E293B] shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-xl p-4 text-left z-[70]"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div>
                    <div className="text-[12.5px] font-bold text-[#F8FAFC] leading-tight">
                      Índice de Carga Competitiva (ICC)
                    </div>
                    <div className="text-[10.5px] text-[#38BDF8] font-medium mt-0.5 tabular-nums">
                      {data.matchesCount} part. · {data.courtHours.toFixed(1)}h en cancha · Ventana {windowKey}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar información de ICC"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeAllPopovers();
                    }}
                    className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B]/60 cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2.5 text-[11.5px] text-slate-300 leading-relaxed">
                  <div className="bg-[#111B2E] border border-[#1E293B] rounded-[8px] px-2.5 py-1.5 text-[11px] font-medium text-[#F8FAFC] tabular-nums">
                    Comparativa: {data.stratum} {tourLabel} · Base ICC {data.baseline.icc}
                  </div>
                  <p>
                    Resume el desgaste físico acumulado considerando el tiempo en cancha, la
                    superficie, los tiebreaks, las horas de descanso y la recuperación natural
                    entre partidos, frente a{' '}
                    <strong className="text-[#F8FAFC] font-semibold">
                      {data.baseline.samplePlayers} jugadores de su nivel
                    </strong>
                    .
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[10.5px] tabular-nums">
                    <span className="flex items-center gap-1.5 text-[#10B981]">
                      <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                      Baja 0–44
                    </span>
                    <span className="flex items-center gap-1.5 text-[#0EA5E9]">
                      <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" />
                      Media 45–69
                    </span>
                    <span className="flex items-center gap-1.5 text-[#F97316]">
                      <span className="w-2 h-2 rounded-full bg-[#F97316]" />
                      Alta 70–100
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Fila 2 — Termómetro con Píldora Flotante (h: 44px) */}
      <div className="relative z-10 pointer-events-none h-[44px] flex flex-col justify-end w-full" aria-hidden="true">
        {/* Píldora flotante encima del marcador */}
        <div
          className={`absolute top-0 h-[20px] px-2.5 rounded-full bg-[#0D1526] border flex items-center text-[12px] font-bold tabular-nums whitespace-nowrap shadow-md transition-all duration-300 ${
            pillPos <= 8
              ? 'left-0'
              : pillPos >= 92
              ? 'right-0'
              : '-translate-x-1/2'
          }`}
          style={{
            left: pillPos <= 8 || pillPos >= 92 ? undefined : `${pillPos}%`,
            borderColor: `${tier.color}A6`,
            color: tier.color,
          }}
        >
          ICC {data.icc}
        </div>

        {/* Pista horizontal 6px */}
        <div
          className="h-[6px] w-full rounded-full relative mb-0.5"
          style={{
            background: 'linear-gradient(90deg, #10B981 0%, #0EA5E9 55%, #F97316 100%)',
          }}
        >
          {/* Orbe luminoso 12x12 */}
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[12px] h-[12px] rounded-full bg-[#F8FAFC] border-[2.5px] transition-all duration-300"
            style={{
              left: `${clampedIcc}%`,
              borderColor: tier.color,
              boxShadow: `0 0 10px ${tier.glow}`,
            }}
          />
        </div>

        {/* Escala inferior */}
        <div className="relative h-[14px] mt-1 text-[12px] font-semibold text-[#94A3B8] tabular-nums leading-none">
          {RULER_MARKS.map((m) => (
            <span
              key={m.pos}
              className={`absolute top-0 whitespace-nowrap ${
                m.align === 'left'
                  ? 'left-0'
                  : m.align === 'right'
                  ? 'right-0'
                  : '-translate-x-1/2'
              }`}
              style={m.align === 'center' ? { left: `${m.pos}%` } : undefined}
            >
              {m.label}
            </span>
          ))}
        </div>
      </div>

      {/* 3. Fila 3 — 4 Cápsulas 3D Obsidian (h: 54px, gap: 10px) */}
      <div className="relative z-20 pointer-events-none grid grid-cols-2 sm:grid-cols-4 gap-1.5 min-[1360px]:gap-[10px] min-w-0">
        <ObsidianCapsule
          pillKey="sets"
          title="Sets"
          valueText={`${data.setsPlayed}s`}
          baselineText={`med ${data.baseline.setsPlayed}`}
          rawValue={data.setsPlayed}
          baselineValue={data.baseline.setsPlayed}
          accent={setsAccent}
          tone={setsTone}
          infoTitle="Sets disputados"
          infoComparison={`${data.setsPlayed} sets vs. med ${data.baseline.setsPlayed}`}
          infoStatusLabel={PILL_TONE_META[setsTone].text}
          infoDescription={`Cantidad total de sets jugados por el tenista en los últimos ${windowKey}, comparados contra la media real de ${data.stratum} (${tourLabel}).`}
          infoImpact="Más sets acumulados indican mayor volumen de esfuerzo y desgaste físico en la ventana."
          isInfoOpen={openInfoKey === 'sets'}
          onToggleInfo={toggleInfo}
          onHoverStart={handleCapsuleHoverStart}
          onHoverEnd={handleCapsuleHoverEnd}
          onCloseInfo={closeAllPopovers}
        />
        <ObsidianCapsule
          pillKey="games"
          title="Games"
          valueText={`${data.gamesPlayed}g`}
          baselineText={`med ${data.baseline.gamesPlayed}`}
          rawValue={data.gamesPlayed}
          baselineValue={data.baseline.gamesPlayed}
          accent={gamesAccent}
          tone={gamesTone}
          infoTitle="Games totales"
          infoComparison={`${data.gamesPlayed} games vs. med ${data.baseline.gamesPlayed}`}
          infoStatusLabel={PILL_TONE_META[gamesTone].text}
          infoDescription={`Suma de todos los games disputados en ${windowKey} (propios y del rival), frente al promedio real de ${data.stratum} (${tourLabel}).`}
          infoImpact="A mayor cantidad de games disputados, mayor desgaste sostenido en la ventana."
          isInfoOpen={openInfoKey === 'games'}
          onToggleInfo={toggleInfo}
          onHoverStart={handleCapsuleHoverStart}
          onHoverEnd={handleCapsuleHoverEnd}
          onCloseInfo={closeAllPopovers}
        />
        <ObsidianCapsule
          pillKey="tb"
          title="TB"
          valueText={`${data.tiebreaksPlayed} TB`}
          baselineText={`med ${data.baseline.tiebreaksPlayed}`}
          rawValue={data.tiebreaksPlayed}
          baselineValue={data.baseline.tiebreaksPlayed}
          accent={tbAccent}
          tone={tbTone}
          infoTitle="Tiebreaks (7-6 / 6-7)"
          infoComparison={`${data.tiebreaksPlayed} TB vs. med ${data.baseline.tiebreaksPlayed}`}
          infoStatusLabel={PILL_TONE_META[tbTone].text}
          infoDescription={`Sets definidos en tiebreak dentro de los últimos ${windowKey}, comparados contra la media de ${data.stratum} (${tourLabel}).`}
          infoImpact="Los tiebreaks añaden exigencia extra al ICC por su alta tensión física y mental."
          alignRight
          isInfoOpen={openInfoKey === 'tb'}
          onToggleInfo={toggleInfo}
          onHoverStart={handleCapsuleHoverStart}
          onHoverEnd={handleCapsuleHoverEnd}
          onCloseInfo={closeAllPopovers}
        />
        <ObsidianCapsule
          pillKey="rest"
          title="Descanso"
          valueText={restHasSample ? `${displayedRestHours}h` : '—'}
          baselineText={`med ${data.baseline.avgRestHours}h`}
          rawValue={displayedRestHours}
          baselineValue={data.baseline.avgRestHours}
          hasSample={restHasSample}
          accent={restAccent}
          tone={restTone}
          infoTitle="Descanso desde último partido"
          infoComparison={
            hasLiveRest && data.lastMatchElapsedLabel
              ? `${data.lastMatchElapsedLabel} sin jugar`
              : restHasSample
              ? `${data.avgRestHours}h vs. med ${data.baseline.avgRestHours}h`
              : `Referencia 72h vs. med ${data.baseline.avgRestHours}h`
          }
          infoStatusLabel={
            !restHasSample
              ? 'Muestra baja'
              : restIsAlert
              ? 'Recuperando'
              : restTone === 'emerald'
              ? 'Descansado'
              : 'En media'
          }
          infoDescription={
            hasLiveRest && data.lastMatchShortLabel
              ? `Transcurrieron ${data.lastMatchElapsedLabel ?? `${displayedRestHours}h`} en tiempo real desde que terminó su último partido (${data.lastMatchShortLabel}${
                  formatUtcEndClock(data.lastMatchEndedAtIso)
                    ? ` · fin ${formatUtcEndClock(data.lastMatchEndedAtIso)}`
                    : ''
                }${
                  data.lastMatchDurationMinutes ? ` · ${data.lastMatchDurationMinutes} min` : ''
                }).${
                  data.hasRestSample
                    ? ` Promedio entre partidos en ${windowKey}: ${data.avgRestHours}h (media ${data.stratum} ${tourLabel}: ${data.baseline.avgRestHours}h).`
                    : ` Media ${data.stratum} ${tourLabel}: ${data.baseline.avgRestHours}h.`
                }`
              : `Promedio de horas reales sin jugar entre partidos consecutivos en ${windowKey}, comparado contra ${data.stratum} (${tourLabel}). En total acumula ${data.offCourtHours.toFixed(1)}h fuera de cancha de ${data.windowTotalHours}h.`
          }
          infoImpact="Se actualiza minuto a minuto sumando las horas reales desde el cierre del último partido oficial o exhibición."
          alignRight
          isInfoOpen={openInfoKey === 'rest'}
          onToggleInfo={toggleInfo}
          onHoverStart={handleCapsuleHoverStart}
          onHoverEnd={handleCapsuleHoverEnd}
          onCloseInfo={closeAllPopovers}
        />
      </div>
    </div>
  );
};
