import { useMemo, useState } from 'react';
import type { AppRoute, FilterState } from './types/rapid';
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

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('topIndex');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [selectedPodiumPlayerId, setSelectedPodiumPlayerId] = useState<string | null>(null);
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
    setExpandedPlayerId((prev) => (prev === playerId ? null : playerId));
  };

  const handleSelectPodiumPlayer = (playerId: string) => {
    setSelectedPodiumPlayerId((prev) => togglePodiumPlayerSelection(prev, playerId));
  };

  const handleOpenPropsForPlayer = (playerId?: string) => {
    if (playerId) setPropsSelectedPlayerId(playerId);
    setPropsInitialTab('gauge');
    setPropsNavNonce((n) => n + 1);
    setActiveRoute('playerProps');
  };

  const handleOpenDnaForPlayer = (playerId: string) => {
    setPropsSelectedPlayerId(playerId);
    setPropsInitialTab('dna');
    setPropsNavNonce((n) => n + 1);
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
        players={ALL_PLAYERS}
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
          setPlayersSearch('');
          setActiveRoute('playerProps');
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

        <main className={`flex-1 min-w-0 overflow-x-hidden ${activeRoute === 'topIndex' ? 'py-2.5 lg:py-3' : activeRoute === 'playerProps' ? 'px-4 py-2.5 lg:px-5 lg:py-3' : 'p-4 lg:p-6'}`}>
          {activeRoute === 'topIndex' && (
            <div className="max-w-[1380px] w-full mx-auto px-5 space-y-3">
              {/* Module 3: Unified Horizontal Toolbar */}
              <FilterToolbar
                filters={filters}
                tournaments={TOURNAMENTS}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
              />

              {/* Module 4: Full-Width Top 3 Obsidian Neon Hero Podium */}
              <PodiumTop3
                podium={podium}
                metricDef={activeMetricDef}
                filters={filters}
                selectedPlayerId={featuredTopIndexRow?.player.playerId ?? null}
                onSelectPlayer={handleSelectPodiumPlayer}
              />

              {/* Module 4.5: OPCIÓN 3 Featured Analytical Panel (only mounted when a podium card is selected) */}
              {featuredTopIndexRow && (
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
                  hideAccordionTopPair={
                    featuredTopIndexRow !== null &&
                    expandedPlayerId === featuredTopIndexRow.player.playerId
                  }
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
              initialTab={propsInitialTab}
              navNonce={propsNavNonce}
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
