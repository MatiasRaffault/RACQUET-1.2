import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Dna,
  Gauge,
  GitCompareArrows,
  Home,
  TrendingUp,
  X,
} from 'lucide-react';
import type { RawPlayerJsonBundle } from '../../services/tennisStatsService';
import type {
  FilterState,
  LiveSurfaceKey,
  PlayerPropsMode,
  PlayerRecord,
  RankingStatsWindowKey,
  RapidTour,
} from '../../types/rapid';
import {
  DATA_ANALYTICS_METRICS,
  DATA_BET_METRICS,
  getMetricDef,
} from '../../engine/metricsCatalog';
import {
  clampLineValue,
  computeLineStats,
  computeMetricProjection,
  getCategoryMetricItems,
  getDefaultLineValue,
  getHeroKpis,
  getLineRange,
  getPlayerMetricSeries,
  getPlayerRankPosition,
  PLAYERS_DATA_ANALYTICS_SUBTABS,
  PLAYERS_DATA_BET_SUBTABS,
  type RivalTierId,
} from '../../engine/playersModuleEngine';
import { PlayersHeroBanner } from './PlayersHeroBanner';
import {
  PlayersSidebarColumn,
  type AccordionModeGroup,
} from './PlayersSidebarColumn';
import { PlayersChartPanel } from './PlayersChartPanel';
import { PlayersMedicalView } from './PlayersMedicalView';
import { CompetitiveLoadDashboard } from './CompetitiveLoadDashboard';
import { PlayerDnaBentoPanel } from '../PlayerDnaBentoPanel';
import {
  resolvePlayerStatsAggregate,
  sortAndFilterRankingPlayers,
} from '../../engine/analyticsEngine';
import { analyzePlayerDNA } from '../../engine/playerDnaAnalysis';
import { getPlayerMedicalProfile } from '../../engine/medicalTelemetry';
import {
  computePlayerLoad,
  type LoadFormatFilter,
  type LoadWindowKey,
} from './competitiveLoadData';
import {
  NEON_PRIMARY_ACTIVE,
  NEON_PRIMARY_INACTIVE,
  NEON_SECONDARY_ACTIVE,
  NEON_SECONDARY_INACTIVE,
} from './neonStyles';

export interface PlayersViewProps {
  tour: RapidTour;
  players: PlayerRecord[];
  initialPlayerId?: string | null;
  initialTab?: 'gauge' | 'medical' | 'load' | 'dna';
  navNonce?: number;
  featuredMatches?: Array<{
    tour: RapidTour;
    tournament: string;
    round: string;
    time: string;
    playerA: string;
    playerB: string;
  }>;
  onEnrichPlayer?: (playerId: string) => void;
  getPlayerRawJson?: (playerId: string) => Promise<RawPlayerJsonBundle | null>;
  historyLoadingIds?: string[];
}

const RIVAL_TIER_LABELS: Record<RivalTierId, string> = {
  TOP_1_10: 'vs Top 1-10',
  TOP_11_30: 'vs Top 11-30',
  TOP_31_50: 'vs Top 31-50',
  TOP_51_PLUS: 'vs Top 51+',
};

