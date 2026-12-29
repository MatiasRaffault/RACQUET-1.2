import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Info,
  Layers,
  List,
  Star,
  X,
} from 'lucide-react';
import {
  ELITE_LOAD_CEILING,
  type CompetitiveLoadData,
  type IccLevel,
  type LoadFormatFilter,
  type LoadWindowKey,
} from './competitiveLoadData';
import {
  buildCalendarSlots,
  computeLedgerFilterCounts,
  getCompactPlayerName,
  getLastName,
  matchPassesLedgerFilter,
  type LoadLedgerFilter,
} from './loadDashboardData';
import { DailyLoadWaveCard } from './DailyLoadWaveCard';

export interface CompetitiveLoadDashboardProps {
  playerName: string;
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  formatFilter: LoadFormatFilter;
  onChangeWindow: (next: LoadWindowKey) => void;
  onChangeFormat: (next: LoadFormatFilter) => void;
  otherWindowMatchCount?: number;
  onClose: () => void;
}

type StageTab = 'curve' | 'ledger';
type MatchWeightZone = 'Liviano' | 'Medio' | 'Alto' | 'Crítico';

const ICC_THEME: Record<
  IccLevel,
  {
    color: string;
    colorSoft: string;
    glow: string;
    ambient: string;
    textClass: string;
    borderClass: string;
  }
> = {
  BAJA: {
    color: '#10B981',
    colorSoft: 'rgba(16,185,129,0.22)',
    glow: 'drop-shadow(0 0 18px rgba(16,185,129,0.55))',
    ambient: 'radial-gradient(circle at 50% 24%, rgba(16,185,129,0.18), transparent 62%)',
    textClass: 'text-[#34D399]',
    borderClass: 'border-[#10B981]/50',
  },
  MEDIA: {
    color: '#0EA5E9',
    colorSoft: 'rgba(14,165,233,0.22)',
    glow: 'drop-shadow(0 0 18px rgba(14,165,233,0.55))',
    ambient: 'radial-gradient(circle at 50% 24%, rgba(14,165,233,0.18), transparent 62%)',
    textClass: 'text-[#38BDF8]',
    borderClass: 'border-[#0EA5E9]/50',
  },
  ALTA: {
    color: '#F97316',
    colorSoft: 'rgba(249,115,22,0.24)',
    glow: 'drop-shadow(0 0 18px rgba(249,115,22,0.62))',
    ambient: 'radial-gradient(circle at 50% 24%, rgba(249,115,22,0.20), transparent 62%)',
    textClass: 'text-[#FB923C]',
    borderClass: 'border-[#F97316]/55',
  },
  'CRÍTICA': {
    color: '#EF4444',
    colorSoft: 'rgba(239,68,68,0.28)',
    glow: 'drop-shadow(0 0 20px rgba(239,68,68,0.72))',
    ambient: 'radial-gradient(circle at 50% 24%, rgba(239,68,68,0.26), transparent 62%)',
    textClass: 'text-[#F87171]',
    borderClass: 'border-[#EF4444]/65',
  },
};

const WEIGHT_ZONE_STYLE: Record<
  MatchWeightZone,
  { dot: string; text: string; badge: string }
> = {
  Liviano: {
    dot: 'bg-[#10B981]',
    text: 'text-[#34D399]',
    badge: 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]',
  },
  Medio: {
    dot: 'bg-[#0EA5E9]',
    text: 'text-[#38BDF8]',
    badge: 'bg-[#0EA5E9]/15 border-[#0EA5E9]/40 text-[#7DD3FC]',
  },
  Alto: {
    dot: 'bg-[#F97316]',
    text: 'text-[#FB923C]',
    badge: 'bg-[#F97316]/16 border-[#F97316]/45 text-[#FDBA74]',
  },
  'Crítico': {
    dot: 'bg-[#EF4444]',
    text: 'text-[#F87171]',
    badge: 'bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FCA5A5]',
  },
};

function getMatchWeightZone(eqHours: number, isBo5: boolean): MatchWeightZone {
  if (isBo5) {
    if (eqHours > 4.2) return 'Crítico';
    if (eqHours > 3.2) return 'Alto';
    if (eqHours >= 2.0) return 'Medio';
    return 'Liviano';
  }
  if (eqHours > 2.8) return 'Crítico';
  if (eqHours > 2.2) return 'Alto';
  if (eqHours >= 1.3) return 'Medio';
  return 'Liviano';
}

function getDiffTextClass(tone: CompetitiveLoadData['diffTone']): string {
  if (tone === 'high') return 'text-[#FDBA74]';
  if (tone === 'low') return 'text-[#6EE7B7]';
  return 'text-[#7DD3FC]';
}

function formatSurfaceLabel(surface: string): string {
  const s = surface.toLowerCase();
  if (s.includes('clay') || s.includes('arcilla')) return 'Clay';
  if (s.includes('grass') || s.includes('césped') || s.includes('cesped')) return 'Grass';
  if (s.includes('indoor')) return 'Indoor';
  return 'Hard';
}

