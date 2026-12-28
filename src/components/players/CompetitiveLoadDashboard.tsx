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
  DECAY_TAU_DAYS,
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
    glow: string;
    ambient: string;
    textClass: string;
    badgeBg: string;
    badgeBorder: string;
  }
> = {
  BAJA: {
    color: '#10B981',
    glow: 'drop-shadow(0 0 16px rgba(16,185,129,0.58))',
    ambient: 'radial-gradient(circle at 50% 30%, rgba(16,185,129,0.18), transparent 64%)',
    textClass: 'text-[#34D399]',
    badgeBg: 'bg-[#10B981]/18',
    badgeBorder: 'border-[#10B981]/55',
  },
  MEDIA: {
    color: '#0EA5E9',
    glow: 'drop-shadow(0 0 16px rgba(14,165,233,0.58))',
    ambient: 'radial-gradient(circle at 50% 30%, rgba(14,165,233,0.18), transparent 64%)',
    textClass: 'text-[#38BDF8]',
    badgeBg: 'bg-[#0EA5E9]/18',
    badgeBorder: 'border-[#0EA5E9]/55',
  },
  ALTA: {
    color: '#F97316',
    glow: 'drop-shadow(0 0 16px rgba(249,115,22,0.62))',
    ambient: 'radial-gradient(circle at 50% 30%, rgba(249,115,22,0.20), transparent 64%)',
    textClass: 'text-[#FB923C]',
    badgeBg: 'bg-[#F97316]/18',
    badgeBorder: 'border-[#F97316]/55',
  },
  'CRÍTICA': {
    color: '#EF4444',
    glow: 'drop-shadow(0 0 18px rgba(239,68,68,0.72))',
    ambient: 'radial-gradient(circle at 50% 30%, rgba(239,68,68,0.24), transparent 64%)',
    textClass: 'text-[#F87171]',
    badgeBg: 'bg-[#EF4444]/22',
    badgeBorder: 'border-[#EF4444]/65',
  },
};

const WEIGHT_ZONE_STYLE: Record<
  MatchWeightZone,
  { dot: string; badge: string }
