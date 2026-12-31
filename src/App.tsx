import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';
import type { AppRoute, FilterState } from './types/rapid';
import {
  useLiveTennisData,
  type LiveSyncStatus,
} from './services/liveTennisService';
import {
  computeRankingTop3Podium,
  sortAndFilterRankingPlayers,
} from './engine/analyticsEngine';
import { getMetricDef } from './utils/tierLabel';
import { Topbar } from './components/Topbar';
import { Sidebar } from './components/Sidebar';
import { FilterToolbar } from './components/FilterToolbar';
import { PodiumTop3 } from './components/PodiumTop3';
import {
  TopIndexFeaturedPanel,
  type TopIndexChartVariant,
} from './components/TopIndexFeaturedPanel';
import { PlayersTable } from './components/PlayersTable';
import {
  resolveFeaturedTopIndexRow,
  togglePodiumPlayerSelection,
} from './components/topIndexTheme';
import {
  CalendarView,
  HomeView,
  NewsView,
  TrendsView,
} from './components/SecondaryViews';
import { PlayersView } from './components/players/PlayersView';

const DEFAULT_FILTERS: FilterState = {
  tour: 'ATP',
  period: 'U5',
  surface: 'All',
  tier: 'TOP_100',
  tournament: 'ALL',
  metricKey: 'acesPerMatch',
  mode: 'DATA_BET',
  subTab: 'RESUMEN_BET',
  search: '',
  sortOrder: 'BEST',
};