export const CompetitiveLoadDashboard: React.FC<CompetitiveLoadDashboardProps> = ({
  playerName,
  data,
  windowKey,
  formatFilter,
  onChangeWindow,
  onChangeFormat,
  otherWindowMatchCount = 0,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StageTab>('curve');
  const [ledgerFilter, setLedgerFilter] = useState<LoadLedgerFilter>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [isFormulaInfoOpen, setIsFormulaInfoOpen] = useState(false);
  const formulaInfoRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    setSelectedMatchId(null);
    setLedgerFilter('all');
  }, [playerName, windowKey, formatFilter]);

  useEffect(() => {
    if (activeTab === 'ledger' && selectedMatchId) {
      const el = rowRefs.current[selectedMatchId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [activeTab, selectedMatchId]);

  useEffect(() => {
    if (!isFormulaInfoOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (formulaInfoRef.current && !formulaInfoRef.current.contains(e.target as Node)) {
        setIsFormulaInfoOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFormulaInfoOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isFormulaInfoOpen]);

  const windowDays: 14 | 30 = windowKey === '14D' ? 14 : 30;
  const otherWindowKey: LoadWindowKey = windowKey === '14D' ? '30D' : '14D';

  const { dayByMatchId } = useMemo(
    () => buildCalendarSlots(data.windowMatches, windowDays),
    [data.windowMatches, windowDays]
  );
  const filterCounts = useMemo(
    () => computeLedgerFilterCounts(data.windowMatches),
    [data.windowMatches]
  );

  const filteredRows = useMemo(
    () => data.windowMatches.filter((m) => matchPassesLedgerFilter(m, ledgerFilter)),
    [data.windowMatches, ledgerFilter]
  );

  const recentPreviewMatches = useMemo(
    () => data.windowMatches.slice(0, 3),
    [data.windowMatches]
  );

  // Real derived telemetry for the right-stage summary ribbon & surface mix
  const stageStats = useMemo(() => {
    const matches = data.windowMatches;
    if (matches.length === 0) {
      return {
        peakEqHours: 0,
        peakSub: 'Sin datos',
        peakZone: 'Liviano' as MatchWeightZone,
        avgEqHours: 0,
        avgCourtHours: 0,
        latestResidual: 0,
        latestSub: 'Sin actividad',
        minRestHours: null as number | null,
        surfaceMix: [] as Array<{ label: string; pct: number }>,
      };
    }

    let peakMatch = matches[0];
    let peakEq = peakMatch.equivalentHours ?? peakMatch.durationMinutes / 60;
    let sumEq = 0;
    let minRest: number | null = null;
    const surfaceCount = new Map<string, number>();

    for (const m of matches) {
      const eq = m.equivalentHours ?? m.durationMinutes / 60;
      sumEq += eq;
      if (eq > peakEq) {
        peakEq = eq;
        peakMatch = m;
      }
      if (m.restHoursBefore !== null) {
        if (minRest === null || m.restHoursBefore < minRest) {
          minRest = m.restHoursBefore;
        }
      }
      const lbl = formatSurfaceLabel(m.surface);
      surfaceCount.set(lbl, (surfaceCount.get(lbl) ?? 0) + 1);
    }

    const latest = matches[0];
    const latestEq = latest.equivalentHours ?? latest.durationMinutes / 60;
    const latestResidual = latestEq * (latest.decayWeight ?? 1);
    const latestDay = dayByMatchId[latest.matchId];

    const surfaceMix = Array.from(surfaceCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([label, cnt]) => ({
        label,
        pct: Math.round((cnt / matches.length) * 100),
      }));

    return {
      peakEqHours: peakEq,
      peakSub: `D${dayByMatchId[peakMatch.matchId] ?? '—'} · ${getLastName(peakMatch.opponentName)}`,
      peakZone: getMatchWeightZone(peakEq, peakMatch.bestOf === 5),
      avgEqHours: sumEq / matches.length,
      avgCourtHours: data.courtHours / matches.length,
      latestResidual,
      latestSub: `D${latestDay ?? '—'} · ${Math.round((latest.decayWeight ?? 1) * 100)}% act.`,
      minRestHours: minRest,
      surfaceMix,
    };
  }, [data.windowMatches, data.courtHours, dayByMatchId]);

  const formatCounts = data.formatCounts ?? {
    mixto: data.matchesCount,
    bo3: data.windowMatches.filter((m) => m.bestOf !== 5).length,
    bo5: data.windowMatches.filter((m) => m.bestOf === 5).length,
  };

  const breakdown = data.formatBreakdown ?? {
    bo3Count: data.windowMatches.filter((m) => m.bestOf !== 5).length,
    bo5Count: data.windowMatches.filter((m) => m.bestOf === 5).length,
    bo3Hours: data.courtHours,
    bo5Hours: 0,
    bo3EqHours: data.totalEqHours ?? data.courtHours,
    bo5EqHours: 0,
    bo3Games: data.gamesPlayed,
    bo5Games: 0,
    bo3Pct: data.matchesCount > 0 ? 100 : 0,
    bo5Pct: 0,
    hasTransition: false,
    lastTransitionLabel: null,
  };

  const theme = ICC_THEME[data.iccLevel];
  const accumulatedLoad = data.accumulatedLoad ?? 0;
  const congestionFactor = data.congestionFactor ?? 1.0;
  const congestionSummary =
    congestionFactor >= 1.2
      ? { label: 'Ritmo muy exigente', colorClass: 'text-[#F87171]', barLevel: 'Muy alta' }
      : congestionFactor > 1.08
      ? { label: 'Ritmo exigente', colorClass: 'text-[#FB923C]', barLevel: 'Alta' }
      : congestionFactor > 1.0
      ? { label: 'Ritmo activo', colorClass: 'text-[#38BDF8]', barLevel: 'Moderada' }
      : { label: 'Buena recuperación', colorClass: 'text-[#34D399]', barLevel: 'Baja' };
  const hasBo5Matches =
    formatFilter === 'BO5'
      ? true
      : formatFilter === 'BO3'
      ? false
      : data.windowMatches.some((m) => m.bestOf === 5);

  // High-impact 132px precision radial SVG arc gauge
  const ringSize = 132;
  const ringCenter = ringSize / 2;
  const ringRadius = 53;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedIcc = Math.min(100, Math.max(0, data.icc));
  const ringDashOffset = ringCircumference * (1 - clampedIcc / 100);
  const iccMarkerPct = Math.min(97, Math.max(3, clampedIcc));

  // Glowing beacon dot at exact progress tip
  const tipAngleRad = ((clampedIcc / 100) * 360 - 90) * (Math.PI / 180);
  const tipX = ringCenter + ringRadius * Math.cos(tipAngleRad);
  const tipY = ringCenter + ringRadius * Math.sin(tipAngleRad);

  // Bar fill percentages
  const acumBarPct = Math.min(
    100,
    Math.max(accumulatedLoad > 0 ? 4 : 0, (accumulatedLoad / ELITE_LOAD_CEILING) * 100)
  );
  const congBarPct = Math.min(
    100,
    Math.max(congestionFactor > 1 ? 6 : 2, ((congestionFactor - 1) / 0.35) * 100)
  );
  const tbBarPct = Math.min(
    100,
    Math.max(data.tiebreaksPlayed > 0 ? 8 : 0, (data.tiebreaksPlayed / Math.max(4, data.tiebreaksPlayed)) * 100)
  );

  const restDisplay = data.hasRestSample ? `${data.avgRestHours}h` : '—';
  const restIsLow = data.hasRestSample && data.avgRestHours < 36;
  const congIsHigh = congestionFactor > 1.1;

  const formatOptions: Array<{ id: LoadFormatFilter; label: string; count: number }> = [
    { id: 'MIXTO', label: 'Mixto', count: formatCounts.mixto },
    { id: 'BO3', label: 'BO3', count: formatCounts.bo3 },
    { id: 'BO5', label: 'BO5', count: formatCounts.bo5 },
  ];

  const ledgerChips: Array<{ id: LoadLedgerFilter; label: string; count: number }> = [
    { id: 'all', label: 'Todos', count: filterCounts.all },
    { id: 'tb', label: 'Con TB', count: filterCounts.tb },
    { id: 'rest36', label: 'Desc. <36h', count: filterCounts.rest36 },
  ];

  const hasEmptyFormatSlice = data.matchesCount === 0 && formatFilter !== 'MIXTO';

  const handleJumpToMatch = (matchId: string) => {
    setSelectedMatchId(matchId);
    setLedgerFilter('all');
    setActiveTab('ledger');
  };

  const peakZoneStyle = WEIGHT_ZONE_STYLE[stageStats.peakZone];

  return (
    <div
      data-testid="competitive-load-dashboard"
      className="lg:col-span-12 w-full bg-[#060B14] text-slate-100 p-2.5 flex flex-col gap-2.5 rounded-xl border border-[#1E293B] overflow-hidden"
    >
      {/* A. Unified Precision Header */}
      <header className="h-11 shrink-0 rounded-lg bg-[#0B1220] border border-[#1E293B] px-3 flex items-center justify-between gap-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, ${theme.color} 0%, #0EA5E9 55%, #10B981 100%)`,
          }}
        />
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-2.5 rounded-md bg-[#111B2E] border border-slate-700/80 text-[11.5px] font-bold text-slate-100 hover:border-[#0EA5E9] hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <h3 className="text-[15px] font-extrabold tracking-tight text-white leading-none whitespace-nowrap">
            {playerName}
          </h3>
          <span
            data-testid="dashboard-stratum-pill"
            className="text-xs font-medium text-slate-400 tabular-nums whitespace-nowrap truncate"
          >
            #{data.playerRank} {data.tour}
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            Estrato <strong className="text-slate-200 font-semibold">{data.stratum}</strong>
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            Ventana <strong className="text-slate-200 font-semibold">{windowKey}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Format Selector: Mixto | BO3 | BO5 */}
          <div
            role="group"
            aria-label="Filtrar por formato de partido"
            className="inline-flex items-center gap-0.5 rounded-md bg-[#060B14] border border-[#1E293B] p-[2px]"
          >
            {formatOptions.map((opt) => {
              const isActive = formatFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isActive}
                  data-testid={`icc-format-${opt.id.toLowerCase()}`}
                  onClick={() => onChangeFormat(opt.id)}
                  className={`h-[26px] px-2.5 rounded text-[11.5px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0EA5E9] text-white shadow-[0_0_10px_rgba(14,165,233,0.42)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>

          <span aria-hidden="true" className="h-4 w-px bg-[#1E293B]" />

          {/* Window Selector: 14D | 30D */}
          <div
            role="group"
            aria-label="Ventana del Dashboard ICC"
            className="inline-flex items-center gap-0.5 rounded-md bg-[#060B14] border border-[#1E293B] p-[2px]"
          >
            {(['14D', '30D'] as const).map((w) => {
              const isActive = windowKey === w;
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={isActive}
                  data-testid={`icc-window-${w}`}
                  onClick={() => onChangeWindow(w)}
                  className={`h-[26px] px-2.5 rounded text-[11.5px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0EA5E9] text-white shadow-[0_0_10px_rgba(14,165,233,0.42)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* B. Compact High-Impact 2-Column Cockpit (No dead voids, tightly packed!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
        {/* 1) Left Telemetry Rail (col-span-4) */}
        <aside
          aria-label="Desglose ICC"
          className="lg:col-span-4 rounded-xl bg-[#0B1220] border border-[#1E293B] p-3 flex flex-col gap-2.5 relative overflow-visible"
        >
          {/* Ambient radial glow strictly clipped */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden"
            style={{ background: theme.ambient }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] rounded-t-xl"
            style={{
              background: `linear-gradient(90deg, ${theme.color} 0%, rgba(14,165,233,0.4) 55%, transparent 100%)`,
            }}
          />

          {/* Header row */}
          <div className="relative z-20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-[12.5px] font-extrabold tracking-tight text-white leading-none whitespace-nowrap">
                01. Desglose ICC
                <span className="ml-1.5 font-mono text-[11px] font-semibold text-slate-400">
                  · {data.matchesCount} part.
                </span>
              </h4>
            </div>

            <div ref={formulaInfoRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Qué es el ICC"
                aria-expanded={isFormulaInfoOpen}
                onClick={() => setIsFormulaInfoOpen((prev) => !prev)}
                className={`w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isFormulaInfoOpen
                    ? 'bg-[#0EA5E9]/25 border-[#0EA5E9] text-white'
                    : 'bg-[#111B2E] border-slate-600 text-slate-200 hover:border-[#0EA5E9] hover:text-white'
                }`}
              >
                <Info className="w-3 h-3" aria-hidden="true" />
              </button>

              {isFormulaInfoOpen && (
                <div
                  role="dialog"
                  aria-label="Qué es el ICC"
                  className="absolute right-0 top-full mt-2 w-[308px] rounded-xl bg-[#0B1220]/98 border border-slate-700 shadow-[0_20px_50px_rgba(2,6,23,0.92)] backdrop-blur-md p-3.5 text-left z-50"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold text-white">Índice de Carga Competitiva (ICC)</span>
                    <button
                      type="button"
                      aria-label="Cerrar explicación"
                      onClick={() => setIsFormulaInfoOpen(false)}
                      className="w-5 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#111B2E] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-[11.5px] text-slate-100 leading-relaxed mb-2">
                    El ICC resume cuánto desgaste físico real acumula el jugador en los últimos{' '}
                    {windowKey}, en una escala de 0 (fresco) a 100 (carga crítica).
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed mb-2.5">
                    Tiene en cuenta el tiempo en cancha, la exigencia de cada superficie (la arcilla
                    desgasta más que el césped o indoor), la tensión extra de los tiebreaks, el
                    descanso entre partidos y la recuperación natural con el paso de los días.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-semibold pt-2 border-t border-[#1E293B] text-slate-200">
                    <span><strong className="text-[#34D399]">BAJA</strong> 0–44</span>
                    <span><strong className="text-[#38BDF8]">MEDIA</strong> 45–69</span>
                    <span><strong className="text-[#FB923C]">ALTA</strong> 70–84</span>
                    <span><strong className="text-[#F87171]">CRÍTICA</strong> 85–100</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Hero Radial Arc Gauge + 4-Zone Thermal Bar */}
          <div className="relative z-10 flex flex-col items-center pt-0.5 pb-1">
            <div className="relative w-[132px] h-[132px] flex items-center justify-center">
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="overflow-visible"
                style={{ filter: theme.glow }}
                aria-hidden="true"
              >
                {/* Outer precision degree ring */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius + 9}
                  fill="none"
                  stroke="rgba(148,163,184,0.2)"
                  strokeWidth="1"
                  strokeDasharray="2 5.5"
                />
                {/* Inner hairline bezel */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius - 10}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="1"
                />
                {/* Background track */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius}
                  fill="none"
                  stroke="#111B2E"
                  strokeWidth="10.5"
                />
                {/* Active progress arc */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius}
                  fill="none"
                  stroke={theme.color}
                  strokeWidth="10.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  transform={`rotate(-90 ${ringCenter} ${ringCenter})`}
                  className="transition-all duration-500"
                />
                {/* Glowing beacon dot at tip */}
                {clampedIcc > 0 && (
                  <circle
                    cx={tipX}
                    cy={tipY}
                    r={4}
                    fill="#FFFFFF"
                    stroke={theme.color}
                    strokeWidth="2"
                  />
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  data-testid="icc-hero-score"
                  className={`text-[42px] font-black tracking-tight tabular-nums leading-none ${theme.textClass}`}
                >
                  {data.icc}
                </span>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums mt-1">
                  / 100
                </span>
              </div>
            </div>

            {/* Clean unboxed semantic level & Tour delta */}
            <div className="flex items-center gap-2 text-[12px] font-extrabold mt-1 tabular-nums">
              <span className={`tracking-wider uppercase ${theme.textClass}`}>
                {data.iccLevel}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={`font-bold ${getDiffTextClass(data.diffTone)}`}>
                {data.diffLabel}
              </span>
            </div>

            {/* 4-Zone Thermal Scale: 0 · 45 · 70 · 85 · 100 */}
            <div className="w-full mt-2.5">
              <div className="relative h-2 w-full rounded-full overflow-hidden flex gap-[2px]">
                <div className="h-full w-[45%] bg-[#10B981]/80" />
                <div className="h-full w-[25%] bg-[#0EA5E9]/82" />
                <div className="h-full w-[15%] bg-[#F97316]/88" />
                <div className="h-full w-[15%] bg-[#EF4444]/95" />
                <span
                  aria-hidden="true"
                  style={{ left: `${iccMarkerPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[4px] h-3.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold mt-1 tabular-nums">
                <span className="text-[#34D399]">Baja 0–44</span>
                <span className="text-[#38BDF8]">Media 45–69</span>
                <span className="text-[#FB923C]">Alta 70–84</span>
                <span className="text-[#F87171]">Crítica 85+</span>
              </div>
            </div>
          </div>

          {/* Live Plain-Language Load Summary Strip */}
          <div className="relative z-10 rounded-md bg-[#060B14]/85 border border-[#1E293B] px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-300 text-center tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
            Acumulado <strong className="font-mono text-[#38BDF8]">{accumulatedLoad.toFixed(1)}h eq.</strong>
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            <strong className={congestionSummary.colorClass}>{congestionSummary.label}</strong>
          </div>

          {/* 2×2 High-Contrast Hairline-Divided Metric Matrix */}
          <div className="relative z-10 grid grid-cols-2 rounded-lg bg-[#0E1729]/85 border border-[#1E293B] overflow-hidden tabular-nums">
            <div className="px-3 py-2 border-r border-b border-[#1E293B]">
              <div className="text-[11px] font-medium text-slate-400 leading-none">Partidos</div>
              <div className="flex items-baseline justify-between gap-1 mt-1">
                <span className="text-[19px] font-extrabold text-white leading-none">
                  {data.matchesCount}
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 whitespace-nowrap">
                  {breakdown.bo3Count} B3 · {breakdown.bo5Count} B5
                </span>
              </div>
            </div>

            <div className="px-3 py-2 border-b border-[#1E293B]">
              <div className="text-[11px] font-medium text-slate-400 leading-none">En cancha</div>
              <div className="flex items-baseline justify-between gap-1 mt-1">
                <span className="text-[19px] font-extrabold text-white leading-none">
                  {data.courtHours.toFixed(1)}h
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 whitespace-nowrap">
                  {stageStats.avgCourtHours.toFixed(1)}h/p
                </span>
              </div>
            </div>

            <div className="px-3 py-2 border-r border-[#1E293B]">
              <div className="text-[11px] font-medium text-slate-400 leading-none">Tiebreaks</div>
              <div className="flex items-baseline justify-between gap-1 mt-1">
                <span
                  className={`text-[19px] font-extrabold leading-none ${
                    data.tiebreaksPlayed > 0 ? 'text-[#FB923C]' : 'text-slate-100'
                  }`}
                >
                  {data.tiebreaksPlayed} TB
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 whitespace-nowrap">
                  {data.tiebreaksPlayed > 0 ? 'alta tensión' : 'sin TB'}
                </span>
              </div>
            </div>

            <div className="px-3 py-2">
              <div className="text-[11px] font-medium text-slate-400 leading-none">Desc. prom.</div>
              <div className="flex items-baseline justify-between gap-1 mt-1">
                <span
                  className={`text-[19px] font-extrabold leading-none ${
                    !data.hasRestSample
                      ? 'text-slate-200'
                      : restIsLow
                      ? 'text-[#FB923C]'
                      : 'text-[#34D399]'
                  }`}
                >
                  {restDisplay}
                </span>
                <span
                  className={`text-[10.5px] font-semibold whitespace-nowrap ${
                    !data.hasRestSample
                      ? 'text-slate-500'
                      : restIsLow
                      ? 'text-[#FDBA74]'
                      : 'text-[#6EE7B7]'
                  }`}
                >
                  {!data.hasRestSample ? 'sin par' : restIsLow ? '<36h' : 'óptimo'}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Physiological Progress Drivers */}
          <div className="relative z-10 space-y-2 pt-0.5">
            <div>
              <div className="flex items-center justify-between gap-2 text-[11.5px] mb-1 tabular-nums">
                <span className="text-slate-200 font-semibold whitespace-nowrap">Carga acumulada</span>
                <span className="font-mono text-[#38BDF8] font-bold whitespace-nowrap">
                  {accumulatedLoad.toFixed(1)}h eq.
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] transition-all duration-300"
                  style={{ width: `${acumBarPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-[11.5px] mb-1 tabular-nums">
                <span className="text-slate-200 font-semibold whitespace-nowrap">Congestión 7D</span>
                <span
                  className={`font-bold whitespace-nowrap ${
                    congIsHigh ? 'text-[#FB923C]' : 'text-[#34D399]'
                  }`}
                >
                  {congestionSummary.barLevel}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    congIsHigh
                      ? 'bg-gradient-to-r from-[#F97316] to-[#EF4444]'
                      : 'bg-gradient-to-r from-[#059669] to-[#34D399]'
                  }`}
                  style={{ width: `${congBarPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-[11.5px] mb-1 tabular-nums">
                <span className="text-slate-200 font-semibold whitespace-nowrap">Tensión tiebreaks</span>
                <span className="font-mono text-[#FB923C] font-bold whitespace-nowrap">
                  {data.tiebreaksPlayed} TB
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#FB923C] transition-all duration-300"
                  style={{ width: `${tbBarPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Format + Real Surface Distribution Footer */}
          <div className="relative z-10 pt-2 border-t border-[#1E293B] space-y-1.5 mt-auto">
            <div className="h-1.5 w-full rounded-full bg-[#111B2E] overflow-hidden flex gap-[2px]">
              {breakdown.bo3Pct > 0 && (
                <div
                  className="h-full bg-[#0EA5E9] transition-all duration-300"
                  style={{ width: `${breakdown.bo3Pct}%` }}
                />
              )}
              {breakdown.bo5Pct > 0 && (
                <div
                  className="h-full bg-[#F97316] transition-all duration-300"
                  style={{ width: `${breakdown.bo5Pct}%` }}
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-[#38BDF8]">BO3 {breakdown.bo3Pct}%</span>
                <span className="text-slate-600">·</span>
                <span className="text-[#FB923C]">BO5 {breakdown.bo5Pct}%</span>
              </div>
              {stageStats.surfaceMix.length > 0 && (
                <span className="text-slate-400 font-medium whitespace-nowrap truncate">
                  {stageStats.surfaceMix.map((s) => `${s.label} ${s.pct}%`).join(' · ')}
                </span>
              )}
            </div>
          </div>
        </aside>

        {/* 2) Right Primary Stage (col-span-8) */}
        <section
          aria-label="Escenario principal de carga competitiva"
          className="lg:col-span-8 rounded-xl bg-[#0B1220] border border-[#1E293B] p-3 flex flex-col gap-2 min-h-0"
        >
          {/* Smart Tabs Header */}
          <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
            <div
              role="tablist"
              aria-label="Vistas de carga competitiva"
              className="inline-flex items-center gap-0.5 rounded-md bg-[#060B14] border border-[#1E293B] p-[2px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'curve'}
                data-testid="l4-tab-curve"
                onClick={() => setActiveTab('curve')}
                className={`h-7 px-3 rounded text-[12px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'curve'
                    ? 'bg-[#0EA5E9] text-white shadow-[0_0_10px_rgba(14,165,233,0.4)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Curva de Carga ({windowDays}D)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ledger'}
                data-testid="l4-tab-ledger"
                onClick={() => setActiveTab('ledger')}
                className={`h-7 px-3 rounded text-[12px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'ledger'
                    ? 'bg-[#0EA5E9] text-white shadow-[0_0_10px_rgba(14,165,233,0.4)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Registro Cronológico ({data.matchesCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Clean unboxed 4-weight legend */}
              <div className="hidden xl:flex items-center gap-2 text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                <span className="text-[#34D399]">Liviano</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-[#38BDF8]">Medio</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-[#FB923C]">Alto</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-[#F87171]">Crítico</span>
              </div>

              <span
                data-testid="wave-format-pill"
                className={`text-[11.5px] font-bold tabular-nums whitespace-nowrap ${
                  hasBo5Matches ? 'text-[#FDBA74]' : 'text-[#7DD3FC]'
                }`}
              >
                {hasBo5Matches ? 'Bo5 · Grand Slam' : 'Bo3 · Circuito'}
              </span>
            </div>
          </div>

          {/* High-Impact 4-Cell Summary Telemetry Ribbon (100% real computed data) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 rounded-lg bg-[#060B14]/90 border border-[#1E293B] divide-x divide-[#1E293B] shrink-0 tabular-nums">
            <div className="px-3 py-1.5 min-w-0">
              <div className="text-[10.5px] font-medium text-slate-400 leading-none">
                Pico máx.
              </div>
              <div className="flex items-baseline gap-1.5 mt-1 leading-none">
                <span className={`text-[16px] font-extrabold ${peakZoneStyle.text}`}>
                  {stageStats.peakEqHours.toFixed(2)}h
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 truncate">
                  {stageStats.peakSub}
                </span>
              </div>
            </div>

            <div className="px-3 py-1.5 min-w-0">
              <div className="text-[10.5px] font-medium text-slate-400 leading-none">
                Media / Partido
              </div>
              <div className="flex items-baseline gap-1.5 mt-1 leading-none">
                <span className="text-[16px] font-extrabold text-white">
                  {stageStats.avgEqHours.toFixed(2)}h
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 truncate">
                  eq. por cruce
                </span>
              </div>
            </div>

            <div className="px-3 py-1.5 min-w-0">
              <div className="text-[10.5px] font-medium text-slate-400 leading-none">
                Residual hoy
              </div>
              <div className="flex items-baseline gap-1.5 mt-1 leading-none">
                <span className="text-[16px] font-extrabold text-[#38BDF8]">
                  {stageStats.latestResidual.toFixed(2)}h
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 truncate">
                  {stageStats.latestSub}
                </span>
              </div>
            </div>

            <div className="px-3 py-1.5 min-w-0">
              <div className="text-[10.5px] font-medium text-slate-400 leading-none">
                Desc. mínimo
              </div>
              <div className="flex items-baseline gap-1.5 mt-1 leading-none">
                <span
                  className={`text-[16px] font-extrabold ${
                    stageStats.minRestHours === null
                      ? 'text-slate-300'
                      : stageStats.minRestHours < 36
                      ? 'text-[#FB923C]'
                      : 'text-[#34D399]'
                  }`}
                >
                  {stageStats.minRestHours !== null ? `${stageStats.minRestHours}h` : '—'}
                </span>
                <span className="text-[10.5px] font-semibold text-slate-400 truncate">
                  {stageStats.minRestHours === null
                    ? 'sin intervalo'
                    : stageStats.minRestHours < 36
                    ? 'congestión'
                    : 'recuperado'}
                </span>
              </div>
            </div>
          </div>

          {/* Empty state when BO3/BO5 slice has 0 matches */}
          {hasEmptyFormatSlice ? (
            <div
              data-testid="icc-empty-format-state"
              className="flex-1 min-h-[300px] rounded-xl bg-[#060B14]/70 border border-[#1E293B] flex flex-col items-center justify-center text-center px-6 gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#111B2E] border border-[#1E293B] flex items-center justify-center text-slate-300">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="max-w-sm">
                <h4 className="text-sm font-bold text-white">
                  Sin partidos {formatFilter} en los últimos {windowKey}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  {playerName} no disputó encuentros {formatFilter} en esta ventana. En Mixto se muestran los {formatCounts.mixto} partidos reales.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeFormat('MIXTO')}
                  className="h-8 px-3.5 rounded-lg bg-[#0EA5E9] text-xs font-bold text-white hover:opacity-95 cursor-pointer"
                >
                  Ver Mixto ({formatCounts.mixto})
                </button>
                {otherWindowMatchCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeWindow(otherWindowKey)}
                    className="h-8 px-3.5 rounded-lg bg-[#111B2E] border border-[#1E293B] text-xs font-bold text-slate-200 hover:border-[#0EA5E9] cursor-pointer"
                  >
                    Ir a {otherWindowKey} ({otherWindowMatchCount})
                  </button>
                )}
              </div>
            </div>
          ) : activeTab === 'curve' ? (
            /* Tab 1: High-Impact 4-Band Wave Chart */
            <div className="flex-1 min-h-0 flex flex-col">
              <DailyLoadWaveCard
                embedded
                windowDays={windowDays}
                windowMatches={data.windowMatches}
                formatFilter={formatFilter}
                selectedMatchId={selectedMatchId}
                ledgerFilter={ledgerFilter}
                onSelectMatch={(id) => setSelectedMatchId(id)}
              />
            </div>
          ) : (
            /* Tab 2: Registro Cronológico (tight internal scroll) */
            <div
              data-testid="dashboard-card-ledger"
              className="flex-1 min-h-[300px] max-h-[364px] flex flex-col gap-2 overflow-hidden"
            >
              <div
                role="group"
                aria-label="Filtrar registro cronológico"
                className="flex items-center gap-1.5 shrink-0"
              >
                {ledgerChips.map((chip) => {
                  const isActive = ledgerFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={isActive}
                      data-testid={`ledger-filter-${chip.id}`}
                      onClick={() => setLedgerFilter(chip.id)}
                      className={`h-7 px-3 rounded-md border text-[11.5px] font-bold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                          : 'bg-[#111B2E] border-[#1E293B] text-slate-200 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {chip.label} ({chip.count})
                    </button>
                  );
                })}
                {selectedMatchId && (
                  <button
                    type="button"
                    onClick={() => setSelectedMatchId(null)}
                    className="ml-auto h-7 px-2.5 rounded-md border border-[#1E293B] bg-[#111B2E] text-[11.5px] font-bold text-slate-200 hover:text-white cursor-pointer"
                  >
                    Limpiar selección
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-[#1E293B] bg-[#060B14]/70">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#111B2E] border-b border-[#1E293B] text-[10.5px] uppercase tracking-wider text-slate-300">
                    <tr>
                      <th className="py-2 px-3 font-bold whitespace-nowrap">Día</th>
                      <th className="py-2 px-2 font-bold whitespace-nowrap">Rival</th>
                      <th className="py-2 px-2 font-bold whitespace-nowrap">Torneo / Sup.</th>
                      <th className="py-2 px-2 font-bold whitespace-nowrap">Score</th>
                      <th className="py-2 px-2 font-bold text-center whitespace-nowrap">G / TB</th>
                      <th className="py-2 px-2 font-bold text-right whitespace-nowrap">Dur.</th>
                      <th className="py-2 px-2 font-bold text-right whitespace-nowrap">Peso Eq.</th>
                      <th className="py-2 px-2 font-bold text-center whitespace-nowrap">Zona</th>
                      <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Desc.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70 tabular-nums">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-300 text-xs">
                          Ningún partido coincide con el filtro seleccionado.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((m) => {
                        const dayNum = dayByMatchId[m.matchId];
                        const isSelected = selectedMatchId === m.matchId;
                        const eqHours = m.equivalentHours ?? m.durationMinutes / 60;
                        const zone = getMatchWeightZone(eqHours, m.bestOf === 5);
                        const zoneStyle = WEIGHT_ZONE_STYLE[zone];
                        const restLow = m.restHoursBefore !== null && m.restHoursBefore < 36;
                        return (
                          <tr
                            key={m.matchId}
                            ref={(el) => {
                              rowRefs.current[m.matchId] = el;
                            }}
                            onClick={() =>
                              setSelectedMatchId((prev) =>
                                prev === m.matchId ? null : m.matchId
                              )
                            }
                            className={`transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0EA5E9]/20 ring-1 ring-inset ring-[#0EA5E9]/65'
                                : 'hover:bg-[#111B2E]/75'
                            }`}
                          >
                            <td className="py-2 px-3 whitespace-nowrap">
                              <div className="font-extrabold text-white leading-tight">
                                D{dayNum ?? '—'}
                              </div>
                              <div className="text-[10px] text-slate-400 leading-tight">
                                {m.date}
                              </div>
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span className="font-bold text-white">
                                {getCompactPlayerName(m.opponentName)}
                              </span>
                              <span
                                className={`ml-1.5 text-[10.5px] font-extrabold ${
                                  m.won ? 'text-[#34D399]' : 'text-[#FB923C]'
                                }`}
                              >
                                {m.won ? 'G' : 'P'}
                              </span>
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <div className="text-slate-100 max-w-[138px] truncate leading-tight">
                                {m.tournamentName}
                              </div>
                              <div className="text-[10px] text-slate-400 leading-tight">
                                {m.surface} · {m.bestOf === 5 ? 'BO5' : 'BO3'}
                              </div>
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px] font-semibold text-slate-100 whitespace-nowrap">
                              {m.score}
                            </td>
                            <td className="py-2 px-2 text-center whitespace-nowrap">
                              <span className="text-white font-bold">{m.gamesPlayed}g</span>
                              {m.tiebreaksPlayed > 0 && (
                                <span className="ml-1 text-[10.5px] font-extrabold text-[#FB923C]">
                                  · {m.tiebreaksPlayed}TB
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-200 font-semibold whitespace-nowrap">
                              {(m.durationMinutes / 60).toFixed(1)}h
                            </td>
                            <td className="py-2 px-2 text-right whitespace-nowrap">
                              <span
                                className="font-extrabold text-[#38BDF8]"
                                title={`Superficie ${formatSurfaceLabel(m.surface)} · vigencia ${Math.round((m.decayWeight ?? 1) * 100)}%`}
                              >
                                {eqHours.toFixed(2)}h
                              </span>
                            </td>
                            <td className="py-2 px-2 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-bold leading-none ${zoneStyle.badge}`}
                              >
                                {zone}
                              </span>
                            </td>
                            <td
                              className={`py-2 px-3 text-right font-bold whitespace-nowrap ${
                                m.restHoursBefore === null
                                  ? 'text-slate-400'
                                  : restLow
                                  ? 'text-[#FB923C]'
                                  : 'text-[#34D399]'
                              }`}
                            >
                              {m.restHoursBefore !== null ? `${m.restHoursBefore}h` : 'Inicio'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Compact Bottom Quick-Jump Strip */}
          <div className="h-8 shrink-0 rounded-md bg-[#0E1729]/90 border border-[#1E293B] px-3 flex items-center justify-between gap-3 text-[11.5px] overflow-hidden">
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              <span className="text-slate-400 font-semibold shrink-0 whitespace-nowrap">
                Últimos:
              </span>
              {recentPreviewMatches.length === 0 ? (
                <span className="text-slate-500 whitespace-nowrap">Sin partidos en esta ventana</span>
              ) : (
                <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                  {recentPreviewMatches.map((m, idx) => {
                    const dayNum = dayByMatchId[m.matchId];
                    const last = getLastName(m.opponentName);
                    const hrs = (m.durationMinutes / 60).toFixed(1);
                    const eqHours = m.equivalentHours ?? m.durationMinutes / 60;
                    const zone = getMatchWeightZone(eqHours, m.bestOf === 5);
                    const zoneStyle = WEIGHT_ZONE_STYLE[zone];
                    const isSelected = selectedMatchId === m.matchId;
                    return (
                      <React.Fragment key={`prev-${m.matchId}`}>
                        {idx > 0 && (
                          <span className="text-slate-600 shrink-0" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleJumpToMatch(m.matchId)}
                          className={`inline-flex items-center gap-1 tabular-nums whitespace-nowrap truncate transition-colors cursor-pointer ${
                            isSelected
                              ? 'text-[#38BDF8] font-bold'
                              : 'text-slate-200 hover:text-[#38BDF8]'
                          }`}
                        >
                          <span className={`font-extrabold ${zoneStyle.text}`}>
                            D{dayNum ?? '—'}
                          </span>
                          <span>
                            {last} {hrs}h
                            {m.restHoursBefore !== null ? ` (${m.restHoursBefore}h)` : ''}
                            {m.tiebreaksPlayed > 0 ? (
                              <span className="text-[#FB923C] font-bold">
                                {' '}· {m.tiebreaksPlayed} TB
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'curve' ? 'ledger' : 'curve')}
              className="text-[#38BDF8] hover:text-sky-200 font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeTab === 'curve' ? 'Ver tabla →' : 'Ver curva →'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