export const PlayersView: React.FC<PlayersViewProps> = ({
  tour,
  players,
  initialPlayerId,
  initialTab = 'gauge',
  navNonce = 0,
  featuredMatches = [],
  onEnrichPlayer,
  getPlayerRawJson,
  historyLoadingIds = [],
}) => {
  const tourPlayers = useMemo(
    () =>
      players
        .filter((p) => p.identity.tour === tour)
        .sort((a, b) => a.identity.latestRank - b.identity.latestRank),
    [players, tour]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialPlayerId && tourPlayers.some((p) => p.identity.playerId === initialPlayerId)) {
      return initialPlayerId;
    }
    return tourPlayers[0]?.identity.playerId ?? '';
  });

  useEffect(() => {
    if (selectedId && onEnrichPlayer) {
      onEnrichPlayer(selectedId);
    }
  }, [selectedId, onEnrichPlayer]);

  const [rivalId, setRivalId] = useState<string>('');
  const [mode, setMode] = useState<PlayerPropsMode>('DATA_BET');
  const [subTab, setSubTab] = useState<string>('RESUMEN_BET');
  const [metricKey, setMetricKey] = useState<string>('acesPerMatch');
  const [period, setPeriod] = useState<RankingStatsWindowKey>('U15');
  const [surface, setSurface] = useState<LiveSurfaceKey>('All');
  const [h2hOnly, setH2hOnly] = useState<boolean>(false);
  const [activeCardTab, setActiveCardTab] = useState<
    'gauge' | 'split' | 'telemetry-curve' | 'index-curve' | 'medical' | 'load' | 'dna'
  >(initialTab);
  const [lastChartTab, setLastChartTab] = useState<
    'gauge' | 'split' | 'telemetry-curve' | 'index-curve'
  >('gauge');
  const [loadWindow, setLoadWindow] = useState<LoadWindowKey>('14D');
  const [loadFormat, setLoadFormat] = useState<LoadFormatFilter>('MIXTO');
  const [isChartMenuOpen, setIsChartMenuOpen] = useState<boolean>(false);
  const [chartAuraFlash, setChartAuraFlash] = useState<boolean>(false);
  const [rivalTierFilter, setRivalTierFilter] = useState<RivalTierId | null>(null);
  const [customLine, setCustomLine] = useState<number | null>(null);
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  const [rawJsonOpen, setRawJsonOpen] = useState<boolean>(false);
  const [rawJsonTab, setRawJsonTab] = useState<'details' | 'stats'>('details');
  const [rawJsonLoading, setRawJsonLoading] = useState<boolean>(false);
  const [rawJsonBundle, setRawJsonBundle] = useState<RawPlayerJsonBundle | null>(null);
  const [rawJsonCopied, setRawJsonCopied] = useState<boolean>(false);

  const rivalSelectRef = useRef<HTMLSelectElement | null>(null);
  const chartMenuRef = useRef<HTMLDivElement | null>(null);
  const auraTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveNow(new Date());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const isChartTabActive =
    activeCardTab === 'gauge' ||
    activeCardTab === 'split' ||
    activeCardTab === 'telemetry-curve' ||
    activeCardTab === 'index-curve';

  const triggerChartAuraFlash = () => {
    if (auraTimerRef.current !== null) {
      window.clearTimeout(auraTimerRef.current);
      auraTimerRef.current = null;
    }
    setChartAuraFlash(false);
    window.requestAnimationFrame(() => {
      setChartAuraFlash(true);
      auraTimerRef.current = window.setTimeout(() => {
        setChartAuraFlash(false);
        auraTimerRef.current = null;
      }, 950);
    });
  };

  useEffect(() => {
    return () => {
      if (auraTimerRef.current !== null) {
        window.clearTimeout(auraTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isChartMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (chartMenuRef.current && !chartMenuRef.current.contains(event.target as Node)) {
        setIsChartMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsChartMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isChartMenuOpen]);

  useEffect(() => {
    if (!rawJsonOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRawJsonOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [rawJsonOpen]);

  useEffect(() => {
    if (initialPlayerId && tourPlayers.some((p) => p.identity.playerId === initialPlayerId)) {
      setSelectedId(initialPlayerId);
      setRivalId('');
      setH2hOnly(false);
      setRivalTierFilter(null);
      setCustomLine(null);
      setLoadFormat('MIXTO');
      return;
    }
    if (!tourPlayers.some((p) => p.identity.playerId === selectedId)) {
      setSelectedId(tourPlayers[0]?.identity.playerId ?? '');
      setRivalId('');
      setH2hOnly(false);
      setRivalTierFilter(null);
      setCustomLine(null);
      setLoadFormat('MIXTO');
    }
  }, [tour, initialPlayerId, tourPlayers, selectedId]);

  useEffect(() => {
    if (navNonce > 0) {
      setActiveCardTab(initialTab);
    }
  }, [navNonce, initialTab]);

  const selectedPlayer =
    tourPlayers.find((p) => p.identity.playerId === selectedId) ?? tourPlayers[0];
  const selectedRival =
    rivalId && rivalId !== selectedPlayer?.identity.playerId
      ? tourPlayers.find((p) => p.identity.playerId === rivalId) ?? null
      : null;

  const activeMetricDef = useMemo(() => getMetricDef(metricKey), [metricKey]);

  const handleSelectMetric = (
    nextMode: PlayerPropsMode,
    nextSubTabId: string,
    nextKey: string
  ) => {
    setMode(nextMode);
    setSubTab(nextSubTabId);
    setMetricKey(nextKey);
    setCustomLine(null);
  };

  const handlePeriodChange = (nextPeriod: RankingStatsWindowKey) => {
    setPeriod(nextPeriod);
    setCustomLine(null);
  };

  const handleSurfaceChange = (nextSurface: LiveSurfaceKey) => {
    setSurface(nextSurface);
    setCustomLine(null);
  };

  const handleToggleH2H = () => {
    if (!selectedRival) {
      focusRivalPicker();
      return;
    }
    setH2hOnly((prev) => !prev);
    setCustomLine(null);
  };

  const seriesData = useMemo(() => {
    if (!selectedPlayer) {
      return {
        points: [],
        windowAvg: null,
        baselineAvg: null,
        filteredMatches: [],
        baselineMatches: [],
        untrackedExhibitions: [],
      };
    }
    return getPlayerMetricSeries(
      selectedPlayer,
      metricKey,
      period,
      surface,
      20,
      rivalTierFilter,
      h2hOnly && selectedRival ? selectedRival.identity.officialName : null
    );
  }, [selectedPlayer, metricKey, period, surface, rivalTierFilter, h2hOnly, selectedRival]);

  const activeStatsAgg = useMemo(
    () => (selectedPlayer ? resolvePlayerStatsAggregate(selectedPlayer, surface) : null),
    [selectedPlayer, surface]
  );

  const activeAggMetricVal = activeStatsAgg?.metrics[metricKey] ?? null;
  const usingL12Aggregate =
    seriesData.points.length === 0 && !h2hOnly && activeAggMetricVal !== null;
  const effectiveWindowAvg = seriesData.windowAvg ?? (usingL12Aggregate ? activeAggMetricVal : null);
  const effectiveBaselineAvg =
    seriesData.baselineAvg ?? (usingL12Aggregate ? activeAggMetricVal : effectiveWindowAvg);
  const effectiveMatchesInWindow =
    seriesData.filteredMatches.length > 0
      ? seriesData.filteredMatches.length
      : usingL12Aggregate
      ? activeStatsAgg?.sampleMatches ?? 0
      : 0;

  const defaultLine = useMemo(
    () => getDefaultLineValue(activeMetricDef, effectiveWindowAvg, tour),
    [activeMetricDef, effectiveWindowAvg, tour]
  );

  const activeLineRaw = customLine ?? defaultLine;

  const projection = useMemo(() => {
    if (!selectedPlayer) {
      return {
        projectedValue: 0,
        baselineAvg: 0,
        windowAvg: 0,
        deltaPct: 0,
        edgeVsLine: 0,
        confidenceLabel: 'Baja' as const,
        rationale: '',
        rivalAdjusted: false,
        rivalRankUsed: null,
      };
    }
    return computeMetricProjection(
      selectedPlayer,
      selectedRival,
      activeMetricDef,
      period,
      surface,
      effectiveWindowAvg,
      effectiveBaselineAvg,
      activeLineRaw
    );
  }, [
    selectedPlayer,
    selectedRival,
    activeMetricDef,
    period,
    surface,
    effectiveWindowAvg,
    effectiveBaselineAvg,
    activeLineRaw,
  ]);

  const lineRange = useMemo(
    () =>
      getLineRange(
        activeMetricDef,
        seriesData.points.map((p) => p.value),
        projection.projectedValue
      ),
    [activeMetricDef, seriesData.points, projection.projectedValue]
  );

  const lineValue = clampLineValue(activeLineRaw, lineRange);

  const lineStats = useMemo(
    () => computeLineStats(seriesData.points, lineValue, activeMetricDef),
    [seriesData.points, lineValue, activeMetricDef]
  );

  const activeMetricDelta = usingL12Aggregate
    ? 0
    : (effectiveWindowAvg ?? 0) - (effectiveBaselineAvg ?? effectiveWindowAvg ?? 0);

  const accordionGroups = useMemo<AccordionModeGroup[]>(() => {
    if (!selectedPlayer) return [];
    return [
      {
        mode: 'DATA_BET',
        label: 'Data Bet',
        totalCount: DATA_BET_METRICS.length,
        subTabs: PLAYERS_DATA_BET_SUBTABS.map((def) => ({
          def,
          items: getCategoryMetricItems(selectedPlayer, 'DATA_BET', def.id, period, surface),
        })),
      },
      {
        mode: 'DATA_ANALYTICS',
        label: 'Data Analytics',
        totalCount: DATA_ANALYTICS_METRICS.length,
        subTabs: PLAYERS_DATA_ANALYTICS_SUBTABS.map((def) => ({
          def,
          items: getCategoryMetricItems(selectedPlayer, 'DATA_ANALYTICS', def.id, period, surface),
        })),
      },
    ];
  }, [selectedPlayer, period, surface]);

  const activeRivalTierLabel = rivalTierFilter ? RIVAL_TIER_LABELS[rivalTierFilter] : null;

  const upcomingMatch = useMemo(() => {
    if (!selectedPlayer) return null;
    const match = featuredMatches.find(
      (m) =>
        m.tour === tour &&
        (m.playerA === selectedPlayer.identity.officialName ||
          m.playerB === selectedPlayer.identity.officialName)
    );
    if (!match) return null;
    const opp =
      match.playerA === selectedPlayer.identity.officialName ? match.playerB : match.playerA;
    return {
      opponentName: opp,
      tournament: match.tournament,
      time: match.time,
      round: match.round,
    };
  }, [featuredMatches, selectedPlayer, tour]);

  const heroKpis = useMemo(() => {
    if (!selectedPlayer) return null;
    return getHeroKpis(selectedPlayer, upcomingMatch);
  }, [selectedPlayer, upcomingMatch]);

  const competitiveLoadByWindow = useMemo(() => {
    if (!selectedPlayer) return null;
    return {
      '14D': computePlayerLoad(selectedPlayer, tourPlayers, '14D', loadFormat, liveNow),
      '30D': computePlayerLoad(selectedPlayer, tourPlayers, '30D', loadFormat, liveNow),
    };
  }, [selectedPlayer, tourPlayers, loadFormat, liveNow]);

  const medicalProfile = useMemo(() => {
    if (!selectedPlayer || !heroKpis || !competitiveLoadByWindow) return null;
    return getPlayerMedicalProfile(
      selectedPlayer,
      heroKpis.courtHours30d,
      liveNow,
      competitiveLoadByWindow['30D'].icc
    );
  }, [selectedPlayer, heroKpis, competitiveLoadByWindow, liveNow]);

  const activeMetricRankPos = useMemo(() => {
    if (!selectedPlayer) return 1;
    return getPlayerRankPosition(players, selectedPlayer, metricKey, period, surface);
  }, [players, selectedPlayer, metricKey, period, surface]);

  const dnaBundle = useMemo(() => {
    if (!selectedPlayer || activeCardTab !== 'dna') return null;
    const dnaFilters: FilterState = {
      tour,
      period,
      surface,
      tier: 'TOP_100',
      tournament: 'ALL',
      metricKey,
      mode,
      subTab: subTab as FilterState['subTab'],
      search: '',
      sortOrder: 'BEST',
    };
    const rankedRows = sortAndFilterRankingPlayers(tourPlayers, dnaFilters);
    const targetRow =
      rankedRows.find((r) => r.player.playerId === selectedPlayer.identity.playerId) ?? null;
    if (!targetRow) return null;
    const analysis = analyzePlayerDNA(
      targetRow,
      rankedRows.length > 0 ? rankedRows : [targetRow],
      activeMetricDef,
      dnaFilters
    );
    return { row: targetRow, analysis };
  }, [
    activeCardTab,
    selectedPlayer,
    tour,
    period,
    surface,
    metricKey,
    mode,
    subTab,
    tourPlayers,
    activeMetricDef,
  ]);

  const focusRivalPicker = () => {
    if (rivalSelectRef.current) {
      rivalSelectRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      rivalSelectRef.current.focus();
    }
  };

  if (!selectedPlayer || !heroKpis || !medicalProfile || !competitiveLoadByWindow) {
    return (
      <div className="max-w-[1440px] mx-auto p-6 text-center text-slate-400">
        No hay jugadores disponibles para el circuito {tour}.
      </div>
    );
  }

  const medicalDotColor =
    medicalProfile.clinicalStatus === 'ÓPTIMO'
      ? '#00E676'
      : medicalProfile.clinicalStatus === 'PRECAUCIÓN'
      ? '#F5B700'
      : '#FF4D4D';

  const iccDotColor =
    competitiveLoadByWindow[loadWindow].iccLevel === 'CRÍTICA'
      ? '#F43F5E'
      : competitiveLoadByWindow[loadWindow].iccLevel === 'ALTA'
      ? '#F59E0B'
      : competitiveLoadByWindow[loadWindow].iccLevel === 'MEDIA'
      ? '#38BDF8'
      : '#00F5B8';

  const matchupFooter = (
    <div className="h-[40px] rounded-[10px] bg-[#111B2E]/90 border border-[#1E293B] px-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-[13px] text-[#CBD5E1] min-w-0">
        {selectedRival ? (
          <span className="truncate">
            Cruce activo:{' '}
            <strong className="text-[#F8FAFC]">{selectedPlayer.identity.officialName}</strong> vs{' '}
            <strong className="text-[#38BDF8]">{selectedRival.identity.officialName}</strong> (#
            {selectedRival.identity.latestRank}) · proyección ajustada al rival y superficie.
          </span>
        ) : (
          <span className="truncate">
            Seleccioná un rival para proyectar el cruce frente al promedio general.
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={
          selectedRival
            ? () => {
                setRivalId('');
                setH2hOnly(false);
              }
            : focusRivalPicker
        }
        className="inline-flex items-center justify-center gap-1 h-[28px] px-3 rounded-[8px] bg-[#0B1220] border border-[#0EA5E9]/55 text-[12.5px] font-bold text-[#F8FAFC] whitespace-nowrap shrink-0 transition-colors hover:bg-[#0EA5E9]/15 hover:border-[#0EA5E9] cursor-pointer"
      >
        <span>{selectedRival ? 'Quitar rival' : 'Elegir rival'}</span>
        {!selectedRival && <span aria-hidden="true" className="text-[#38BDF8]">→</span>}
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] w-full mx-auto">
      {/* 1. Full-Bleed Diagonal Split Hero Banner */}
      <PlayersHeroBanner
        player={selectedPlayer.identity}
        matches={selectedPlayer.matches}
        playerStatsBySurface={selectedPlayer.playerStatsBySurface}
        isL12Aggregate={usingL12Aggregate}
        l12SampleMatches={activeStatsAgg?.sampleMatches ?? null}
        kpis={heroKpis}
        activeMetricDef={activeMetricDef}
        activeMetricRankPos={activeMetricRankPos}
        activeMetricDelta={activeMetricDelta}
        activeMetricSampleAvg={effectiveWindowAvg ?? 0}
        activeMetricBaselineAvg={effectiveBaselineAvg ?? effectiveWindowAvg ?? 0}
        activeMetricMatchesInWindow={effectiveMatchesInWindow}
        period={period}
        competitiveLoadByWindow={competitiveLoadByWindow}
        loadWindow={loadWindow}
        onChangeLoadWindow={setLoadWindow}
        isLoadDashboardActive={activeCardTab === 'load'}
        onOpenLoadDashboard={() => {
          setIsChartMenuOpen(false);
          setActiveCardTab((prev) => (prev === 'load' ? lastChartTab : 'load'));
        }}
        medicalOwnCount={medicalProfile.ownCount}
        medicalDaysSinceLastInjury={medicalProfile.daysSinceLastAbsence}
        medicalIsCurrentlyOut={medicalProfile.isCurrentlyOut}
        medicalStatus={medicalProfile.clinicalStatus}
        medicalRiskScore={medicalProfile.riskIndexPct}
        isMedicalTabActive={activeCardTab === 'medical'}
        onToggleMedicalTab={() =>
          setActiveCardTab((prev) => (prev === 'medical' ? lastChartTab : 'medical'))
        }
      />

      {/* 2. DB6 Obsidian Neon Tabs + Main Panel */}
      <div className="mt-3 relative flex flex-col gap-3 font-['Inter',system-ui,sans-serif] text-[#F8FAFC]">
        <div
          className="h-[40px] rounded-[12px] bg-[#0B1220] border border-[#1E293B] px-2.5 flex items-center gap-1.5 relative z-30 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
          role="tablist"
          aria-label="Modo de visualización"
        >
          {/* Active/Home Tab: Gráfico */}
          <button
            type="button"
            role="tab"
            data-testid="tab-home-chart"
            aria-label="Volver al gráfico"
            title={
              lastChartTab === 'split'
                ? 'Ir al gráfico (Split Delta)'
                : lastChartTab === 'telemetry-curve'
                ? 'Ir al gráfico (Curva Telemétrica)'
                : lastChartTab === 'index-curve'
                ? 'Ir al gráfico (Curva Index)'
                : 'Ir al gráfico (Margin Gauge)'
            }
            aria-selected={isChartTabActive}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab(lastChartTab);
              triggerChartAuraFlash();
            }}
            className={`relative h-full px-3.5 flex items-center gap-1.5 text-[13.5px] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              isChartTabActive
                ? 'font-bold text-[#F8FAFC] bg-[#111B2E]/70'
                : 'font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Gráfico</span>
            {isChartTabActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#10B981] shadow-[0_0_10px_#0EA5E9]"
              />
            )}
          </button>

          {/* Chart Type Selector Dropdown: Margin Gauge / Split Delta / Curva Telemétrica / Curva Index */}
          <div ref={chartMenuRef} className="relative h-full flex items-center py-1">
            <button
              type="button"
              role="tab"
              data-testid="tab-chart-type"
              aria-selected={
                activeCardTab === 'telemetry-curve' || activeCardTab === 'index-curve'
              }
              aria-haspopup="menu"
              aria-expanded={isChartMenuOpen}
              onClick={() => setIsChartMenuOpen((prev) => !prev)}
              className={`h-full px-3 rounded-[8px] flex items-center gap-1.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeCardTab === 'telemetry-curve' || activeCardTab === 'index-curve'
                  ? 'border border-[#0EA5E9]/55 bg-[#0EA5E9]/12 text-[#F8FAFC] shadow-[0_0_12px_rgba(14,165,233,0.18)]'
                  : isChartMenuOpen
                  ? 'border border-transparent text-[#F8FAFC] bg-[#111B2E]/60'
                  : 'border border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <span>
                {activeCardTab === 'telemetry-curve'
                  ? 'Tipo de gráfico: Curva Telemétrica'
                  : activeCardTab === 'index-curve'
                  ? 'Tipo de gráfico: Curva Index'
                  : 'Tipo de gráfico'}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  isChartMenuOpen
                    ? 'rotate-180 text-[#38BDF8]'
                    : activeCardTab === 'telemetry-curve' || activeCardTab === 'index-curve'
                    ? 'text-[#38BDF8]'
                    : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {isChartMenuOpen && (
              <div
                role="menu"
                aria-label="Opciones de tipo de gráfico"
                className="absolute left-0 top-full mt-1.5 min-w-[290px] rounded-[12px] bg-[#0B1220]/98 border border-[#1E293B] shadow-[0_14px_34px_rgba(0,0,0,0.75)] backdrop-blur-md p-1.5 z-40"
              >
                {(
                  [
                    {
                      id: 'gauge' as const,
                      label: 'Margin Gauge',
                      sublabel: undefined,
                      Icon: Gauge,
                    },
                    {
                      id: 'split' as const,
                      label: 'Split Delta',
                      sublabel: undefined,
                      Icon: GitCompareArrows,
                    },
                    {
                      id: 'telemetry-curve' as const,
                      label: 'Curva Telemétrica',
                      sublabel: 'Spline bicolor OVER/UNDER + media móvil',
                      Icon: TrendingUp,
                    },
                    {
                      id: 'index-curve' as const,
                      label: 'Curva Index',
                      sublabel: 'Curva spline bicolor de Top Index',
                      Icon: Activity,
                    },
                  ] as const
                ).map(({ id, label, sublabel, Icon }) => {
                  const isActiveChart = activeCardTab === id;
                  const isSavedDefault = lastChartTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActiveChart}
                      onClick={() => {
                        setLastChartTab(id);
                        setActiveCardTab(id);
                        setIsChartMenuOpen(false);
                      }}
                      className={`w-full ${sublabel ? 'min-h-[48px] py-1.5' : 'h-9'} px-3 rounded-[8px] text-[13px] flex items-center justify-between gap-3 transition-colors cursor-pointer text-left ${
                        isActiveChart
                          ? 'bg-gradient-to-r from-[#0EA5E9]/25 to-[#2563EB]/20 border border-[#0EA5E9]/60 text-[#F8FAFC] font-bold shadow-[0_0_12px_rgba(14,165,233,0.22)]'
                          : isSavedDefault
                          ? 'bg-[#111B2E] text-[#38BDF8] border border-[#0EA5E9]/35 font-semibold hover:bg-[#131E33]'
                          : 'text-[#CBD5E1] hover:bg-[#111B2E] hover:text-[#F8FAFC] font-medium border border-transparent'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block whitespace-nowrap">{label}</span>
                          {sublabel && (
                            <span className="block text-[11.5px] font-medium text-[#94A3B8] leading-tight mt-0.5 whitespace-nowrap">
                              {sublabel}
                            </span>
                          )}
                        </span>
                      </span>
                      {isSavedDefault && <Check className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Adjacent Tab: Historial Médico */}
          <button
            type="button"
            role="tab"
            data-testid="tab-medical-history"
            aria-selected={activeCardTab === 'medical'}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab('medical');
            }}
            className={`relative h-full px-3.5 flex items-center gap-1.5 text-[13.5px] whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'medical'
                ? 'font-bold text-[#F8FAFC] bg-[#111B2E]/70'
                : 'font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <span>Historial Médico</span>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: medicalDotColor,
                boxShadow: `0 0 8px ${medicalDotColor}`,
              }}
              aria-hidden="true"
            />
            {activeCardTab === 'medical' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#10B981] shadow-[0_0_10px_#0EA5E9]"
              />
            )}
          </button>

          {/* Adjacent Tab: ICC (Carga Competitiva) */}
          <button
            type="button"
            role="tab"
            data-testid="tab-icc-load"
            aria-selected={activeCardTab === 'load'}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab('load');
            }}
            className={`relative h-full px-3.5 flex items-center gap-1.5 text-[13.5px] whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'load'
                ? 'font-bold text-[#F8FAFC] bg-[#111B2E]/70'
                : 'font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <span>ICC</span>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: iccDotColor,
                boxShadow: `0 0 8px ${iccDotColor}`,
              }}
              aria-hidden="true"
            />
            <span
              className="text-[11px] font-bold tabular-nums leading-none"
              style={{ color: iccDotColor }}
            >
              {competitiveLoadByWindow[loadWindow].icc}
            </span>
            {activeCardTab === 'load' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#10B981] shadow-[0_0_10px_#0EA5E9]"
              />
            )}
          </button>

          {/* Adjacent Tab: ADN Jugador (Bento v2.7) */}
          <button
            type="button"
            role="tab"
            data-testid="tab-player-dna"
            aria-selected={activeCardTab === 'dna'}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab('dna');
            }}
            className={`relative h-full px-3.5 flex items-center gap-1.5 text-[13.5px] whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'dna'
                ? 'font-bold text-[#F8FAFC] bg-[#111B2E]/70'
                : 'font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Dna className="w-3.5 h-3.5 shrink-0 text-[#00F5B8]" aria-hidden="true" />
            <span>ADN Jugador</span>
            {activeCardTab === 'dna' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#00F5B8] to-[#0EA5E9] shadow-[0_0_10px_#00F5B8]"
              />
            )}
          </button>

          {getPlayerRawJson && (
            <button
              type="button"
              data-testid="btn-raw-json"
              onClick={() => {
                setRawJsonOpen(true);
                setRawJsonCopied(false);
                setRawJsonLoading(true);
                setRawJsonBundle(null);
                void getPlayerRawJson(selectedPlayer.identity.playerId)
                  .then((bundle) => setRawJsonBundle(bundle))
                  .finally(() => setRawJsonLoading(false));
              }}
              className="ml-auto h-[26px] px-2.5 rounded-[7px] bg-[#111B2E] border border-[#334155] hover:border-[#38BDF8]/60 hover:text-[#38BDF8] text-[#94A3B8] text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="Ver respuesta cruda de /player-details y /player-stats"
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ver JSON crudo</span>
            </button>
          )}
        </div>

        {/* Main Content Body */}
        {isChartTabActive ? (
          <div
            data-testid="players-main-card"
            data-aura-active="true"
            className={`grid grid-cols-1 lg:grid-cols-[24%_minmax(0,1fr)] gap-[14px] items-stretch transition-opacity duration-200 ${
              chartAuraFlash ? 'brightness-105' : ''
            }`}
          >
            <PlayersSidebarColumn
              groups={accordionGroups}
              activeMode={mode}
              activeSubTabId={subTab}
              activeMetricKey={activeMetricDef.key}
              onSelectMetric={handleSelectMetric}
              activeMetricDef={activeMetricDef}
              projection={projection}
              selectedRival={selectedRival}
              rivalOptions={tourPlayers.filter(
                (p) => p.identity.playerId !== selectedPlayer.identity.playerId
              )}
              onSelectRival={(nextRivalId) => {
                setRivalId(nextRivalId);
                if (!nextRivalId) setH2hOnly(false);
              }}
              onClearRival={() => {
                setRivalId('');
                setH2hOnly(false);
              }}
              rivalSelectRef={rivalSelectRef}
            />

            <PlayersChartPanel
              playerId={selectedPlayer.identity.playerId}
              player={selectedPlayer}
              filteredMatches={seriesData.filteredMatches}
              metricDef={activeMetricDef}
              chartMode={
                activeCardTab === 'split'
                  ? 'SPLIT_DELTA'
                  : activeCardTab === 'telemetry-curve'
                  ? 'TELEMETRY_CURVE'
                  : activeCardTab === 'index-curve'
                  ? 'TOP_INDEX_CURVE'
                  : 'MARGIN_GAUGE'
              }
              period={period}
              onPeriodChange={handlePeriodChange}
              surface={surface}
              onSurfaceChange={handleSurfaceChange}
              h2hOnly={h2hOnly}
              onToggleH2H={handleToggleH2H}
              hasSelectedRival={Boolean(selectedRival)}
              selectedRivalTier={rivalTierFilter}
              onSelectRivalTier={(tier) => {
                setRivalTierFilter(tier);
                setCustomLine(null);
              }}
              points={seriesData.points}
              projection={projection}
              lineValue={lineValue}
              lineRange={lineRange}
              onLineChange={(val) => setCustomLine(val)}
              lineStats={lineStats}
              metricDelta={activeMetricDelta}
              sampleAvg={effectiveWindowAvg ?? 0}
              baselineAvg={effectiveBaselineAvg ?? effectiveWindowAvg ?? 0}
              matchesInWindow={effectiveMatchesInWindow}
              activeRivalTierLabel={activeRivalTierLabel}
              untrackedExhibitions={seriesData.untrackedExhibitions}
              isHistoryLoading={historyLoadingIds.includes(selectedPlayer.identity.playerId)}
              onQuickSwitchMetric={(key) => {
                const targetDef = getMetricDef(key);
                handleSelectMetric(targetDef.mode, targetDef.subTab, targetDef.key);
              }}
              matchupFooter={matchupFooter}
            />
          </div>
        ) : (
          <div
            data-testid="players-main-card"
            data-aura-active="false"
            className={`relative grid grid-cols-1 lg:grid-cols-12 ${
              activeCardTab === 'load' || activeCardTab === 'dna'
                ? 'gap-0 p-0 pt-[3px] overflow-hidden'
                : 'gap-4 px-3.5 pb-3.5 pt-[17px]'
            } bg-[#0B1324] rounded-2xl border border-white/10 backdrop-blur-md transition-[border-color,box-shadow] duration-300`}
          >
            {/* Continuous 3px 4-color RACQUET Foil Ribbon for Load/Medical views */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-10"
            >
              <div
                className="h-[3px] w-full"
                style={{
                  background:
                    'linear-gradient(90deg, #FF6800 0%, #CBFF00 33%, #00F5B8 66%, #00C8FF 100%)',
                }}
              />
            </div>
            {activeCardTab === 'medical' ? (
              <PlayersMedicalView
                profile={medicalProfile}
                playerName={selectedPlayer.identity.officialName}
                tour={tour}
                countryCode={selectedPlayer.identity.nationality}
              />
            ) : activeCardTab === 'dna' ? (
              <div className="lg:col-span-12 w-full">
                {dnaBundle ? (
                  <PlayerDnaBentoPanel
                    row={dnaBundle.row}
                    analysis={dnaBundle.analysis}
                    metricDef={activeMetricDef}
                    period={period}
                    surface={surface}
                    activeMetricAvg={seriesData.windowAvg ?? dnaBundle.row.activeMetricValue ?? 0}
                    load14dHours={competitiveLoadByWindow['14D'].courtHours}
                    icc14d={competitiveLoadByWindow['14D'].icc}
                    icc14dLevel={competitiveLoadByWindow['14D'].iccLevel}
                  />
                ) : (
                  <div className="rounded-2xl bg-[#0F172A]/70 border border-white/[0.06] p-8 text-center text-sm text-slate-400">
                    Sin datos suficientes para construir el mapa táctico de este jugador.
                  </div>
                )}
              </div>
            ) : (
              <CompetitiveLoadDashboard
                playerName={selectedPlayer.identity.officialName}
                data={competitiveLoadByWindow[loadWindow]}
                windowKey={loadWindow}
                formatFilter={loadFormat}
                onChangeWindow={setLoadWindow}
                onChangeFormat={setLoadFormat}
                otherWindowMatchCount={
                  competitiveLoadByWindow[loadWindow === '14D' ? '30D' : '14D'].matchesCount
                }
                onClose={() => setActiveCardTab(lastChartTab)}
              />
            )}
          </div>
        )}
      </div>

      {rawJsonOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="JSON crudo de TennisStats"
          data-testid="raw-json-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setRawJsonOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-[#0B1220] border border-[#334155] shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#1E293B] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  JSON crudo · {selectedPlayer.identity.officialName}{' '}
                  <span className="text-[#94A3B8] font-mono text-xs">
                    ({selectedPlayer.identity.playerId})
                  </span>
                </h4>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Respuesta real de TennisStats via proxy seguro /api/tennisstats/*
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const payload =
                      rawJsonTab === 'details'
                        ? rawJsonBundle?.details
                        : rawJsonBundle?.stats;
                    const text = JSON.stringify(payload ?? null, null, 2);
                    void navigator.clipboard?.writeText(text).then(() => {
                      setRawJsonCopied(true);
                      window.setTimeout(() => setRawJsonCopied(false), 1800);
                    });
                  }}
                  className="h-7 px-2.5 rounded-lg bg-[#111B2E] border border-[#334155] hover:border-[#00F5B8]/60 text-[11.5px] font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {rawJsonCopied ? (
                    <Check className="w-3.5 h-3.5 text-[#00F5B8]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{rawJsonCopied ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRawJsonOpen(false)}
                  aria-label="Cerrar JSON crudo"
                  className="h-7 w-7 rounded-lg bg-[#111B2E] border border-[#334155] hover:border-[#F43F5E]/60 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="px-4 py-2 border-b border-[#1E293B] flex items-center gap-2 bg-[#070E1A]/60">
              <button
                type="button"
                onClick={() => setRawJsonTab('details')}
                className={`h-7 px-3 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                  rawJsonTab === 'details'
                    ? 'bg-[#0EA5E9]/20 border border-[#0EA5E9]/60 text-[#7DD3FC]'
                    : 'text-[#94A3B8] border border-transparent hover:text-white'
                }`}
              >
                /player-details
              </button>
              <button
                type="button"
                onClick={() => setRawJsonTab('stats')}
                className={`h-7 px-3 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                  rawJsonTab === 'stats'
                    ? 'bg-[#00F5B8]/18 border border-[#00F5B8]/55 text-[#00F5B8]'
                    : 'text-[#94A3B8] border border-transparent hover:text-white'
                }`}
              >
                /player-stats
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#050A14]">
              {rawJsonLoading ? (
                <div className="py-12 text-center text-xs text-[#94A3B8]">
                  Consultando /player-details y /player-stats...
                </div>
              ) : (
                <pre className="text-[11.5px] leading-relaxed font-mono text-[#CBD5E1] whitespace-pre-wrap break-words">
                  {JSON.stringify(
                    (rawJsonTab === 'details'
                      ? rawJsonBundle?.details
                      : rawJsonBundle?.stats) ?? { message: 'Sin respuesta disponible.' },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