function LiveEmptyStateCard({
  status,
  message,
  onRefresh,
}: {
  status: LiveSyncStatus;
  message: string;
  onRefresh: () => void;
}) {
  const isUnconfigured = status === 'unconfigured';
  const isError = status === 'error';
  const isSyncing = status === 'syncing';

  return (
    <div
      data-testid="live-empty-state"
      className="rounded-2xl border border-white/[0.08] bg-[#0B1220] px-6 py-12 text-center flex flex-col items-center gap-3"
    >
      <div
        className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${
          isUnconfigured
            ? 'bg-[#F59E0B]/10 border-[#F59E0B]/35 text-[#FBBF24]'
            : isError
            ? 'bg-[#F43F5E]/10 border-[#F43F5E]/35 text-[#FB7185]'
            : 'bg-[#0EA5E9]/10 border-[#0EA5E9]/35 text-[#38BDF8]'
        }`}
      >
        {isSyncing ? (
          <RefreshCw className="w-6 h-6 animate-spin" aria-hidden="true" />
        ) : (
          <WifiOff className="w-6 h-6" aria-hidden="true" />
        )}
      </div>

      <h2 className="text-base font-bold text-white tracking-tight">
        {isSyncing
          ? 'Conectando con TennisStats...'
          : isError
          ? 'Error al conectar con TennisStats'
          : 'Sin datos disponibles desde TennisStats'}
      </h2>

      <p
        className={`max-w-lg text-xs leading-relaxed ${
          isError ? 'text-[#FDA4AF] font-medium' : 'text-[#94A3B8]'
        }`}
      >
        {message}
      </p>

      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isSyncing}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#00F5B8] text-[#060912] text-xs font-bold hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isSyncing ? 'Sincronizando...' : 'Reintentar conexión'}</span>
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const liveData = useLiveTennisData();
  const activePlayers = liveData.players;
  const activeNews = liveData.news;
  const activeFeaturedMatches = liveData.featuredMatches;
  const activeTournaments = liveData.tournaments;

  const [activeRoute, setActiveRoute] = useState<AppRoute>('topIndex');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [selectedPodiumPlayerId, setSelectedPodiumPlayerId] = useState<string | null>(null);
  const [tablePage, setTablePage] = useState<number>(1);
  const TABLE_PAGE_SIZE = 50;

  useEffect(() => {
    if (liveData.apiConnected && liveData.players.length > 0) {
      liveData.ensureTourStatsLoaded(filters.tour);
    }
  }, [filters.tour, liveData.apiConnected, liveData.players.length > 0, liveData.ensureTourStatsLoaded]);
  const [topIndexChartVariant, setTopIndexChartVariant] = useState<TopIndexChartVariant>('spline');
  const [propsSelectedPlayerId, setPropsSelectedPlayerId] = useState<string | null>(null);
  const [propsInitialTab, setPropsInitialTab] = useState<'gauge' | 'medical' | 'load' | 'dna'>('gauge');
  const [propsNavNonce, setPropsNavNonce] = useState<number>(0);
  const [playersSearch, setPlayersSearch] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleFilterChange = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      tour: prev.tour,
      search: '',
    }));
    setExpandedPlayerId(null);
    setSelectedPodiumPlayerId(null);
  };

  const handleTourChange = (tour: 'ATP' | 'WTA') => {
    setFilters((prev) => ({ ...prev, tour, tournament: 'ALL' }));
    setExpandedPlayerId(null);
    setSelectedPodiumPlayerId(null);
  };

  // Recompute rankings reactively whenever live players or filters update
  const unfilteredSearchRows = useMemo(
    () => sortAndFilterRankingPlayers(activePlayers, { ...filters, search: '' }),
    [
      activePlayers,
      filters.tour,
      filters.period,
      filters.surface,
      filters.tier,
      filters.tournament,
      filters.metricKey,
      filters.mode,
      filters.subTab,
      filters.sortOrder,
    ]
  );

  const rows = useMemo(
    () => sortAndFilterRankingPlayers(activePlayers, filters),
    [activePlayers, filters]
  );

  // Reset table pagination when core filters/sorting change
  useEffect(() => {
    setTablePage(1);
  }, [
    filters.tour,
    filters.period,
    filters.surface,
    filters.tier,
    filters.tournament,
    filters.search,
    filters.metricKey,
    filters.mode,
    filters.subTab,
    filters.sortOrder,
  ]);

  // Ensure real /player-stats and match history (✓/✕ streaks + Δ) load automatically for ALL 50 players on the active page
  const visiblePageIdsKey = useMemo(() => {
    const start = (tablePage - 1) * TABLE_PAGE_SIZE;
    return rows
      .slice(start, start + TABLE_PAGE_SIZE)
      .map((r) => r.player.playerId)
      .join(',');
  }, [rows, tablePage]);

  useEffect(() => {
    if (!liveData.apiConnected || !visiblePageIdsKey) return;
    const ids = visiblePageIdsKey.split(',').filter(Boolean);
    liveData.ensureVisibleStatsLoaded(filters.tour, ids);
    liveData.ensureVisibleHistoryLoaded(filters.tour, ids);
  }, [
    filters.tour,
    liveData.apiConnected,
    visiblePageIdsKey,
    liveData.ensureVisibleStatsLoaded,
    liveData.ensureVisibleHistoryLoaded,
  ]);

  const podium = useMemo(() => computeRankingTop3Podium(unfilteredSearchRows), [unfilteredSearchRows]);
  const fallbackFormRows = useMemo(() => {
    if (podium.length > 0) return [];
    const pool = rows.length > 0 ? rows : unfilteredSearchRows;
    return [...pool]
      .filter((r) => r.player.formPointsLast12 != null)
      .sort((a, b) => (b.player.formPointsLast12 ?? -1) - (a.player.formPointsLast12 ?? -1))
      .slice(0, 3);
  }, [podium, rows, unfilteredSearchRows]);
  const activeMetricDef = useMemo(() => getMetricDef(filters.metricKey), [filters.metricKey]);
  const featuredTopIndexRow = useMemo(
    () =>
      resolveFeaturedTopIndexRow(
        podium,
        rows,
        unfilteredSearchRows,
        selectedPodiumPlayerId
      ),
    [podium, rows, unfilteredSearchRows, selectedPodiumPlayerId]
  );
  const top100MetricAvg = useMemo(() => {
    const valid = rows
      .map((r) => r.activeMetricValue)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (valid.length === 0) return null;
    return valid.reduce((sum, v) => sum + v, 0) / valid.length;
  }, [rows]);

  const handleToggleExpandRow = (playerId: string) => {
    setExpandedPlayerId((prev) => {
      const next = prev === playerId ? null : playerId;
      if (next) void liveData.enrichPlayer(next);
      return next;
    });
  };

  const handleSelectPodiumPlayer = (playerId: string) => {
    if (podium.length === 0) {
      handleOpenPropsForPlayer(playerId);
      return;
    }
    setSelectedPodiumPlayerId((prev) => togglePodiumPlayerSelection(prev, playerId));
  };

  const handleOpenPropsForPlayer = (playerId?: string) => {
    if (playerId) {
      setPropsSelectedPlayerId(playerId);
      void liveData.enrichPlayer(playerId);
    }
    setPropsInitialTab('gauge');
    setPropsNavNonce((n) => n + 1);
    setActiveRoute('playerProps');
  };

  const handleOpenDnaForPlayer = (playerId: string) => {
    setPropsSelectedPlayerId(playerId);
    void liveData.enrichPlayer(playerId);
    setPropsInitialTab('dna');
    setPropsNavNonce((n) => n + 1);
    setActiveRoute('playerProps');
  };

  const handleOpenTournamentInIndex = (tournamentId: string) => {
    setFilters((prev) => ({
      ...prev,
      tournament: tournamentId,
      tier: 'ALL',
      period: 'ALL',
    }));
    setActiveRoute('topIndex');
  };

  const handleOpenPlayerInIndex = (playerId: string) => {
    setSelectedPodiumPlayerId(null);
    setExpandedPlayerId(playerId);
    setActiveRoute('topIndex');
  };

  return (
    <div className="min-h-screen bg-[#050A14] text-[#F8FAFC] flex flex-col">
      {/* Global Topbar — strictly no nav links */}
      <Topbar
        tour={filters.tour}
        onTourChange={handleTourChange}
        mode={activeRoute === 'playerProps' ? 'players' : 'topIndex'}
        players={activePlayers}
        search={activeRoute === 'playerProps' ? playersSearch : filters.search}
        onSearchChange={(val) => {
          if (activeRoute === 'playerProps') {
            setPlayersSearch(val);
            return;
          }
          handleFilterChange({ search: val });
          if (val.trim().length > 0 && activeRoute !== 'topIndex') {
            setActiveRoute('topIndex');
          }
        }}
        onSelectPlayer={(player) => {
          if (player.identity.tour !== filters.tour) {
            setFilters((prev) => ({
              ...prev,
              tour: player.identity.tour,
              tournament: 'ALL',
            }));
          }
          setPropsSelectedPlayerId(player.identity.playerId);
          void liveData.enrichPlayer(player.identity.playerId);
          setPlayersSearch('');
          setActiveRoute('playerProps');
        }}
        notifications={activeNews}
        onOpenNews={() => setActiveRoute('news')}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onLogoClick={() => setActiveRoute('topIndex')}
        liveStatus={liveData.status}
        sourceMode={liveData.sourceMode}
        secondsAgoLabel={liveData.secondsAgoLabel}
        lastUpdatedTimeLabel={liveData.lastUpdatedTimeLabel}
        apiWarningKind={liveData.apiWarningKind}
        liveStatusMessage={liveData.statusMessage}
        onRefreshLive={() => void liveData.refreshNow()}
      />

      {/* Full-width main workspace (NO right-side filter rail) */}
      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeRoute={activeRoute}
          onSelectRoute={setActiveRoute}
          tour={filters.tour}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className={`flex-1 min-w-0 overflow-x-hidden ${activeRoute === 'topIndex' ? 'py-2.5 lg:py-3' : activeRoute === 'playerProps' ? 'px-4 py-2.5 lg:px-5 lg:py-3' : 'p-4 lg:p-6'}`}>
          {/* Live TennisStats Status Panel (strict live mode: green connected or exact red error) */}
          <div className="max-w-[1380px] mx-auto px-5 mb-2.5">
            {liveData.status === 'error' || liveData.lastError ? (
              <div
                role="alert"
                data-testid="tennisstats-status-panel"
                className="px-4 py-3 rounded-xl border border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FECDD3] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs leading-snug min-w-0">
                    <div className="font-bold text-[#FFE4E6]">
                      Error al conectar con TennisStats (sin datos de respaldo)
                    </div>
                    <div className="mt-0.5 text-[#FECDD3] break-words">
                      {liveData.lastError ?? liveData.statusMessage}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void liveData.refreshNow()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F43F5E] text-white text-[11px] font-bold hover:brightness-110 transition shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reintentar</span>
                </button>
              </div>
            ) : liveData.apiConnected ? (
              <div
                data-testid="tennisstats-status-panel"
                className="px-4 py-2.5 rounded-xl border border-[#00F5B8]/35 bg-[#00F5B8]/[0.07] text-xs flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
              >
                <div className="flex flex-wrap items-center gap-2 text-[#00F5B8] font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Conectado a TennisStats</span>
                  <span className="text-[#CBD5E1] font-normal tabular-nums">
                    · {liveData.matchCount} partidos ({liveData.liveMatchCount ?? 0} en vivo) · {liveData.tournamentCount ?? activeTournaments.length} torneos · {liveData.lastUpdatedTimeLabel}
                  </span>
                  {liveData.statsBatchProgress && liveData.statsBatchProgress.total > 0 && (
                    <span
                      data-testid="stats-batch-progress"
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10.5px] font-mono tabular-nums ${
                        liveData.statsBatchProgress.isLoading
                          ? 'bg-[#0EA5E9]/15 border-[#0EA5E9]/40 text-[#7DD3FC]'
                          : 'bg-[#00F5B8]/10 border-[#00F5B8]/30 text-[#00F5B8]'
                      }`}
                    >
                      {liveData.statsBatchProgress.isLoading && (
                        <RefreshCw className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
                      )}
                      {liveData.statsBatchProgress.isLoading
                        ? `Cargando stats: ${liveData.statsBatchProgress.completed}/${liveData.statsBatchProgress.total}`
                        : `Stats L12: ${liveData.statsBatchProgress.completed}/${liveData.statsBatchProgress.total}`}
                    </span>
                  )}
                  {liveData.historyBatchProgress && liveData.historyBatchProgress.total > 0 && (
                    <span
                      data-testid="history-batch-progress"
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10.5px] font-mono tabular-nums ${
                        liveData.historyBatchProgress.isLoading
                          ? 'bg-[#0EA5E9]/15 border-[#0EA5E9]/40 text-[#7DD3FC]'
                          : 'bg-[#00F5B8]/10 border-[#00F5B8]/30 text-[#00F5B8]'
                      }`}
                    >
                      {liveData.historyBatchProgress.isLoading && (
                        <RefreshCw className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
                      )}
                      {`Rachas: ${liveData.historyBatchProgress.completed}/${liveData.historyBatchProgress.total}`}
                    </span>
                  )}
                </div>
                {liveData.spotlightPlayer && (
                  <div
                    data-testid="spotlight-player-strip"
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#E2E8F0]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenPropsForPlayer(
                          `TS:ATP:${liveData.spotlightPlayer!.id}`
                        )
                      }
                      className="font-bold text-white hover:text-[#00F5B8] transition-colors cursor-pointer"
                    >
                      {liveData.spotlightPlayer.playerName} (ID {liveData.spotlightPlayer.id})
                    </button>
                    {liveData.spotlightPlayer.currentRank !== null && (
                      <span className="font-mono text-[#00F5B8]">
                        #{liveData.spotlightPlayer.currentRank}
                      </span>
                    )}
                    {liveData.spotlightPlayer.careerHighestRank !== null && (
                      <span className="text-[#94A3B8]">
                        Mejor: #{liveData.spotlightPlayer.careerHighestRank}
                      </span>
                    )}
                    {liveData.spotlightPlayer.country && (
                      <span className="text-[#CBD5E1]">{liveData.spotlightPlayer.country}</span>
                    )}
                    {liveData.spotlightPlayer.height && liveData.spotlightPlayer.weight && (
                      <span className="font-mono text-[#94A3B8]">
                        {liveData.spotlightPlayer.height} m · {Math.round(Number(liveData.spotlightPlayer.weight))} kg
                      </span>
                    )}
                    {liveData.spotlightPlayer.mainHand && (
                      <span className="text-[#94A3B8]">
                        {liveData.spotlightPlayer.mainHand}
                        {liveData.spotlightPlayer.backhand ? ` / ${liveData.spotlightPlayer.backhand}` : ''}
                      </span>
                    )}
                    {liveData.spotlightPlayer.prizeTotal !== null && (
                      <span className="font-mono text-[#CBD5E1]">
                        ${liveData.spotlightPlayer.prizeTotal.toLocaleString('en-US')}
                      </span>
                    )}
                    {liveData.spotlightStats?.All?.metrics.dominanceRatio != null && (
                      <span className="font-mono text-[#38BDF8]">
                        DR {liveData.spotlightStats.All.metrics.dominanceRatio.toFixed(2)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div
                data-testid="tennisstats-status-panel"
                className="px-4 py-2 rounded-xl border border-[#0EA5E9]/35 bg-[#0EA5E9]/[0.07] text-xs text-[#BAE6FD] flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>Conectando con TennisStats...</span>
              </div>
            )}
          </div>
          {activeRoute === 'topIndex' && (
            <div className="max-w-[1380px] w-full mx-auto px-5 space-y-3">
              {/* Module 3: Unified Horizontal Toolbar */}
              <FilterToolbar
                filters={filters}
                tournaments={activeTournaments}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
              />

              {activePlayers.length === 0 ? (
                <LiveEmptyStateCard
                  status={liveData.status}
                  message={liveData.statusMessage}
                  onRefresh={() => void liveData.refreshNow()}
                />
              ) : (
                <>
                  {/* Module 4: Full-Width Top 3 Obsidian Neon Hero Podium */}
                  <PodiumTop3
                    podium={podium}
                    metricDef={activeMetricDef}
                    filters={filters}
                    selectedPlayerId={featuredTopIndexRow?.player.playerId ?? null}
                    onSelectPlayer={handleSelectPodiumPlayer}
                    fallbackFormRows={fallbackFormRows}
                    localFeedNotice={
                      liveData.status === 'local'
                        ? (liveData.playerStatsCount ?? 0) > 0
                          ? `La métrica "${activeMetricDef.label}" no está incluida en playerStats (last12). Probá SPW, RPW, % Hold, % Break, DR, Aces, DF, BP Salv.% o BP Conv.%. Mostrando Top 3 por Forma U12.`
                          : `${liveData.matchCount} partidos (${liveData.liveMatchCount ?? 0} en vivo) en ${liveData.tournamentCount ?? activeTournaments.length} torneos. El snapshot actual aún no contiene playerStats (/player-stats last12), así que mostramos el Top 3 real por Forma U12.`
                        : undefined
                    }
                  />

                  {/* Module 4.5: OPCIÓN 3 Featured Analytical Panel */}
                  {featuredTopIndexRow && podium.length > 0 && (
                    <div key={featuredTopIndexRow.player.playerId} className="top-index-panel-enter">
                      <TopIndexFeaturedPanel
                        row={featuredTopIndexRow}
                        metricDef={activeMetricDef}
                        filters={filters}
                        top100Avg={top100MetricAvg}
                        compareCandidates={rows.length > 0 ? rows : unfilteredSearchRows}
                        chartVariant={topIndexChartVariant}
                        onChartVariantChange={setTopIndexChartVariant}
                        onPeriodChange={(period) => handleFilterChange({ period })}
                        onOpenPropsForPlayer={handleOpenPropsForPlayer}
                        onOpenDnaForPlayer={handleOpenDnaForPlayer}
                        allPlayers={activePlayers}
                      />
                    </div>
                  )}

                  {/* Module 5: High-Density Players Table */}
                  <div id="top-index-table-anchor">
                    <PlayersTable
                      rows={rows}
                      filters={filters}
                      expandedPlayerId={expandedPlayerId}
                      onToggleExpandRow={handleToggleExpandRow}
                      onFilterChange={handleFilterChange}
                      onOpenPropsForPlayer={handleOpenPropsForPlayer}
                      onOpenDnaForPlayer={handleOpenDnaForPlayer}
                      chartVariant={topIndexChartVariant}
                      onChartVariantChange={setTopIndexChartVariant}
                      allPlayers={activePlayers}
                      hideAccordionTopPair={
                        featuredTopIndexRow !== null &&
                        expandedPlayerId === featuredTopIndexRow.player.playerId
                      }
                      currentPage={tablePage}
                      pageSize={TABLE_PAGE_SIZE}
                      onPageChange={(nextPage) => {
                        setTablePage(nextPage);
                        setExpandedPlayerId(null);
                        const anchor = document.getElementById('top-index-table-anchor');
                        anchor?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {activeRoute === 'home' && (
            <HomeView
              tour={filters.tour}
              rows={rows}
              featuredMatches={activeFeaturedMatches}
              onGoTopIndex={() => setActiveRoute('topIndex')}
              onGoProps={handleOpenPropsForPlayer}
            />
          )}

          {activeRoute === 'trends' && (
            <TrendsView
              tour={filters.tour}
              rows={rows}
              onOpenInTopIndex={handleOpenPlayerInIndex}
            />
          )}

          {activeRoute === 'playerProps' && (
            activePlayers.length === 0 ? (
              <div className="max-w-[1380px] mx-auto pt-4">
                <LiveEmptyStateCard
                  status={liveData.status}
                  message={liveData.statusMessage}
                  onRefresh={() => void liveData.refreshNow()}
                />
              </div>
            ) : (
              <PlayersView
                tour={filters.tour}
                players={activePlayers}
                initialPlayerId={propsSelectedPlayerId}
                initialTab={propsInitialTab}
                navNonce={propsNavNonce}
                featuredMatches={activeFeaturedMatches}
                onEnrichPlayer={liveData.enrichPlayer}
                getPlayerRawJson={liveData.getPlayerRawJson}
                historyLoadingIds={liveData.historyLoadingIds}
              />
            )
          )}

          {activeRoute === 'calendar' && (
            <CalendarView
              tour={filters.tour}
              tournaments={activeTournaments}
              onOpenTournamentInIndex={handleOpenTournamentInIndex}
            />
          )}

          {activeRoute === 'news' && (
            <NewsView tour={filters.tour} items={activeNews} />
          )}
        </main>
      </div>
    </div>
  );
}
