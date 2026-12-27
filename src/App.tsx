import { useMemo, useState } from 'react';
import type { AppRoute, FilterState, PlayerRecord } from './types/rapid';
import {
  ALL_PLAYERS,
  CONTEXT_NEWS,
  FEATURED_MATCHES_TODAY,
  TOURNAMENTS,
} from './data/seedData';
import {
  computeRankingTop3Podium,
  sortAndFilterRankingPlayers,
} from './engine/analyticsEngine';
import { formatRankingMetricValue } from './engine/metricsCatalog';
import { getMetricDef, getTierMaxRankLabel } from './utils/tierLabel';
import { Topbar } from './components/Topbar';
import { Sidebar } from './components/Sidebar';
import { FilterToolbar } from './components/FilterToolbar';
import { PodiumTop3 } from './components/PodiumTop3';
import { PlayersTable } from './components/PlayersTable';
import { TopIndexPlayerSearch } from './components/TopIndexPlayerSearch';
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

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('topIndex');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [propsSelectedPlayerId, setPropsSelectedPlayerId] = useState<string | null>(null);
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
  };

  const handleTourChange = (tour: 'ATP' | 'WTA') => {
    setFilters((prev) => ({ ...prev, tour, tournament: 'ALL' }));
    setExpandedPlayerId(null);
  };

  // Keep Top 3 Podium stable across the active tour/period/surface/tier/metric while searching
  const unfilteredSearchRows = useMemo(
    () => sortAndFilterRankingPlayers(ALL_PLAYERS, { ...filters, search: '' }),
    [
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
    () => sortAndFilterRankingPlayers(ALL_PLAYERS, filters),
    [filters]
  );

  const podium = useMemo(() => computeRankingTop3Podium(unfilteredSearchRows), [unfilteredSearchRows]);
  const activeMetricDef = useMemo(() => getMetricDef(filters.metricKey), [filters.metricKey]);

  const handleToggleExpandRow = (playerId: string) => {
    setExpandedPlayerId((prev) => (prev === playerId ? null : playerId));
  };

  const handleSelectPodiumPlayer = (playerId: string) => {
    setExpandedPlayerId(playerId);
    const el = document.getElementById('top-index-table-anchor');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectSearchedPlayer = (player: PlayerRecord) => {
    const rank = player.identity.latestRank;
    const tierMax =
      filters.tier === 'TOP_10'
        ? 10
        : filters.tier === 'TOP_20'
        ? 20
        : filters.tier === 'TOP_50'
        ? 50
        : filters.tier === 'TOP_100'
        ? 100
        : Number.POSITIVE_INFINITY;
    const targetTier =
      rank > 100
        ? 'ALL'
        : rank > tierMax
        ? 'TOP_100'
        : filters.tier;
    setFilters((prev) => ({
      ...prev,
      tour: player.identity.tour,
      tier: rank > tierMax ? targetTier : prev.tier,
      tournament: player.identity.tour !== prev.tour ? 'ALL' : prev.tournament,
      search: player.identity.officialName,
    }));
    setExpandedPlayerId(player.identity.playerId);
    setActiveRoute('topIndex');
    requestAnimationFrame(() => {
      document
        .getElementById('top-index-table-anchor')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleOpenPropsForPlayer = (playerId?: string) => {
    if (playerId) setPropsSelectedPlayerId(playerId);
    setActiveRoute('playerProps');
  };

  const handleOpenTournamentInIndex = (tournamentId: string) => {
    setFilters((prev) => ({
      ...prev,
      tournament: tournamentId,
      period: 'ALL',
    }));
    setActiveRoute('topIndex');
  };

  const handleOpenPlayerInIndex = (playerId: string) => {
    setExpandedPlayerId(playerId);
    setActiveRoute('topIndex');
  };

  return (
    <div className="min-h-screen bg-[#060912] text-[#F8FAFC] flex flex-col">
      {/* Global Topbar — strictly no nav links */}
      <Topbar
        tour={filters.tour}
        onTourChange={handleTourChange}
        search={filters.search}
        onSearchChange={(search) => {
          handleFilterChange({ search });
          if (search.trim().length > 0 && activeRoute !== 'topIndex') {
            setActiveRoute('topIndex');
          }
        }}
        notifications={CONTEXT_NEWS}
        onOpenNews={() => setActiveRoute('news')}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onLogoClick={() => setActiveRoute('topIndex')}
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

        <main className={`flex-1 min-w-0 overflow-x-hidden ${activeRoute === 'topIndex' ? 'py-4 lg:py-5' : activeRoute === 'playerProps' ? 'px-4 py-2.5 lg:px-5 lg:py-3' : 'p-4 lg:p-6'}`}>
          {activeRoute === 'topIndex' && (
            <div className="max-w-[1380px] w-full mx-auto px-5 space-y-3.5">
              {/* Top Index Header + Dedicated Player Search */}
              <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold tracking-tight text-white leading-none">
                      Top Index
                    </h1>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#00F5B8]/15 border border-[#00F5B8]/35 text-[13px] font-bold text-[#00F5B8] font-mono tabular-nums whitespace-nowrap">
                      {filters.tour} · {getTierMaxRankLabel(filters.tier)}
                    </span>
                    {filters.sortOrder === 'WORST' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FF4D4D]/15 border border-[#FF4D4D]/40 text-xs font-semibold text-[#FF6B6B] whitespace-nowrap">
                        Peores primero
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#94A3B8]">
                    Rankings, estadísticas clave y métricas avanzadas de todos los jugadores{' '}
                    {filters.tour}, con análisis por superficie, torneo y período.
                  </p>
                </div>

                <TopIndexPlayerSearch
                  value={filters.search}
                  tour={filters.tour}
                  allPlayers={ALL_PLAYERS}
                  activeRows={unfilteredSearchRows}
                  activeMetricShortLabel={activeMetricDef.shortLabel}
                  formatMetric={(val) =>
                    formatRankingMetricValue(val, activeMetricDef.format, filters.mode)
                  }
                  onChange={(search) => handleFilterChange({ search })}
                  onSelectPlayer={handleSelectSearchedPlayer}
                />
              </header>

              {/* Module 3: Unified Horizontal Toolbar */}
              <FilterToolbar
                filters={filters}
                tournaments={TOURNAMENTS}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
              />

              {/* Module 4: Full-Width Top 3 Broadcast Podium */}
              <PodiumTop3
                podium={podium}
                metricDef={activeMetricDef}
                filters={filters}
                onSelectPlayer={handleSelectPodiumPlayer}
              />

              {/* Module 5: High-Density Players Table */}
              <div id="top-index-table-anchor">
                <PlayersTable
                  rows={rows}
                  filters={filters}
                  expandedPlayerId={expandedPlayerId}
                  onToggleExpandRow={handleToggleExpandRow}
                  onFilterChange={handleFilterChange}
                  onOpenPropsForPlayer={handleOpenPropsForPlayer}
                />
              </div>
            </div>
          )}

          {activeRoute === 'home' && (
            <HomeView
              tour={filters.tour}
              rows={rows}
              featuredMatches={FEATURED_MATCHES_TODAY}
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
            <PlayersView
              tour={filters.tour}
              players={ALL_PLAYERS}
              initialPlayerId={propsSelectedPlayerId}
              featuredMatches={FEATURED_MATCHES_TODAY}
            />
          )}

          {activeRoute === 'calendar' && (
            <CalendarView
              tour={filters.tour}
              tournaments={TOURNAMENTS}
              onOpenTournamentInIndex={handleOpenTournamentInIndex}
            />
          )}

          {activeRoute === 'news' && (
            <NewsView tour={filters.tour} items={CONTEXT_NEWS} />
          )}
        </main>
      </div>
    </div>
  );
}
