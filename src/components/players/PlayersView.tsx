import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Gauge,
  GitCompareArrows,
  Home,
  X,
} from 'lucide-react';
import type {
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
  NEON_SELECT_CONTROL,
} from './neonStyles';

export interface PlayersViewProps {
  tour: RapidTour;
  players: PlayerRecord[];
  initialPlayerId?: string | null;
  featuredMatches?: Array<{
    tour: RapidTour;
    tournament: string;
    round: string;
    time: string;
    playerA: string;
    playerB: string;
  }>;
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
  featuredMatches = [],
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

  const [rivalId, setRivalId] = useState<string>('');
  const [mode, setMode] = useState<PlayerPropsMode>('DATA_BET');
  const [subTab, setSubTab] = useState<string>('RESUMEN_BET');
  const [metricKey, setMetricKey] = useState<string>('acesPerMatch');
  const [period, setPeriod] = useState<RankingStatsWindowKey>('U15');
  const [surface, setSurface] = useState<LiveSurfaceKey>('All');
  const [h2hOnly, setH2hOnly] = useState<boolean>(false);
  const [activeCardTab, setActiveCardTab] = useState<'gauge' | 'split' | 'medical' | 'load'>('gauge');
  const [lastChartTab, setLastChartTab] = useState<'gauge' | 'split'>('gauge');
  const [loadWindow, setLoadWindow] = useState<LoadWindowKey>('14D');
  const [loadFormat, setLoadFormat] = useState<LoadFormatFilter>('MIXTO');
  const [isChartMenuOpen, setIsChartMenuOpen] = useState<boolean>(false);
  const [chartAuraFlash, setChartAuraFlash] = useState<boolean>(false);
  const [rivalTierFilter, setRivalTierFilter] = useState<RivalTierId | null>(null);
  const [customLine, setCustomLine] = useState<number | null>(null);

  const rivalSelectRef = useRef<HTMLSelectElement | null>(null);
  const chartMenuRef = useRef<HTMLDivElement | null>(null);
  const auraTimerRef = useRef<number | null>(null);

