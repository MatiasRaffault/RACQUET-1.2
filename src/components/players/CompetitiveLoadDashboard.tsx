import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Layers, Star } from 'lucide-react';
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
import { NeonTickRing } from './NeonTickRing';

export interface CompetitiveLoadDashboardProps {
  playerName: string;
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  formatFilter: LoadFormatFilter;
  onChangeWindow: (next: LoadWindowKey) => void;
  onChangeFormat: (next: LoadFormatFilter) => void;
  otherWindowMatchCount?: number;
  onClose: () => void;
  /** Compact embedded mode when reused inside Top Index table accordion. */
  embedded?: boolean;
  /** Optional action to open the player directly inside Players view when embedded. */
  onOpenInPlayers?: () => void;
}

type StageTab = 'curve' | 'ledger';
type MatchWeightZone = 'Liviano' | 'Medio' | 'Alto' | 'Crítico';

interface DashboardTierPalette {
  color: string;
  glow: string;
  specular: string;
  pillBg: string;
  pillBorder: string;
}

const ICC_THEME: Record<IccLevel, DashboardTierPalette> = {
  BAJA: {
    color: '#10B981',
    glow: 'rgba(16,185,129,0.85)',
    specular: 'rgba(16,185,129,0.45)',
    pillBg: 'rgba(16,185,129,0.12)',
    pillBorder: 'rgba(16,185,129,0.55)',
  },
  MEDIA: {
    color: '#0EA5E9',
    glow: 'rgba(14,165,233,0.55)',
    specular: 'rgba(14,165,233,0.45)',
    pillBg: 'rgba(14,165,233,0.12)',
    pillBorder: 'rgba(14,165,233,0.55)',
  },
  ALTA: {
    color: '#F97316',
    glow: 'rgba(249,115,22,0.55)',
    specular: 'rgba(249,115,22,0.45)',
    pillBg: 'rgba(249,115,22,0.12)',
    pillBorder: 'rgba(249,115,22,0.55)',
  },
  'CRÍTICA': {
    color: '#F97316',
    glow: 'rgba(249,115,22,0.55)',
    specular: 'rgba(249,115,22,0.45)',
    pillBg: 'rgba(249,115,22,0.14)',
    pillBorder: 'rgba(249,115,22,0.6)',
  },
};

