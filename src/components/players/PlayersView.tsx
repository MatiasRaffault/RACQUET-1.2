import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronRight,
  Gauge,
  GitCompareArrows,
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
  computeDeltaPct,
  computeLineStats,
  computeMetricProjection,
  getCategoryMetricItems,
  getDefaultLineValue,
  getHeroKpis,
  getLineRange,
  getPlayerMetricSeries,
  getPlayerRankPosition,
  isDeltaSemanticallyPositive,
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
import { getPlayerMedicalProfile } from '../../engine/medicalTelemetry';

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
  const [activeCardTab, setActiveCardTab] = useState<'gauge' | 'split' | 'medical'>('gauge');
  const prevTabRef = useRef<'gauge' | 'split' | 'medical'>('gauge');
  const glitchTimerRef = useRef<number | null>(null);
  const glitchRevRef = useRef(0);
  const [medicalGlitch, setMedicalGlitch] = useState<{
    key: number;
    outgoingTab: 'gauge' | 'split' | 'medical';
  } | null>(null);

  useEffect(() => {
    const prevTab = prevTabRef.current;
    prevTabRef.current = activeCardTab;

    const crossingMedicalBoundary =
      (prevTab === 'medical') !== (activeCardTab === 'medical');

    if (!crossingMedicalBoundary) {
      return;
    }

    if (glitchTimerRef.current !== null) {
      window.clearTimeout(glitchTimerRef.current);
      glitchTimerRef.current = null;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setMedicalGlitch(null);
      return;
    }

    setMedicalGlitch({
      key: ++glitchRevRef.current,
      outgoingTab: prevTab,
    });

    glitchTimerRef.current = window.setTimeout(() => {
      setMedicalGlitch(null);
      glitchTimerRef.current = null;
    }, 560);
  }, [activeCardTab]);

  useEffect(() => {
    return () => {
      if (glitchTimerRef.current !== null) {
        window.clearTimeout(glitchTimerRef.current);
      }
    };
  }, []);
  const [rivalTierFilter, setRivalTierFilter] = useState<RivalTierId | null>(null);
  const [customLine, setCustomLine] = useState<number | null>(null);

  const rivalSelectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (initialPlayerId && tourPlayers.some((p) => p.identity.playerId === initialPlayerId)) {
      setSelectedId(initialPlayerId);
      setRivalId('');
      setH2hOnly(false);
      setRivalTierFilter(null);
      setCustomLine(null);
      return;
    }
    if (!tourPlayers.some((p) => p.identity.playerId === selectedId)) {
      setSelectedId(tourPlayers[0]?.identity.playerId ?? '');
      setRivalId('');
      setH2hOnly(false);
      setRivalTierFilter(null);
      setCustomLine(null);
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

  const activeDeltaPct = computeDeltaPct(
    seriesData.windowAvg,
    seriesData.baselineAvg,
    activeMetricDef
  );
  const activeDeltaPositive = isDeltaSemanticallyPositive(activeDeltaPct, activeMetricDef);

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

  const medicalProfile = useMemo(() => {
    if (!selectedPlayer || !heroKpis) return null;
    return getPlayerMedicalProfile(selectedPlayer, heroKpis.courtHours30d);
  }, [selectedPlayer, heroKpis]);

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

  if (!selectedPlayer || !heroKpis || !medicalProfile) {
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
      <div className="flex items-center gap-2 text-[11px] text-[#94A3B8] min-w-0">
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
        className="self-start sm:self-auto px-3 py-1 rounded-lg bg-[#121C2E] hover:bg-[#00C8FF]/15 border border-white/10 hover:border-[#00C8FF]/45 text-[11px] font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <span>{selectedRival ? 'Quitar rival' : 'Elegir rival'}</span>
        {!selectedRival && <ChevronRight className="w-3 h-3 text-[#00C8FF]" />}
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] w-full mx-auto">
      {/* Compact Header Row: Title + Tour badge + Player & Rival Selectors */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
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
              }}
              className="h-8 pl-2.5 pr-7 rounded-lg bg-[#0B1324] border border-white/15 text-[11px] font-semibold text-white focus:outline-none focus:border-[#00C8FF] cursor-pointer"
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
              className="h-8 pl-2.5 pr-7 rounded-lg bg-[#0B1324] border border-white/15 text-[11px] font-medium text-slate-200 focus:outline-none focus:border-[#00C8FF] cursor-pointer"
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
                className="h-8 w-8 rounded-lg bg-[#0B1324] border border-white/15 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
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
        activeMetricDelta={(seriesData.windowAvg ?? 0) - (seriesData.baselineAvg ?? seriesData.windowAvg ?? 0)}
        activeMetricSampleAvg={seriesData.windowAvg ?? 0}
        activeMetricBaselineAvg={seriesData.baselineAvg ?? seriesData.windowAvg ?? 0}
        activeMetricMatchesInWindow={seriesData.filteredMatches.length}
        period={period}
        medicalOwnCount={medicalProfile.ownCount}
        medicalDaysSinceLastInjury={medicalProfile.daysSinceLastAbsence}
        medicalIsCurrentlyOut={medicalProfile.isCurrentlyOut}
        medicalStatus={medicalProfile.clinicalStatus}
        isMedicalTabActive={activeCardTab === 'medical'}
        onToggleMedicalTab={() =>
          setActiveCardTab((prev) => (prev === 'medical' ? 'gauge' : 'medical'))
        }
      />

      {/* 2. Folder Tabs (Margin Gauge / Split Delta on left, Historial Médico mirror on right) */}
      <div className="mt-2.5 relative">
        <div
          className="flex items-end gap-1 relative z-20"
          role="tablist"
          aria-label="Modo de visualización"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCardTab === 'gauge'}
            onClick={() => setActiveCardTab('gauge')}
            className={`px-3.5 py-2 rounded-t-xl text-[13px] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'gauge'
                ? 'bg-[#0B1324] border-t border-x border-[#00C8FF] text-[#00C8FF] font-semibold -mb-[1px]'
                : 'bg-[#060912]/80 border-t border-x border-white/10 text-[#94A3B8] hover:text-white font-medium'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>Margin Gauge</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeCardTab === 'split'}
            onClick={() => setActiveCardTab('split')}
            className={`px-3.5 py-2 rounded-t-xl text-[13px] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'split'
                ? 'bg-[#0B1324] border-t border-x border-[#00C8FF] text-[#00C8FF] font-semibold -mb-[1px]'
                : 'bg-[#060912]/80 border-t border-x border-white/10 text-[#94A3B8] hover:text-white font-medium'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>Split Delta</span>
          </button>

          {/* Right-Corner Folder Tab: Historial Médico */}
          <button
            type="button"
            role="tab"
            aria-selected={activeCardTab === 'medical'}
            onClick={() => setActiveCardTab('medical')}
            className={`ml-auto px-4 py-2 rounded-t-xl text-[13px] flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeCardTab === 'medical'
                ? 'bg-[#0B1324] border-t border-x border-[#00C8FF] text-[#00C8FF] font-semibold -mb-[1px]'
                : 'bg-[#060912]/80 border-t border-x border-white/10 text-[#94A3B8] hover:text-white font-medium'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Historial Médico</span>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: medicalDotColor }}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Continuous 3px 4-color RACQUET Foil Ribbon */}
        <div
          className={`h-[3px] w-full relative z-10 ${
            activeCardTab === 'medical' ? 'rounded-tr-none' : 'rounded-tr-2xl'
          }`}
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(90deg, #FF6800 0%, #CBFF00 33%, #00F5B8 66%, #00C8FF 100%)',
          }}
        />

        {/* Main Card Body */}
        {(() => {
          const renderPanelContent = (tab: 'gauge' | 'split' | 'medical') =>
            tab === 'medical' ? (
              <PlayersMedicalView
                profile={medicalProfile}
                playerName={selectedPlayer.identity.officialName}
                tour={tour}
                countryCode={selectedPlayer.identity.nationality}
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
                  chartMode={tab === 'split' ? 'SPLIT_DELTA' : 'MARGIN_GAUGE'}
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
                  deltaPct={activeDeltaPct}
                  isDeltaPositive={activeDeltaPositive}
                  activeRivalTierLabel={activeRivalTierLabel}
                  matchupFooter={matchupFooter}
                />
              </>
            );

          const isGlitching = medicalGlitch !== null;

          return (
            <div
              className={`relative overflow-hidden p-3.5 bg-[#0B1324] rounded-b-2xl border border-white/10 border-t-0 backdrop-blur-md ${
                activeCardTab === 'medical' ? 'rounded-tr-none' : 'rounded-tr-2xl'
              }`}
            >
              {/* Outgoing panel glitching out with RGB horizontal slices (exact match to portrait glitch) */}
              {isGlitching && (
                <div
                  key={`med-out-${medicalGlitch.key}`}
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 p-3.5 z-10 overflow-hidden"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full podium-glitch-out-base will-change-[opacity,transform,clip-path]">
                    {renderPanelContent(medicalGlitch.outgoingTab)}
                  </div>
                  <div className="pointer-events-none absolute inset-0 p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 panel-portrait-glitch-out-slice-a will-change-[opacity,transform,clip-path]">
                    {renderPanelContent(medicalGlitch.outgoingTab)}
                  </div>
                  <div className="pointer-events-none absolute inset-0 p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 panel-portrait-glitch-out-slice-b will-change-[opacity,transform,clip-path]">
                    {renderPanelContent(medicalGlitch.outgoingTab)}
                  </div>
                </div>
              )}

              {/* Active / Incoming panel (clean normal flow when idle, no glitch for Margin Gauge <-> Split Delta) */}
              <div
                key={activeCardTab === 'medical' ? 'panel-med' : 'panel-stats'}
                className="relative z-20"
              >
                <div
                  className={`grid grid-cols-1 lg:grid-cols-12 gap-4 ${
                    isGlitching ? 'podium-glitch-in-base will-change-[opacity,transform,clip-path]' : ''
                  }`}
                >
                  {renderPanelContent(activeCardTab)}
                </div>
                {isGlitching && (
                  <React.Fragment key={`in-slices-${medicalGlitch.key}`}>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 grid grid-cols-1 lg:grid-cols-12 gap-4 panel-portrait-glitch-in-slice-a will-change-[opacity,transform,clip-path]"
                    >
                      {renderPanelContent(activeCardTab)}
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 grid grid-cols-1 lg:grid-cols-12 gap-4 panel-portrait-glitch-in-slice-b will-change-[opacity,transform,clip-path]"
                    >
                      {renderPanelContent(activeCardTab)}
                    </div>
                  </React.Fragment>
                )}
              </div>

              {/* Same razor-thin cyan / white / coral horizontal signal-tear bars as portraits */}
              {isGlitching && (
                <div
                  key={`med-scan-${medicalGlitch.key}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                >
                  <div className="podium-glitch-scan-wrap relative w-full h-full">
                    <div className="absolute left-0 right-[8%] top-[24%] h-[2px] bg-[#00F5B8] shadow-[0_0_8px_rgba(0,245,184,0.9)]" />
                    <div className="absolute left-[10%] right-0 top-[46%] h-[1.5px] bg-white/95 shadow-[0_0_6px_rgba(255,255,255,0.85)]" />
                    <div className="absolute left-[4%] right-[14%] top-[62%] h-[2px] bg-[#FF4D2E] shadow-[0_0_8px_rgba(255,77,46,0.9)]" />
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