  const isChartTabActive = activeCardTab === 'gauge' || activeCardTab === 'split';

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
      15,
      rivalTierFilter,
      h2hOnly && selectedRival ? selectedRival.identity.officialName : null
    );
  }, [selectedPlayer, metricKey, period, surface, rivalTierFilter, h2hOnly, selectedRival]);

  const defaultLine = useMemo(
    () => getDefaultLineValue(activeMetricDef, seriesData.windowAvg, tour),
    [activeMetricDef, seriesData.windowAvg, tour]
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
      seriesData.windowAvg,
      seriesData.baselineAvg,
      activeLineRaw
    );
  }, [
    selectedPlayer,
    selectedRival,
    activeMetricDef,
    period,
    surface,
    seriesData.windowAvg,
    seriesData.baselineAvg,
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

  const activeMetricDelta =
    (seriesData.windowAvg ?? 0) - (seriesData.baselineAvg ?? seriesData.windowAvg ?? 0);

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
      '14D': computePlayerLoad(selectedPlayer, tourPlayers, '14D', loadFormat),
      '30D': computePlayerLoad(selectedPlayer, tourPlayers, '30D', loadFormat),
    };
  }, [selectedPlayer, tourPlayers, loadFormat]);

  const medicalProfile = useMemo(() => {
    if (!selectedPlayer || !heroKpis || !competitiveLoadByWindow) return null;
    return getPlayerMedicalProfile(
      selectedPlayer,
      heroKpis.courtHours30d,
      undefined,
      competitiveLoadByWindow['30D'].icc
    );
  }, [selectedPlayer, heroKpis, competitiveLoadByWindow]);

  const activeMetricRankPos = useMemo(() => {
    if (!selectedPlayer) return 1;
    return getPlayerRankPosition(players, selectedPlayer, metricKey, period, surface);
  }, [players, selectedPlayer, metricKey, period, surface]);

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

  const matchupFooter = (
    <div className="bg-[#080F1E] border border-white/10 rounded-xl px-3.5 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="flex items-center gap-2 text-xs text-slate-200 min-w-0">
        <Activity className="w-3.5 h-3.5 text-[#00C8FF] shrink-0" />
        {selectedRival ? (
          <span className="truncate">
            Cruce activo:{' '}
            <strong className="text-white">{selectedPlayer.identity.officialName}</strong> vs{' '}
            <strong className="text-[#29D3FF]">{selectedRival.identity.officialName}</strong> (#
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
        className={`self-start sm:self-auto inline-flex items-center justify-center gap-1 h-8 px-3.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${NEON_SECONDARY_INACTIVE}`}
      >
        <span>{selectedRival ? 'Quitar rival' : 'Elegir rival'}</span>
        {!selectedRival && <ChevronRight className="w-3.5 h-3.5 text-sky-400" />}
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] w-full mx-auto">
      {/* Compact Header Row: Title + Tour badge + Player & Rival Selectors */}
      <header className="relative z-30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-white tracking-tight leading-none shrink-0">
            Players
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#00C8FF]/15 border border-[#00C8FF]/40 text-[13px] font-bold font-mono tabular-nums text-[#29D3FF] shrink-0 whitespace-nowrap">
            {tour}
          </span>
          <span className="hidden md:inline text-[13px] text-[#94A3B8] truncate">
            Métricas individuales, líneas proyectadas y análisis comparativo por superficie.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div>
            <label htmlFor="players-select-main" className="sr-only">
              Seleccionar jugador
            </label>
            <select
              id="players-select-main"
              value={selectedPlayer.identity.playerId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                if (rivalId === e.target.value) {
                  setRivalId('');
                  setH2hOnly(false);
                }
                setRivalTierFilter(null);
                setCustomLine(null);
                setLoadFormat('MIXTO');
              }}
              className={NEON_SELECT_CONTROL}
            >
              {tourPlayers.map((p) => (
                <option key={p.identity.playerId} value={p.identity.playerId}>
                  #{p.identity.latestRank} {p.identity.officialName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <label htmlFor="players-select-rival" className="sr-only">
              Seleccionar rival opcional
            </label>
            <select
              ref={rivalSelectRef}
              id="players-select-rival"
              value={rivalId}
              onChange={(e) => {
                setRivalId(e.target.value);
                if (!e.target.value) setH2hOnly(false);
              }}
              className={NEON_SELECT_CONTROL}
            >
              <option value="">vs Rival (opcional)</option>
              {tourPlayers
                .filter((p) => p.identity.playerId !== selectedPlayer.identity.playerId)
                .map((p) => (
                  <option key={p.identity.playerId} value={p.identity.playerId}>
                    vs #{p.identity.latestRank} {p.identity.officialName}
                  </option>
                ))}
            </select>
            {selectedRival && (
              <button
                type="button"
                onClick={() => {
                  setRivalId('');
                  setH2hOnly(false);
                }}
                aria-label="Quitar rival seleccionado"
                className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer ${NEON_SECONDARY_INACTIVE}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 1. Full-Bleed Diagonal Split Hero Banner */}
      <PlayersHeroBanner
        player={selectedPlayer.identity}
        kpis={heroKpis}
        activeMetricDef={activeMetricDef}
        activeMetricRankPos={activeMetricRankPos}
        activeMetricDelta={activeMetricDelta}
        activeMetricSampleAvg={seriesData.windowAvg ?? 0}
        activeMetricBaselineAvg={seriesData.baselineAvg ?? seriesData.windowAvg ?? 0}
        activeMetricMatchesInWindow={seriesData.filteredMatches.length}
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

      {/* 2. Folder Tabs (Home return-to-chart tab, "Tipo de gráfico" selector, Historial Médico) */}
      <div className="mt-2.5 relative">
        <div
          className="flex items-end gap-1.5 relative z-30"
          role="tablist"
          aria-label="Modo de visualización"
        >
          {/* Compact Home Tab: instant 1-tap return to the active/default chart + active aura */}
          <button
            type="button"
            role="tab"
            data-testid="tab-home-chart"
            aria-label="Volver al gráfico"
            title={
              lastChartTab === 'split'
                ? 'Ir al gráfico (Split Delta)'
                : 'Ir al gráfico (Margin Gauge)'
            }
            aria-selected={isChartTabActive}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab(lastChartTab);
              triggerChartAuraFlash();
            }}
            className={`h-9 px-3.5 rounded-t-xl rounded-b-none border-b-0 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 ${
              isChartTabActive
                ? `${NEON_PRIMARY_ACTIVE} -mb-[1px]`
                : 'bg-slate-900/80 border border-emerald-400/55 text-emerald-200 font-semibold hover:border-emerald-300 hover:text-white hover:shadow-[0_0_12px_rgba(16,185,129,0.35)]'
            }`}
          >
            <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only font-semibold">Gráfico</span>
          </button>

          {/* Chart Type Selector Dropdown: always opens Margin Gauge / Split Delta */}
          <div ref={chartMenuRef} className="relative">
            <button
              type="button"
              role="tab"
              data-testid="tab-chart-type"
              aria-selected={false}
              aria-haspopup="menu"
              aria-expanded={isChartMenuOpen}
              onClick={() => setIsChartMenuOpen((prev) => !prev)}
              className={`h-9 px-4 rounded-t-xl rounded-b-none border border-b-0 text-xs flex items-center gap-2 whitespace-nowrap transition-all duration-200 cursor-pointer ${
                isChartMenuOpen
                  ? 'bg-[#0F1E33] border-emerald-300/85 text-white font-semibold shadow-[0_0_12px_rgba(16,185,129,0.32)] -mb-[1px]'
                  : isChartTabActive
                  ? 'bg-[#0B1324] border-emerald-400/50 text-emerald-100 font-semibold hover:border-emerald-300 hover:text-white -mb-[1px]'
                  : NEON_PRIMARY_INACTIVE
              }`}
            >
              {lastChartTab === 'split' ? (
                <GitCompareArrows className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Gauge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>Tipo de gráfico</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                  isChartMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {isChartMenuOpen && (
              <div
                role="menu"
                aria-label="Opciones de tipo de gráfico"
                className="absolute left-0 top-full mt-1.5 min-w-[208px] rounded-xl bg-[#0B1220]/98 border border-slate-700/80 shadow-[0_12px_32px_rgba(2,6,23,0.75)] backdrop-blur-md p-1.5 z-40"
              >
                {(
                  [
                    {
                      id: 'gauge' as const,
                      label: 'Margin Gauge',
                      Icon: Gauge,
                    },
                    {
                      id: 'split' as const,
                      label: 'Split Delta',
                      Icon: GitCompareArrows,
                    },
                  ] as const
                ).map(({ id, label, Icon }) => {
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
                      className={`w-full h-9 px-3 rounded-lg text-xs flex items-center justify-between gap-3 whitespace-nowrap transition-all duration-150 cursor-pointer ${
                        isActiveChart
                          ? `${NEON_PRIMARY_ACTIVE}`
                          : isSavedDefault
                          ? 'bg-sky-500/15 text-sky-100 border border-sky-400/40 font-semibold hover:bg-sky-500/25'
                          : 'text-slate-200 hover:bg-slate-800/80 hover:text-white font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </span>
                      {isSavedDefault && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Adjacent Folder Tab: Historial Médico */}
          <button
            type="button"
            role="tab"
            data-testid="tab-medical-history"
            aria-selected={activeCardTab === 'medical'}
            onClick={() => {
              setIsChartMenuOpen(false);
              setActiveCardTab('medical');
            }}
            className={`h-9 px-4 rounded-t-xl rounded-b-none border-b-0 text-xs flex items-center gap-2 whitespace-nowrap transition-all duration-200 cursor-pointer ${
              activeCardTab === 'medical'
                ? `${NEON_SECONDARY_ACTIVE} -mb-[1px]`
                : NEON_SECONDARY_INACTIVE
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Historial Médico</span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeCardTab === 'medical' ? 'ring-1 ring-white/80' : ''
              }`}
              style={{ backgroundColor: medicalDotColor }}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Main Card Body */}
        <div
          data-testid="players-main-card"
          data-aura-active={isChartTabActive ? 'true' : 'false'}
          className={`relative grid grid-cols-1 lg:grid-cols-12 ${
            activeCardTab === 'load'
              ? 'gap-0 p-2 pt-[10px]'
              : 'gap-4 px-3.5 pb-3.5 pt-[17px]'
          } bg-[#0B1324] rounded-b-2xl rounded-tr-2xl border backdrop-blur-md transition-[border-color,box-shadow] duration-300 ${
            isChartTabActive
              ? chartAuraFlash
                ? 'chart-frame-aura chart-frame-aura-flash'
                : 'chart-frame-aura'
              : 'border-white/10'
          }`}
        >
          {/* Continuous 3px 4-color RACQUET Foil Ribbon clipped cleanly to the card's exact border-radius */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-b-2xl rounded-tr-2xl overflow-hidden z-10"
          >
            <div
              className={`h-[3px] w-full transition-shadow duration-300 ${
                isChartTabActive ? 'shadow-[0_0_14px_rgba(0,245,184,0.45)]' : ''
              }`}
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
          ) : activeCardTab === 'load' ? (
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
          ) : (
            <>
              <PlayersSidebarColumn
                groups={accordionGroups}
                activeMode={mode}
                activeSubTabId={subTab}
                activeMetricKey={activeMetricDef.key}
                onSelectMetric={handleSelectMetric}
                activeMetricDef={activeMetricDef}
                projection={projection}
                selectedRival={selectedRival}
                onOpenRivalPicker={focusRivalPicker}
              />

              <PlayersChartPanel
                playerId={selectedPlayer.identity.playerId}
                metricDef={activeMetricDef}
                chartMode={activeCardTab === 'split' ? 'SPLIT_DELTA' : 'MARGIN_GAUGE'}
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
                sampleAvg={seriesData.windowAvg ?? 0}
                baselineAvg={seriesData.baselineAvg ?? seriesData.windowAvg ?? 0}
                matchesInWindow={seriesData.filteredMatches.length}
                activeRivalTierLabel={activeRivalTierLabel}
                untrackedExhibitions={seriesData.untrackedExhibitions}
                onQuickSwitchMetric={(key) => handleSelectMetric('DATA_BET', 'JUEGOS_HANDICAP', key)}
                matchupFooter={matchupFooter}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