const WEIGHT_ZONE_STYLE: Record<MatchWeightZone, { text: string; badge: string }> = {
  Liviano: {
    text: 'text-[#10B981]',
    badge: 'bg-[#10B981]/15 border-[#10B981]/45 text-[#34D399]',
  },
  Medio: {
    text: 'text-[#0EA5E9]',
    badge: 'bg-[#0EA5E9]/15 border-[#0EA5E9]/45 text-[#38BDF8]',
  },
  Alto: {
    text: 'text-[#F97316]',
    badge: 'bg-[#F97316]/15 border-[#F97316]/50 text-[#FB923C]',
  },
  'Crítico': {
    text: 'text-[#F97316]',
    badge: 'bg-[#F97316]/20 border-[#F97316]/65 text-[#F97316]',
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
  embedded = false,
  onOpenInPlayers,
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

  const stageStats = useMemo(() => {
    const matches = data.windowMatches;
    if (matches.length === 0) {
      return {
        maxPi: 0,
        peakSub: '',
        peakIsHigh: false,
        avgDuration: 0,
        residualToday: 0,
        minRest: null as number | null,
        dominantSurface: 'Hard',
        surfacePct: 0,
      };
    }

    let peakMatch = matches[0];
    let maxPi = peakMatch.equivalentHours ?? peakMatch.durationMinutes / 60;
    let sumDurationH = 0;
    let minRest: number | null = null;
    const surfaceCount = new Map<string, number>();

    for (const m of matches) {
      const pi = m.equivalentHours ?? m.durationMinutes / 60;
      sumDurationH += m.durationMinutes / 60;
      if (pi > maxPi) {
        maxPi = pi;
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
    const latestPi = latest.equivalentHours ?? latest.durationMinutes / 60;
    const residualToday = latestPi * (latest.decayWeight ?? 1);
    const peakZone = getMatchWeightZone(maxPi, peakMatch.bestOf === 5);

    const topSurface = Array.from(surfaceCount.entries()).sort((a, b) => b[1] - a[1])[0];

    return {
      maxPi,
      peakSub: `D${dayByMatchId[peakMatch.matchId] ?? '—'} ${getLastName(peakMatch.opponentName)}`,
      peakIsHigh: peakZone === 'Alto' || peakZone === 'Crítico',
      avgDuration: sumDurationH / matches.length,
      residualToday,
      minRest,
      dominantSurface: topSurface ? topSurface[0] : 'Hard',
      surfacePct: topSurface ? Math.round((topSurface[1] / matches.length) * 100) : 0,
    };
  }, [data.windowMatches, dayByMatchId]);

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
  const cAcum = data.accumulatedLoad ?? 0;
  const fCong = data.congestionFactor ?? 1.0;

  const hasBo5Matches =
    formatFilter === 'BO5'
      ? true
      : formatFilter === 'BO3'
      ? false
      : data.windowMatches.some((m) => m.bestOf === 5);

  const restDisplay = data.hasRestSample ? `${data.avgRestHours}h` : '—';
  const restIsLow = data.hasRestSample && data.avgRestHours < 36;
  const isHighOverload = data.diffPct >= 20;

  // 3 Physiological progress bars
  const cAcumPct = Math.min(100, Math.max(0, Math.round((cAcum / ELITE_LOAD_CEILING) * 100)));
  const cAcumHigh = cAcumPct >= 75;

  const congLabel = fCong >= 1.12 ? 'Alta' : fCong >= 1.05 ? 'Media' : 'Baja';
  const congPct = Math.min(100, Math.max(fCong > 1 ? 8 : 4, Math.round(((fCong - 1) / 0.35) * 100)));
  const congIsHigh = fCong >= 1.12;
  const congIsMid = fCong >= 1.05 && fCong < 1.12;

  const tbPct =
    data.setsPlayed > 0
      ? Math.min(100, Math.round((data.tiebreaksPlayed / data.setsPlayed) * 100))
      : 0;
  const tbIsHigh = tbPct >= 30;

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
      className={`lg:col-span-12 w-full overflow-x-hidden bg-[#040810] p-2 flex flex-col gap-2 text-[#F8FAFC] font-['Inter',system-ui,sans-serif] rounded-[16px] ${
        embedded
          ? 'h-auto min-h-[456px] border border-[#1E293B]'
          : 'h-auto min-[1360px]:h-[calc(100dvh-402px)] min-[1360px]:min-h-[494px] min-[1360px]:max-h-[536px]'
      }`}
    >
      {/* 2. Barra Superior de Comando (h: 44px, shrink-0) */}
      <header className="h-[44px] shrink-0 rounded-[12px] bg-[#0B1220] border border-[#1E293B] px-3.5 flex items-center justify-between gap-3">
        {/* Izquierda */}
        <div className="flex items-center gap-3 min-w-0">
          {embedded ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/45 bg-[#10B981]/12 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#34D399] whitespace-nowrap shrink-0">
              ICC v2
            </span>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="text-[12.5px] font-bold text-[#CBD5E1] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver</span>
            </button>
          )}

          <span aria-hidden="true" className="h-4 w-px bg-[#1E293B] shrink-0" />

          <h3 className="text-[15px] font-extrabold text-white leading-none whitespace-nowrap truncate">
            {embedded ? `Carga Física · ${playerName}` : playerName}
          </h3>

          {embedded && onOpenInPlayers && (
            <button
              type="button"
              onClick={onOpenInPlayers}
              className="hidden md:inline-flex items-center gap-1 rounded-md border border-[#0EA5E9]/45 bg-[#0EA5E9]/12 px-2 py-0.5 text-[11px] font-bold text-[#38BDF8] hover:bg-[#0EA5E9]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir en Players →
            </button>
          )}

          <span
            data-testid="dashboard-stratum-pill"
            className="hidden sm:inline text-[12.5px] font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap truncate"
          >
            #{data.playerRank} {data.tour} · Estrato: {data.stratum}
          </span>
        </div>

        {/* Derecha */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Toggle formato [Mixto (N) | BO3 (N) | BO5 (N)] */}
          <div
            role="group"
            aria-label="Filtrar por formato de partido"
            className="h-[30px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] p-[2px] flex items-center"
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
                  className={`h-full px-2.5 rounded-[6px] text-[12px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-[0_0_10px_rgba(14,165,233,0.3)]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>

          {/* Toggle ventana [14D | 30D] */}
          <div
            role="group"
            aria-label="Ventana del Dashboard ICC"
            className="h-[30px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] p-[2px] flex items-center"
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
                  className={`h-full px-2.5 rounded-[6px] text-[12px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-[0_0_10px_rgba(14,165,233,0.3)]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 3. Grilla Principal (38% en ≥1360px, 41% debajo para 144px ring + 2x2 legibles) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[41%_minmax(0,1fr)] min-[1360px]:grid-cols-[38%_minmax(0,1fr)] gap-2.5">
        {/* A. Columna Izquierda (34% — 01 · Desglose ICC v2) */}
        <aside
          aria-label="Desglose ICC"
          className="relative rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-2.5 flex flex-col gap-2.5 min-h-0 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          {/* Línea especular superior 1px */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[16px] overflow-hidden z-0"
          >
            <div
              className="absolute inset-x-8 top-0 h-px"
              style={{
                background: `linear-gradient(90deg, transparent, ${theme.specular}, transparent)`,
              }}
            />
          </div>

          {/* Header */}
          <div className="relative z-20 flex items-center justify-between gap-2 shrink-0">
            <h4 className="text-[13px] font-bold tracking-wide text-[#E2E8F0] uppercase whitespace-nowrap truncate">
              01 · DESGLOSE ICC V2 ({data.matchesCount} PART.)
            </h4>

            <div ref={formulaInfoRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Fórmula ICC v2"
                aria-expanded={isFormulaInfoOpen}
                onClick={() => setIsFormulaInfoOpen((prev) => !prev)}
                className={`w-[20px] h-[20px] rounded-full border text-[11px] font-bold inline-flex items-center justify-center transition-colors cursor-pointer leading-none ${
                  isFormulaInfoOpen
                    ? 'bg-[#0EA5E9]/20 border-[#0EA5E9] text-white'
                    : 'bg-[#111B2E] border-[#26354D] text-[#CBD5E1] hover:border-[#3B5275] hover:text-white'
                }`}
              >
                i
              </button>

              {isFormulaInfoOpen && (
                <div
                  role="dialog"
                  aria-label="Fórmula ICC v2"
                  className="absolute right-0 top-full mt-2 w-[310px] rounded-[12px] bg-[#0B1220]/98 border border-[#1E293B] shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-md p-3.5 text-left z-50"
                >
                  <div className="text-[12.5px] font-bold text-white mb-2">
                    Fórmula ICC v2
                  </div>
                  <div className="rounded-[8px] bg-[#111B2E] border border-[#1E293B] px-2.5 py-2 font-mono text-[11.5px] text-[#38BDF8] tabular-nums leading-snug mb-2">
                    ICC = min(100, round((C_acum * F_cong / 9.5) * 100))
                  </div>
                  <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                    C_acum = carga acumulada en horas eq. ({cAcum.toFixed(2)}h) · F_cong = factor de congestión ({fCong.toFixed(2)}×).
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bloque Central LADO A LADO: Anillo 144px (izq) | 2x2 micro-cards 76px (der) */}
          <div className="relative z-10 grid grid-cols-[144px_minmax(0,1fr)] gap-3 items-center shrink-0">
            {/* Izquierda: NeonTickRing 144px + pills en UNA sola fila */}
            <div className="flex flex-col items-center gap-2">
              <NeonTickRing value={data.icc} size={144} color={theme.color} glow={theme.glow}>
                <span
                  data-testid="icc-hero-score"
                  className="text-[44px] font-black leading-none text-white tabular-nums whitespace-nowrap"
                >
                  {data.icc}
                </span>
                <span className="text-[13px] font-semibold text-[#94A3B8] tabular-nums mt-1 leading-none">
                  / 100
                </span>
              </NeonTickRing>

              <div className="flex flex-nowrap items-center justify-center gap-1.5 whitespace-nowrap">
                <span
                  className="px-2.5 py-1 rounded-full border text-[11.5px] font-bold uppercase tracking-wide flex items-center whitespace-nowrap leading-none"
                  style={{
                    color: theme.color,
                    backgroundColor: theme.pillBg,
                    borderColor: theme.pillBorder,
                  }}
                >
                  {data.iccLevel}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full border text-[11.5px] font-bold tabular-nums flex items-center whitespace-nowrap leading-none ${
                    isHighOverload
                      ? 'border-[#F97316]/65 bg-[#F97316]/12 text-[#FB923C]'
                      : 'border-[#0EA5E9]/60 bg-[#0EA5E9]/10 text-[#38BDF8]'
                  }`}
                >
                  {data.diffLabel}
                </span>
              </div>
            </div>

            {/* Derecha: Grilla 2x2 micro-cards 3D Obsidian (min-h 76px) */}
            <div className="grid grid-cols-2 gap-2 min-w-0">
              {/* 1. Partidos */}
              <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] p-3 pb-[11px] flex flex-col justify-between gap-1 min-h-[76px]">
                <span className="text-[12px] font-semibold text-[#CBD5E1] leading-none whitespace-nowrap">
                  Partidos
                </span>
                <span className="text-[22px] font-black text-white leading-tight tabular-nums whitespace-nowrap">
                  {data.matchesCount}
                </span>
                <span className="text-[11.5px] font-medium text-[#94A3B8] leading-none tabular-nums whitespace-nowrap">
                  {breakdown.bo3Count} B3 · {breakdown.bo5Count} B5
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{
                    backgroundColor: '#10B981',
                    boxShadow: '0 -2px 12px #10B981, 0 0 10px #10B981',
                  }}
                />
              </div>

              {/* 2. En cancha */}
              <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] p-3 pb-[11px] flex flex-col justify-between gap-1 min-h-[76px]">
                <span className="text-[12px] font-semibold text-[#CBD5E1] leading-none whitespace-nowrap">
                  En cancha
                </span>
                <span className="text-[22px] font-black text-white leading-tight tabular-nums whitespace-nowrap">
                  {data.courtHours.toFixed(1)}h
                </span>
                <span className="text-[11.5px] font-medium text-[#94A3B8] leading-none tabular-nums whitespace-nowrap">
                  {data.matchesCount > 0 ? (data.courtHours / data.matchesCount).toFixed(1) : '0.0'}h/p
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{
                    backgroundColor: '#10B981',
                    boxShadow: '0 -2px 12px #10B981, 0 0 10px #10B981',
                  }}
                />
              </div>

              {/* 3. Tiebreaks */}
              <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] p-3 pb-[11px] flex flex-col justify-between gap-1 min-h-[76px]">
                <span className="text-[12px] font-semibold text-[#CBD5E1] leading-none whitespace-nowrap">
                  Tiebreaks
                </span>
                <span className="text-[22px] font-black text-white leading-tight tabular-nums whitespace-nowrap">
                  {data.tiebreaksPlayed} TB
                </span>
                <span className="text-[11.5px] font-medium text-[#94A3B8] leading-none whitespace-nowrap">
                  alta tensión
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{
                    backgroundColor: '#10B981',
                    boxShadow: '0 -2px 12px #10B981, 0 0 10px #10B981',
                  }}
                />
              </div>

              {/* 4. Desc. prom. */}
              <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] p-3 pb-[11px] flex flex-col justify-between gap-1 min-h-[76px]">
                <span className="text-[12px] font-semibold text-[#CBD5E1] leading-none whitespace-nowrap">
                  Desc. prom.
                </span>
                <span
                  className={`text-[22px] font-black leading-tight tabular-nums whitespace-nowrap ${
                    restIsLow ? 'text-[#FB923C]' : 'text-white'
                  }`}
                >
                  {restDisplay}
                </span>
                <span
                  className={`text-[11.5px] font-semibold leading-none tabular-nums whitespace-nowrap ${
                    restIsLow ? 'text-[#FB923C]' : 'text-[#34D399]'
                  }`}
                >
                  {restIsLow ? '<36h' : 'óptimo'}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{
                    backgroundColor: restIsLow ? '#F97316' : '#10B981',
                    boxShadow: restIsLow
                      ? '0 -2px 12px #F97316, 0 0 10px #F97316'
                      : '0 -2px 12px #10B981, 0 0 10px #10B981',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bloque de 3 Barras Fisiológicas */}
          <div className="relative z-10 flex flex-col gap-2.5 shrink-0">
            {/* 1. Carga acumulada */}
            <div>
              <div className="flex items-center justify-between mb-1.5 leading-none">
                <span className="text-[13px] font-bold text-[#E2E8F0]">Carga acumulada</span>
                <span
                  className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${
                    cAcumHigh ? 'text-[#FB923C]' : 'text-[#38BDF8]'
                  }`}
                >
                  {cAcumPct}%
                </span>
              </div>
              <div className="h-[7px] w-full rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    cAcumHigh
                      ? 'bg-gradient-to-r from-[#F97316] to-[#FB923C]'
                      : 'bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8]'
                  }`}
                  style={{ width: `${cAcumPct}%` }}
                />
              </div>
            </div>

            {/* 2. Congestión 7D */}
            <div>
              <div className="flex items-center justify-between mb-1.5 leading-none">
                <span className="text-[13px] font-bold text-[#E2E8F0]">Congestión 7D</span>
                <span
                  className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${
                    congIsHigh
                      ? 'text-[#FB923C]'
                      : congIsMid
                      ? 'text-[#38BDF8]'
                      : 'text-[#34D399]'
                  }`}
                >
                  {congLabel}
                </span>
              </div>
              <div className="h-[7px] w-full rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    congIsHigh
                      ? 'bg-gradient-to-r from-[#F97316] to-[#FB923C]'
                      : congIsMid
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8]'
                      : 'bg-gradient-to-r from-[#10B981] to-[#34D399]'
                  }`}
                  style={{ width: `${congPct}%` }}
                />
              </div>
            </div>

            {/* 3. Tensión tiebreaks */}
            <div>
              <div className="flex items-center justify-between mb-1.5 leading-none">
                <span className="text-[13px] font-bold text-[#E2E8F0]">Tensión tiebreaks</span>
                <span
                  className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${
                    tbIsHigh ? 'text-[#FB923C]' : 'text-[#34D399]'
                  }`}
                >
                  {tbPct}%
                </span>
              </div>
              <div className="h-[7px] w-full rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    tbIsHigh
                      ? 'bg-gradient-to-r from-[#F97316] to-[#FB923C]'
                      : 'bg-gradient-to-r from-[#10B981] to-[#34D399]'
                  }`}
                  style={{ width: `${Math.max(tbPct, data.tiebreaksPlayed > 0 ? 6 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Chip de trazabilidad Fórmula ICC v2 + Pie compacto anclados abajo */}
          <div className="relative z-10 mt-auto shrink-0 flex flex-col gap-2">
            <div
              data-testid="icc-formula-chip"
              className="rounded-[10px] bg-[#111B2E]/90 border border-[#1E293B] px-3 py-2 flex items-center justify-between gap-2 text-[12px] min-w-0"
            >
              <span className="text-[#94A3B8] font-medium whitespace-nowrap shrink-0">
                Fórmula ICC v2
              </span>
              <span className="font-mono font-bold text-[#E2E8F0] tabular-nums whitespace-nowrap truncate">
                {cAcum.toFixed(2)}h × {fCong.toFixed(2)}x / 9.5 = {data.icc}
              </span>
            </div>

            <div className="h-[36px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] px-3 flex items-center justify-center text-[12.5px] font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap truncate">
              BO3 {breakdown.bo3Pct}%{breakdown.bo5Pct > 0 ? ` · BO5 ${breakdown.bo5Pct}%` : ''} ·{' '}
              {stageStats.dominantSurface} {stageStats.surfacePct}%
            </div>
          </div>
        </aside>

        {/* B. Columna Derecha (66% — Tabs + Curva de Carga 4 Bandas) */}
        <section
          aria-label="Escenario principal de carga competitiva"
          className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-3 flex flex-col gap-2 min-h-0 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          {/* Línea especular superior 1px */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px z-10"
            style={{
              background: `linear-gradient(90deg, transparent, ${theme.specular}, transparent)`,
            }}
          />

          {/* 1. Barra de Tabs (h: 36px) */}
          <div className="h-[36px] shrink-0 flex items-center justify-between gap-2 border-b border-[#1E293B]">
            <div
              role="tablist"
              aria-label="Vistas de carga competitiva"
              className="flex items-center gap-4 h-full"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'curve'}
                data-testid="l4-tab-curve"
                onClick={() => setActiveTab('curve')}
                className={`relative h-full inline-flex items-center gap-1.5 text-[13.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'curve'
                    ? 'font-bold text-white'
                    : 'font-bold text-[#94A3B8] hover:text-white'
                }`}
              >
                <Star className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                <span>Curva de Carga ({windowDays}D)</span>
                {activeTab === 'curve' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#0EA5E9] shadow-[0_0_8px_#0EA5E9]"
                  />
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ledger'}
                data-testid="l4-tab-ledger"
                onClick={() => setActiveTab('ledger')}
                className={`relative h-full inline-flex items-center text-[13.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'ledger'
                    ? 'font-bold text-white'
                    : 'font-bold text-[#94A3B8] hover:text-white'
                }`}
              >
                <span>Registro Cronológico ({data.matchesCount})</span>
                {activeTab === 'ledger' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#0EA5E9] shadow-[0_0_8px_#0EA5E9]"
                  />
                )}
              </button>
            </div>

            <span
              data-testid="wave-format-pill"
              className="h-[24px] px-3 rounded-full bg-[#111B2E] border border-[#26354D] text-[11.5px] font-semibold text-[#CBD5E1] flex items-center whitespace-nowrap shrink-0"
            >
              {hasBo5Matches ? 'Bo5 · Grand Slam' : 'Bo3 · Circuito'}
            </span>
          </div>

          {/* 2. Fila de 4 Mini-KPI Tiles Obsidian 3D con subtítulo consistente */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 tabular-nums">
            <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] px-3.5 py-2.5 flex flex-col justify-between gap-0.5">
              <div className="text-[12px] font-semibold text-[#CBD5E1] leading-none">
                Pico máx.
              </div>
              <div className="mt-1 leading-tight">
                <span className="text-[21px] font-black text-white whitespace-nowrap">
                  {stageStats.maxPi.toFixed(2)}h
                </span>
              </div>
              <div className="text-[11.5px] font-medium text-[#94A3B8] leading-none whitespace-nowrap">
                {stageStats.peakSub || 'sin partidos'}
              </div>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{
                  backgroundColor: stageStats.peakIsHigh ? '#F97316' : '#10B981',
                  boxShadow: stageStats.peakIsHigh
                    ? '0 -2px 12px #F97316, 0 0 10px #F97316'
                    : '0 -2px 12px #10B981, 0 0 10px #10B981',
                }}
              />
            </div>

            <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] px-3.5 py-2.5 flex flex-col justify-between gap-0.5">
              <div className="text-[12px] font-semibold text-[#CBD5E1] leading-none">
                Media/Part.
              </div>
              <div className="mt-1 leading-tight">
                <span className="text-[21px] font-black text-white whitespace-nowrap">
                  {stageStats.avgDuration.toFixed(2)}h
                </span>
              </div>
              <div className="text-[11.5px] font-medium text-[#94A3B8] leading-none whitespace-nowrap">
                eq. por cruce
              </div>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{
                  backgroundColor: '#0EA5E9',
                  boxShadow: '0 -2px 12px #0EA5E9, 0 0 10px #0EA5E9',
                }}
              />
            </div>

            <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] px-3.5 py-2.5 flex flex-col justify-between gap-0.5">
              <div className="text-[12px] font-semibold text-[#CBD5E1] leading-none">
                Residual hoy
              </div>
              <div className="mt-1 leading-tight">
                <span className="text-[21px] font-black text-white whitespace-nowrap">
                  {stageStats.residualToday.toFixed(2)}h
                </span>
              </div>
              <div className="text-[11.5px] font-medium text-[#94A3B8] leading-none whitespace-nowrap">
                {data.windowMatches.length > 0
                  ? `D${dayByMatchId[data.windowMatches[0].matchId] ?? '—'} · ${Math.round((data.windowMatches[0].decayWeight ?? 1) * 100)}% act.`
                  : 'sin carga'}
              </div>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{
                  backgroundColor: '#0EA5E9',
                  boxShadow: '0 -2px 12px #0EA5E9, 0 0 10px #0EA5E9',
                }}
              />
            </div>

            <div className="relative overflow-hidden rounded-[10px] border border-[#26354D] bg-gradient-to-b from-[#172540] via-[#101B30] to-[#0B1322] px-3.5 py-2.5 flex flex-col justify-between gap-0.5">
              <div className="text-[12px] font-semibold text-[#CBD5E1] leading-none">
                Desc. mín.
              </div>
              <div className="mt-1 leading-tight">
                <span
                  className={`text-[21px] font-black whitespace-nowrap ${
                    stageStats.minRest !== null && stageStats.minRest < 36
                      ? 'text-[#FB923C]'
                      : 'text-white'
                  }`}
                >
                  {stageStats.minRest !== null ? `${stageStats.minRest}h` : '—'}
                </span>
              </div>
              <div
                className={`text-[11.5px] font-medium leading-none whitespace-nowrap ${
                  stageStats.minRest !== null && stageStats.minRest < 36
                    ? 'text-[#FB923C]'
                    : 'text-[#94A3B8]'
                }`}
              >
                {stageStats.minRest === null
                  ? 'muestra baja'
                  : stageStats.minRest < 36
                  ? 'congestión'
                  : 'óptimo'}
              </div>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{
                  backgroundColor:
                    stageStats.minRest !== null && stageStats.minRest < 36
                      ? '#F97316'
                      : '#10B981',
                  boxShadow:
                    stageStats.minRest !== null && stageStats.minRest < 36
                      ? '0 -2px 12px #F97316, 0 0 10px #F97316'
                      : '0 -2px 12px #10B981, 0 0 10px #10B981',
                }}
              />
            </div>
          </div>

          {/* 3. Escenario Principal: Empty / Curva / Registro */}
          {hasEmptyFormatSlice ? (
            <div
              data-testid="icc-empty-format-state"
              className="flex-1 min-h-0 rounded-[12px] bg-[#040810]/70 border border-[#1E293B] flex flex-col items-center justify-center text-center px-6 gap-3"
            >
              <div className="w-10 h-10 rounded-[10px] bg-[#111B2E] border border-[#1E293B] flex items-center justify-center text-[#94A3B8]">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="max-w-sm">
                <h4 className="text-sm font-bold text-[#F8FAFC]">
                  Sin partidos {formatFilter} en los últimos {windowKey}
                </h4>
                <p className="text-xs text-[#94A3B8] mt-1">
                  {playerName} no disputó encuentros {formatFilter} en esta ventana. En Mixto se muestran los {formatCounts.mixto} partidos reales.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeFormat('MIXTO')}
                  className="h-8 px-3.5 rounded-[8px] bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-xs font-bold text-[#F8FAFC] cursor-pointer"
                >
                  Ver Mixto ({formatCounts.mixto})
                </button>
                {otherWindowMatchCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeWindow(otherWindowKey)}
                    className="h-8 px-3.5 rounded-[8px] bg-[#111B2E] border border-[#1E293B] text-xs font-bold text-[#F8FAFC] hover:border-[#0EA5E9] cursor-pointer"
                  >
                    Ir a {otherWindowKey} ({otherWindowMatchCount})
                  </button>
                )}
              </div>
            </div>
          ) : activeTab === 'curve' ? (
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
            <div
              data-testid="dashboard-card-ledger"
              className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden"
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
                      className={`h-7 px-3 rounded-[6px] border text-[11px] font-bold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0EA5E9] border-[#0EA5E9] text-[#F8FAFC]'
                          : 'bg-[#111B2E] border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC]'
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
                    className="ml-auto h-7 px-2.5 rounded-[6px] border border-[#1E293B] bg-[#111B2E] text-[11px] font-bold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    Limpiar selección
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-auto rounded-[10px] border border-[#1E293B] bg-[#040810]/70">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="sticky top-0 z-10 bg-[#111B2E] border-b border-[#1E293B] text-[11px] font-bold uppercase tracking-wide text-[#CBD5E1]">
                    <tr>
                      <th className="py-2 pl-2.5 pr-1.5 font-bold whitespace-nowrap">Día</th>
                      <th className="py-2 px-1.5 font-bold whitespace-nowrap">Rival</th>
                      <th className="py-2 px-1.5 font-bold whitespace-nowrap">Torneo / Sup.</th>
                      <th className="py-2 px-1.5 font-bold whitespace-nowrap">Score</th>
                      <th className="py-2 px-1.5 font-bold text-center whitespace-nowrap">G/TB</th>
                      <th className="py-2 px-1.5 font-bold text-right whitespace-nowrap">Dur.</th>
                      <th className="py-2 px-1.5 font-bold text-right whitespace-nowrap">Pi</th>
                      <th className="py-2 pl-1.5 pr-2.5 font-bold text-right whitespace-nowrap">Desc.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70 tabular-nums">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[#94A3B8] text-[13px]">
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
                                ? 'bg-[#0EA5E9]/18 ring-1 ring-inset ring-[#0EA5E9]/60'
                                : 'hover:bg-[#111B2E]/75'
                            }`}
                          >
                            <td className="py-2 pl-2.5 pr-1.5 whitespace-nowrap">
                              <div className="font-bold text-white leading-tight">
                                D{dayNum ?? '—'}
                              </div>
                              <div className="text-[11px] font-medium text-[#94A3B8] leading-tight">
                                {m.date.slice(5)}
                              </div>
                            </td>
                            <td className="py-2 px-1.5 whitespace-nowrap">
                              <span className="font-semibold text-[#F8FAFC]">
                                {getCompactPlayerName(m.opponentName)}
                              </span>
                              <span
                                className={`ml-1 text-[11px] font-bold ${
                                  m.won ? 'text-[#34D399]' : 'text-[#FB923C]'
                                }`}
                              >
                                {m.won ? 'G' : 'P'}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 whitespace-nowrap">
                              <div className="text-[#F8FAFC] font-semibold max-w-[104px] truncate leading-tight">
                                {m.tournamentName}
                              </div>
                              <div className="text-[11px] font-medium text-[#94A3B8] leading-tight">
                                {m.surface} · {m.bestOf === 5 ? 'BO5' : 'BO3'}
                              </div>
                            </td>
                            <td className="py-2 px-1.5 text-[12.5px] font-semibold text-[#F8FAFC] whitespace-nowrap">
                              {m.score}
                            </td>
                            <td className="py-2 px-1.5 text-center whitespace-nowrap">
                              <span className="text-[#F8FAFC] font-semibold">{m.gamesPlayed}g</span>
                              {m.tiebreaksPlayed > 0 && (
                                <span className="ml-1 text-[11px] font-bold text-[#FB923C]">
                                  · {m.tiebreaksPlayed} TB
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-right text-[#CBD5E1] font-semibold whitespace-nowrap">
                              {(m.durationMinutes / 60).toFixed(1)}h
                            </td>
                            <td className="py-2 px-1.5 text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-bold leading-none ${zoneStyle.badge}`}
                              >
                                {eqHours.toFixed(2)}h
                              </span>
                            </td>
                            <td
                              className={`py-2 pl-1.5 pr-2.5 text-right font-bold whitespace-nowrap ${
                                m.restHoursBefore === null
                                  ? 'text-[#94A3B8]'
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

          {/* 5. Dock Inferior (h: 40px, shrink-0) */}
          <div className="h-[40px] shrink-0 rounded-[10px] bg-[#111B2E] border border-[#1E293B] px-3.5 flex items-center justify-between gap-2 text-[12.5px] overflow-hidden">
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              <span className="text-[#94A3B8] font-medium shrink-0 whitespace-nowrap">Últimos:</span>
              {recentPreviewMatches.length === 0 ? (
                <span className="text-[#94A3B8] whitespace-nowrap">Sin partidos</span>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                  {recentPreviewMatches.map((m, idx) => {
                    const dayNum = dayByMatchId[m.matchId];
                    const last = getLastName(m.opponentName);
                    const hrs = (m.durationMinutes / 60).toFixed(1);
                    const isSelected = selectedMatchId === m.matchId;
                    return (
                      <React.Fragment key={`prev-${m.matchId}`}>
                        {idx > 0 && (
                          <span className="text-[#94A3B8] shrink-0" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleJumpToMatch(m.matchId)}
                          className={`px-2 py-0.5 rounded-md bg-[#0B1220]/70 border text-[12px] font-medium tabular-nums whitespace-nowrap truncate transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#0EA5E9]/60 text-[#38BDF8] font-bold'
                              : 'border-[#26354D] text-[#CBD5E1] hover:border-[#0EA5E9]/60 hover:text-white'
                          }`}
                        >
                          D{dayNum ?? '—'} {last} {hrs}h
                          {m.restHoursBefore !== null ? ` (${m.restHoursBefore}h)` : ''}
                          {m.tiebreaksPlayed > 0 ? ` · ${m.tiebreaksPlayed} TB` : ''}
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
              className="text-[12.5px] text-[#38BDF8] font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeTab === 'curve' ? 'Ver tabla →' : 'Ver curva →'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