> = {
  Liviano: {
    dot: 'bg-[#10B981]',
    badge: 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]',
  },
  Medio: {
    dot: 'bg-[#0EA5E9]',
    badge: 'bg-[#0EA5E9]/15 border-[#0EA5E9]/40 text-[#7DD3FC]',
  },
  Alto: {
    dot: 'bg-[#F97316]',
    badge: 'bg-[#F97316]/16 border-[#F97316]/45 text-[#FDBA74]',
  },
  'Crítico': {
    dot: 'bg-[#EF4444]',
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

function getDiffPillClasses(tone: CompetitiveLoadData['diffTone']): string {
  if (tone === 'high') {
    return 'bg-[#F97316]/18 text-[#FED7AA] border-[#F97316]/50';
  }
  if (tone === 'low') {
    return 'bg-[#10B981]/18 text-[#A7F3D0] border-[#10B981]/50';
  }
  return 'bg-[#0EA5E9]/18 text-[#BAE6FD] border-[#0EA5E9]/50';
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

  const filteredRows = useMemo(() => {
    return data.windowMatches.filter((m) => matchPassesLedgerFilter(m, ledgerFilter));
  }, [data.windowMatches, ledgerFilter]);

  const recentPreviewMatches = useMemo(() => {
    return data.windowMatches.slice(0, 3);
  }, [data.windowMatches]);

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
  const tbEqHours = data.tiebreaksPlayed * 0.25;
  const hasBo5Matches =
    formatFilter === 'BO5'
      ? true
      : formatFilter === 'BO3'
      ? false
      : data.windowMatches.some((m) => m.bestOf === 5);

  // SVG Radial Ring geometry (~112px crisp broadcast gauge)
  const ringSize = 112;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference * (1 - Math.min(100, Math.max(0, data.icc)) / 100);
  const iccMarkerPct = Math.min(97, Math.max(3, data.icc));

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

  return (
    <div
      data-testid="competitive-load-dashboard"
      className="lg:col-span-12 h-[calc(100dvh-56px)] max-h-[780px] min-h-[640px] overflow-hidden bg-[#060B14] text-slate-100 p-3 flex flex-col gap-3 rounded-xl border border-[#1E293B]"
    >
      {/* A. Header Fino Unificado (h-12 shrink-0) */}
      <header className="h-12 shrink-0 rounded-xl bg-[#0B1220] border border-[#1E293B] px-4 flex items-center justify-between gap-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, ${theme.color} 0%, #0EA5E9 55%, #10B981 100%)`,
          }}
        />
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-lg bg-[#111B2E] border border-slate-700/80 text-xs font-bold text-slate-100 hover:border-[#0EA5E9] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <h3 className="text-[15px] font-extrabold tracking-tight text-white leading-none whitespace-nowrap">
              {playerName}
            </h3>
            <span
              data-testid="dashboard-stratum-pill"
              className="text-xs font-medium text-slate-300 tabular-nums whitespace-nowrap truncate"
            >
              #{data.playerRank} {data.tour}
              <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
              Estrato: <strong className="text-slate-100 font-semibold">{data.stratum}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Format Selector: Mixto (N) | BO3 (N) | BO5 (N) */}
          <div
            role="group"
            aria-label="Filtrar por formato de partido"
            className="inline-flex items-center gap-0.5 rounded-lg bg-[#060B14] border border-[#1E293B] p-[2px]"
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
                  className={`h-7 px-2.5 rounded-md text-xs font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0EA5E9] text-white shadow-[0_0_12px_rgba(14,165,233,0.4)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>

          <span aria-hidden="true" className="h-5 w-px bg-[#1E293B]" />

          {/* Window Selector: 14D | 30D */}
          <div
            role="group"
            aria-label="Ventana del Dashboard ICC"
            className="inline-flex items-center gap-0.5 rounded-lg bg-[#060B14] border border-[#1E293B] p-[2px]"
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
                  className={`h-7 px-3 rounded-md text-xs font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0EA5E9] text-white shadow-[0_0_12px_rgba(14,165,233,0.4)]'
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

      {/* B. Grilla Principal 2 Columnas (flex-1 min-h-0 grid grid-cols-12 gap-3) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* 1) Rail Izquierdo Fijo (col-span-4 / ~32%) */}
        <aside
          aria-label="Desglose ICC v2"
          className="lg:col-span-4 rounded-2xl bg-[#0B1220] border border-[#1E293B] p-4 flex flex-col justify-between min-h-0 relative overflow-visible"
        >
          {/* Ambient radial glow strictly clipped */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
            style={{ background: theme.ambient }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] rounded-t-2xl"
            style={{
              background: `linear-gradient(90deg, ${theme.color} 0%, rgba(14,165,233,0.45) 55%, transparent 100%)`,
            }}
          />

          {/* Título + Info button */}
          <div className="relative z-20 flex items-start justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h4 className="text-[12.5px] font-extrabold tracking-wide text-white uppercase leading-tight whitespace-nowrap truncate">
                01 · DESGLOSE ICC V2 ({data.matchesCount} PART.)
              </h4>
              <p className="text-[11.5px] font-medium text-slate-300 mt-0.5 leading-none truncate">
                Índice fisiológico acumulativo · {windowKey}
              </p>
            </div>

            <div ref={formulaInfoRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Explicación de la fórmula ICC v2"
                aria-expanded={isFormulaInfoOpen}
                onClick={() => setIsFormulaInfoOpen((prev) => !prev)}
                className={`w-7 h-7 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isFormulaInfoOpen
                    ? 'bg-[#0EA5E9]/25 border-[#0EA5E9] text-white'
                    : 'bg-[#111B2E] border-slate-600 text-slate-200 hover:border-[#0EA5E9] hover:text-white'
                }`}
              >
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {isFormulaInfoOpen && (
                <div
                  role="dialog"
                  aria-label="Fórmula ICC v2"
                  className="absolute right-0 top-full mt-2 w-[308px] rounded-xl bg-[#0B1220]/98 border border-slate-700 shadow-[0_20px_50px_rgba(2,6,23,0.92)] backdrop-blur-md p-3.5 text-left z-50"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold text-white">Motor ICC v2 · 4 Pesos</span>
                    <button
                      type="button"
                      aria-label="Cerrar fórmula"
                      onClick={() => setIsFormulaInfoOpen(false)}
                      className="w-5 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#111B2E] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="font-mono text-[10.5px] bg-[#060B14] border border-[#1E293B] rounded-lg px-2.5 py-2 text-[#38BDF8] mb-2 leading-relaxed tabular-nums">
                    <div>Pᵢ = (Hᵢ + 0.25·TB + 0.015·max(0,G−18)) × F_sup</div>
                    <div className="mt-1">ICC = min(100, round(C_acum × F_cong / 9.5 × 100))</div>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug mb-1.5">
                    <strong className="text-white">Superficie:</strong> Clay 1.12 · Hard 1.00 · Grass/Indoor 0.92.
                  </p>
                  <p className="text-[11px] text-slate-200 leading-snug mb-2">
                    <strong className="text-white">Decaimiento τ={DECAY_TAU_DAYS}d:</strong> vida media fisiológica ~4 días.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-semibold pt-2 border-t border-[#1E293B] text-slate-200">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#10B981]" />BAJA 0–44</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#0EA5E9]" />MEDIA 45–69</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#F97316]" />ALTA 70–84</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#EF4444]" />CRÍTICA 85–100</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Anillo Radial ICC v2 + Escala 4 Niveles */}
          <div className="relative z-10 flex flex-col items-center justify-center gap-2 shrink-0">
            <div className="relative w-[112px] h-[112px] flex items-center justify-center">
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="-rotate-90 overflow-visible"
                style={{ filter: theme.glow }}
                aria-hidden="true"
              >
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius + 7}
                  fill="none"
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth="1"
                  strokeDasharray="2 5"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke="#111B2E"
                  strokeWidth="9.5"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke={theme.color}
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  data-testid="icc-hero-score"
                  className={`text-[36px] font-black tracking-tight tabular-nums whitespace-nowrap ${theme.textClass}`}
                >
                  {data.icc}
                </span>
                <span className="text-[11px] font-bold text-slate-300 tabular-nums mt-0.5 whitespace-nowrap">
                  / 100
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase tracking-wider leading-none whitespace-nowrap ${theme.badgeBg} ${theme.badgeBorder} ${theme.textClass}`}
              >
                {data.iccLevel}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold tabular-nums whitespace-nowrap ${getDiffPillClasses(
                  data.diffTone
                )}`}
              >
                {data.diffLabel}
              </span>
            </div>

            {/* 4-tier visual threshold bar: BAJA · MEDIA · ALTA · CRÍTICA */}
            <div className="w-full max-w-[260px] pt-0.5">
              <div className="relative h-2 w-full rounded-full overflow-hidden flex gap-[2px]">
                <div className="h-full w-[45%] bg-[#10B981]/75" />
                <div className="h-full w-[25%] bg-[#0EA5E9]/80" />
                <div className="h-full w-[15%] bg-[#F97316]/85" />
                <div className="h-full w-[15%] bg-[#EF4444]/90" />
                <span
                  aria-hidden="true"
                  style={{ left: `${iccMarkerPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3.5px] h-3.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold mt-1 tabular-nums">
                <span className="text-[#34D399]">Baja</span>
                <span className="text-[#38BDF8]">Media</span>
                <span className="text-[#FB923C]">Alta</span>
                <span className="text-[#F87171]">Crítica</span>
              </div>
            </div>
          </div>

          {/* Chip de Fórmula en vivo */}
          <div className="relative z-10 rounded-lg bg-[#111B2E] border border-[#1E293B] px-2.5 py-1.5 text-[11.5px] font-mono font-semibold text-slate-200 text-center tabular-nums whitespace-nowrap overflow-hidden text-ellipsis shrink-0">
            C_acum {accumulatedLoad.toFixed(2)}h × F_cong {congestionFactor.toFixed(2)} / {ELITE_LOAD_CEILING} ={' '}
            <strong className={theme.textClass}>{data.icc}</strong>
          </div>

          {/* 4 Micro-KPIs en grilla grid-cols-2 gap-2 */}
          <div className="relative z-10 grid grid-cols-2 gap-2 shrink-0">
            <div className="rounded-lg bg-[#111B2E] border border-[#1E293B] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-slate-300 whitespace-nowrap">Partidos</span>
              <span className="text-[15px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {data.matchesCount}
              </span>
            </div>
            <div className="rounded-lg bg-[#111B2E] border border-[#1E293B] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-slate-300 whitespace-nowrap">En cancha</span>
              <span className="text-[15px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {data.courtHours.toFixed(1)}h
              </span>
            </div>
            <div className="rounded-lg bg-[#111B2E] border border-[#1E293B] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-slate-300 whitespace-nowrap">Tiebreaks</span>
              <span
                className={`text-[15px] font-extrabold tabular-nums whitespace-nowrap ${
                  data.tiebreaksPlayed > 0 ? 'text-[#FB923C]' : 'text-slate-100'
                }`}
              >
                {data.tiebreaksPlayed} TB
              </span>
            </div>
            <div className="rounded-lg bg-[#111B2E] border border-[#1E293B] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-slate-300 whitespace-nowrap">Desc. prom.</span>
              <span
                className={`text-[15px] font-extrabold tabular-nums whitespace-nowrap ${
                  !data.hasRestSample
                    ? 'text-slate-200'
                    : restIsLow
                    ? 'text-[#FB923C]'
                    : 'text-[#34D399]'
                }`}
              >
                {restDisplay}
              </span>
            </div>
          </div>

          {/* 3 Barras de Progreso Fisiológicas (space-y-2) */}
          <div className="relative z-10 space-y-2 shrink-0">
            <div>
              <div className="flex items-center justify-between gap-2 text-[11.5px] mb-1 tabular-nums">
                <span className="text-slate-200 font-semibold whitespace-nowrap">Carga eq. acum.</span>
                <span className="text-[#38BDF8] font-extrabold whitespace-nowrap">
                  {accumulatedLoad.toFixed(2)}h / {ELITE_LOAD_CEILING}h
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] border border-[#1E293B]/80 overflow-hidden">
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
                  className={`font-extrabold whitespace-nowrap ${
                    congIsHigh ? 'text-[#FB923C]' : 'text-[#34D399]'
                  }`}
                >
                  {congestionFactor.toFixed(2)}x
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] border border-[#1E293B]/80 overflow-hidden">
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
                <span className="text-slate-200 font-semibold whitespace-nowrap">Fricción TB</span>
                <span className="text-[#FB923C] font-extrabold whitespace-nowrap">
                  {data.tiebreaksPlayed} TB (+{tbEqHours.toFixed(2)}h)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#111B2E] border border-[#1E293B]/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#FB923C] transition-all duration-300"
                  style={{ width: `${tbBarPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Pie de formato: barra dividida h-1.5 */}
          <div className="relative z-10 pt-2 border-t border-[#1E293B] space-y-1.5 shrink-0">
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
            <div className="flex items-center justify-between text-[11.5px] font-bold tabular-nums">
              <span className="text-[#38BDF8] whitespace-nowrap">
                BO3: {breakdown.bo3Pct}%
              </span>
              <span className="text-[#FB923C] whitespace-nowrap">
                BO5: {breakdown.bo5Pct}%
              </span>
            </div>
          </div>
        </aside>

        {/* 2) Escenario Principal Derecho (col-span-8 / ~68%) */}
        <section
          aria-label="Escenario principal de carga competitiva"
          className="lg:col-span-8 rounded-2xl bg-[#0B1220] border border-[#1E293B] p-4 flex flex-col min-h-0"
        >
          {/* Barra de Tabs Inteligentes (shrink-0) */}
          <div className="flex items-center justify-between mb-3 shrink-0 gap-2">
            <div
              role="tablist"
              aria-label="Vistas de carga competitiva"
              className="inline-flex items-center gap-1 rounded-lg bg-[#060B14] border border-[#1E293B] p-[2px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'curve'}
                data-testid="l4-tab-curve"
                onClick={() => setActiveTab('curve')}
                className={`h-8 px-3.5 rounded-md text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'curve'
                    ? 'bg-[#0EA5E9] text-white shadow-[0_0_12px_rgba(14,165,233,0.4)]'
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
                className={`h-8 px-3.5 rounded-md text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'ledger'
                    ? 'bg-[#0EA5E9] text-white shadow-[0_0_12px_rgba(14,165,233,0.4)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Registro Cronológico ({data.matchesCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Compact 4-Weight Legend */}
              <div className="hidden xl:flex items-center gap-2.5 text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                  Liviano
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" aria-hidden="true" />
                  Medio
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#F97316]" aria-hidden="true" />
                  Alto
                </span>
                <span className="inline-flex items-center gap-1 text-[#FCA5A5]">
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] shadow-[0_0_6px_rgba(239,68,68,0.85)]" aria-hidden="true" />
                  Crítico
                </span>
              </div>

              <span
                data-testid="wave-format-pill"
                className={`px-2.5 py-1 rounded-md border text-[11.5px] font-bold tabular-nums whitespace-nowrap ${
                  hasBo5Matches
                    ? 'bg-[#F97316]/15 border-[#F97316]/45 text-[#FED7AA]'
                    : 'bg-[#0EA5E9]/15 border-[#0EA5E9]/45 text-[#BAE6FD]'
                }`}
              >
                {hasBo5Matches ? 'Bo5 · Grand Slam' : 'Bo3 · Circuito'}
              </span>
            </div>
          </div>

          {/* Empty state when BO3/BO5 slice has 0 matches */}
          {hasEmptyFormatSlice ? (
            <div
              data-testid="icc-empty-format-state"
              className="flex-1 min-h-0 rounded-xl bg-[#060B14]/70 border border-[#1E293B] flex flex-col items-center justify-center text-center px-6 gap-3"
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
            /* Tab 1: Curva Z4A-2D en Modo Oscuro con las 4 bandas ICC v2 */
            <div className="flex-1 min-h-0 flex flex-col">
              <DailyLoadWaveCard
                embedded
                windowDays={windowDays}
                windowMatches={data.windowMatches}
                formatFilter={formatFilter}
                selectedMatchId={selectedMatchId}
                ledgerFilter={ledgerFilter}
                onSelectMatch={(id) => {
                  setSelectedMatchId(id);
                }}
              />
            </div>
          ) : (
            /* Tab 2: Registro Cronológico (overflow-y-auto interno solo en este tab) */
            <div
              data-testid="dashboard-card-ledger"
              className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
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

              <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-[#1E293B] bg-[#060B14]/60">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#111B2E] border-b border-[#1E293B] text-[10.5px] uppercase tracking-wider text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">Día</th>
                      <th className="py-2.5 px-2 font-bold whitespace-nowrap">Rival</th>
                      <th className="py-2.5 px-2 font-bold whitespace-nowrap">Torneo / Sup.</th>
                      <th className="py-2.5 px-2 font-bold whitespace-nowrap">Score</th>
                      <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">G / TB</th>
                      <th className="py-2.5 px-2 font-bold text-right whitespace-nowrap">Dur.</th>
                      <th className="py-2.5 px-2 font-bold text-right whitespace-nowrap">Peso Eq.</th>
                      <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">Zona</th>
                      <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">Desc.</th>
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
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-extrabold text-white leading-tight">
                                D{dayNum ?? '—'}
                              </div>
                              <div className="text-[10.5px] text-slate-400 leading-tight">
                                {m.date}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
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
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              <div className="text-slate-100 max-w-[138px] truncate leading-tight">
                                {m.tournamentName}
                              </div>
                              <div className="text-[10.5px] text-slate-400 leading-tight">
                                {m.surface} · {m.bestOf === 5 ? 'BO5' : 'BO3'}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 font-mono text-[11px] font-semibold text-slate-100 whitespace-nowrap">
                              {m.score}
                            </td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              <span className="text-white font-bold">{m.gamesPlayed}g</span>
                              {m.tiebreaksPlayed > 0 && (
                                <span className="ml-1 text-[10.5px] font-extrabold text-[#FB923C]">
                                  · {m.tiebreaksPlayed}TB
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-200 font-semibold whitespace-nowrap">
                              {(m.durationMinutes / 60).toFixed(1)}h
                            </td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap">
                              <span
                                className="font-extrabold text-[#38BDF8]"
                                title={`F_sup ${m.surfaceFactor ?? 1}× · peso residual ${Math.round((m.decayWeight ?? 1) * 100)}%`}
                              >
                                {eqHours.toFixed(2)}h
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-bold leading-none ${zoneStyle.badge}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${zoneStyle.dot}`} aria-hidden="true" />
                                {zone}
                              </span>
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${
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

          {/* Tira Inferior de Vista Previa (h-9 shrink-0 mt-2) */}
          <div className="h-9 shrink-0 mt-2 rounded-lg bg-[#111B2E] border border-[#1E293B] px-3 flex items-center justify-between gap-3 text-[11.5px] overflow-hidden">
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              <span className="text-slate-300 font-bold shrink-0 whitespace-nowrap">
                Últimos:
              </span>
              {recentPreviewMatches.length === 0 ? (
                <span className="text-slate-400 whitespace-nowrap">Sin partidos en esta ventana</span>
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
                          className={`inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap truncate transition-colors cursor-pointer ${
                            isSelected
                              ? 'text-[#38BDF8] font-bold'
                              : 'text-slate-100 hover:text-[#38BDF8]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${zoneStyle.dot}`}
                            title={zone}
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="text-white">D{dayNum ?? '—'}</strong> {last} {hrs}h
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
