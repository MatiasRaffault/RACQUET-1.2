import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChevronRight, Menu, RefreshCw, Search, UserCheck, X } from 'lucide-react';
import type { ContextNewsItem, PlayerRecord, RapidTour } from '../types/rapid';
import type { DataSourceMode, LiveSyncStatus } from '../services/liveTennisService';
import { CountryFlag } from './CountryFlag';

interface TopbarProps {
  tour: RapidTour;
  onTourChange: (tour: RapidTour) => void;
  search: string;
  onSearchChange: (val: string) => void;
  mode?: 'topIndex' | 'players';
  players?: PlayerRecord[];
  onSelectPlayer?: (player: PlayerRecord) => void;
  notifications: ContextNewsItem[];
  onOpenNews: () => void;
  onToggleMobileMenu: () => void;
  onLogoClick: () => void;
  liveStatus?: LiveSyncStatus;
  sourceMode?: DataSourceMode;
  secondsAgoLabel?: string;
  lastUpdatedTimeLabel?: string;
  apiWarningKind?: 'cors' | 'unconfigured' | 'http' | null;
  liveStatusMessage?: string;
  onRefreshLive?: () => void;
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Exact RACQUET 4-stripe diagonal brand mark */
export const RacquetLogo: React.FC = () => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <svg
      width="32"
      height="20"
      viewBox="0 0 36 22"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M5 20L11 2H15.5L9.5 20H5Z" fill="#FF6800" />
      <path d="M12.5 20L18.5 2H23L17 20H12.5Z" fill="#CBFF00" />
      <path d="M20 20L26 2H30.5L24.5 20H20Z" fill="#00F5B8" />
      <path d="M27.5 20L33.5 2H36L30 20H27.5Z" fill="#008BFF" />
    </svg>
    <span className="text-[20px] font-bold tracking-tight text-white lowercase leading-none">
      racquet
    </span>
  </span>
);

export const Topbar: React.FC<TopbarProps> = ({
  tour,
  onTourChange,
  search,
  onSearchChange,
  mode = 'topIndex',
  players = [],
  onSelectPlayer,
  notifications,
  onOpenNews,
  onToggleMobileMenu,
  onLogoClick,
  liveStatus = 'unconfigured',
  sourceMode = 'none',
  secondsAgoLabel = '—',
  lastUpdatedTimeLabel = '—',
  apiWarningKind = null,
  liveStatusMessage = 'Fuente real no configurada (requiere API Key)',
  onRefreshLive,
}) => {
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const isPlayersMode = mode === 'players';

  const playerResults = useMemo(() => {
    if (!isPlayersMode) return [];
    const q = normalizeQuery(search);
    if (!q) {
      return players
        .filter((p) => p.identity.tour === tour)
        .sort((a, b) => a.identity.latestRank - b.identity.latestRank)
        .slice(0, 8);
    }
    return players
      .map((p) => {
        const full = normalizeQuery(p.identity.officialName);
        const short = normalizeQuery(p.identity.shortName);
        const country = normalizeQuery(p.identity.nationality);
        const matches = full.includes(q) || short.includes(q) || country === q;
        if (!matches) return null;
        const sameTourScore = p.identity.tour === tour ? 0 : 1000;
        const startsScore =
          full.startsWith(q) || short.startsWith(q) ? 0 : 100;
        return {
          player: p,
          score: sameTourScore + startsScore + p.identity.latestRank * 0.1,
        };
      })
      .filter((item): item is { player: PlayerRecord; score: number } => item !== null)
      .sort((a, b) => a.score - b.score)
      .slice(0, 8)
      .map((item) => item.player);
  }, [isPlayersMode, players, search, tour]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [search, tour, mode]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handlePickPlayer = (player: PlayerRecord) => {
    onSelectPlayer?.(player);
    setSearchOpen(false);
  };

  const showPlayersDropdown = isPlayersMode && searchOpen;

  const relevantAlerts = notifications
    .filter((n) => n.tour === tour || n.tour === 'BOTH')
    .slice(0, 4);

  return (
    <header className="sticky top-0 z-40 h-14 w-full border-b border-white/[0.08] bg-[#060912]/90 backdrop-blur-md">
      <div className="h-full px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile Menu + Brand Mark (STRICT: no nav links in Topbar) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Abrir menú de navegación"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onLogoClick}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008BFF] rounded-md"
            aria-label="Ir a RACQUET Top Index"
          >
            <RacquetLogo />
          </button>
        </div>

        {/* Center-Right: Context-Aware Search (Top Index filter vs Players switcher) */}
        <div ref={searchRef} className="flex-1 max-w-sm ml-auto mr-1 sm:mr-2 hidden sm:block relative">
          <label htmlFor="global-search-input" className="sr-only">
            {isPlayersMode
              ? `Buscar jugador para abrir en Players`
              : `Buscar jugadores o torneos ${tour}`}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="global-search-input"
              type="text"
              value={search}
              autoComplete="off"
              aria-expanded={isPlayersMode ? showPlayersDropdown : undefined}
              aria-controls={isPlayersMode ? 'topbar-players-results' : undefined}
              onFocus={() => {
                if (isPlayersMode) setSearchOpen(true);
              }}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (isPlayersMode) setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (!isPlayersMode) return;
                if (e.key === 'Escape') {
                  setSearchOpen(false);
                  return;
                }
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSearchOpen(true);
                  setHighlightedIdx((prev) =>
                    playerResults.length === 0 ? 0 : (prev + 1) % playerResults.length
                  );
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSearchOpen(true);
                  setHighlightedIdx((prev) =>
                    playerResults.length === 0
                      ? 0
                      : (prev - 1 + playerResults.length) % playerResults.length
                  );
                  return;
                }
                if (e.key === 'Enter' && playerResults.length > 0) {
                  e.preventDefault();
                  const picked = playerResults[highlightedIdx] ?? playerResults[0];
                  handlePickPlayer(picked);
                }
              }}
              placeholder={
                isPlayersMode
                  ? `Buscar jugador para Players...`
                  : `Buscar jugadores o torneos ${tour}...`
              }
              className="w-full h-8 pl-9 pr-7 rounded-lg bg-[#0B1120] border border-white/[0.08] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#008BFF]/70 focus:ring-1 focus:ring-[#008BFF]/40 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  if (isPlayersMode) setSearchOpen(true);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-white cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {showPlayersDropdown && (
            <div
              id="topbar-players-results"
              role="listbox"
              aria-label="Resultados de jugadores para Players"
              className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-[#0B1220]/98 border border-slate-700/90 shadow-[0_18px_44px_rgba(2,6,23,0.92)] backdrop-blur-md p-1.5 z-50"
            >
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>{search.trim() ? 'Jugadores encontrados' : `Top ${tour} · acceso rápido`}</span>
                <span className="font-mono text-[10px] text-slate-500">Players</span>
              </div>

              {playerResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400">
                  Sin jugadores para «{search}».
                </div>
              ) : (
                <div className="space-y-0.5 max-h-[300px] overflow-y-auto">
                  {playerResults.map((p, idx) => {
                    const isHighlighted = idx === highlightedIdx;
                    return (
                      <button
                        key={p.identity.playerId}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePickPlayer(p);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                          isHighlighted
                            ? 'bg-sky-500/20 text-white border border-sky-400/50'
                            : 'text-slate-200 hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-bold text-slate-400 tabular-nums w-7 shrink-0">
                            {p.identity.latestRank >= 999 ? 'S/R' : `#${p.identity.latestRank}`}
                          </span>
                          <CountryFlag
                            code={p.identity.nationality}
                            className="w-4 h-3 rounded-[2px] shrink-0 overflow-hidden inline-block"
                          />
                          <span className="text-[12.5px] font-semibold truncate">
                            {p.identity.officialName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                              p.identity.tour === 'ATP'
                                ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            }`}
                          >
                            {p.identity.tour}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Live Sync Status + Refresh, ATP|WTA toggle, Bell, User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div
            data-testid="live-data-status"
            title={
              lastUpdatedTimeLabel && lastUpdatedTimeLabel !== '—'
                ? `${liveStatusMessage} · Última act.: ${lastUpdatedTimeLabel}`
                : liveStatusMessage
            }
            className={`hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap ${
              liveStatus === 'error' || apiWarningKind === 'cors'
                ? 'bg-[#F43F5E]/10 border-[#F43F5E]/35 text-[#FB7185]'
                : liveStatus === 'live' || liveStatus === 'sackmann' || liveStatus === 'local'
                ? 'bg-[#00F5B8]/10 border-[#00F5B8]/35 text-[#00F5B8]'
                : liveStatus === 'syncing'
                ? 'bg-[#0EA5E9]/10 border-[#0EA5E9]/35 text-[#38BDF8]'
                : 'bg-[#F59E0B]/10 border-[#F59E0B]/35 text-[#FBBF24]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                liveStatus === 'error' || apiWarningKind === 'cors'
                  ? 'bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                  : liveStatus === 'live' || liveStatus === 'sackmann' || liveStatus === 'local'
                  ? 'bg-[#00F5B8] shadow-[0_0_8px_rgba(0,245,184,0.85)]'
                  : liveStatus === 'syncing'
                  ? 'bg-[#38BDF8] animate-pulse'
                  : 'bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.75)]'
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {liveStatus === 'live'
                ? sourceMode === 'api'
                  ? `TennisStats API${lastUpdatedTimeLabel && lastUpdatedTimeLabel !== '—' ? ` · ${lastUpdatedTimeLabel}` : ''}`
                  : sourceMode === 'hybrid'
                  ? 'En vivo + Tennis Abstract'
                  : `En vivo · Actualizado hace ${secondsAgoLabel}`
                : liveStatus === 'local'
                ? liveStatusMessage?.includes('GitHub')
                  ? `TennisStats · GitHub${lastUpdatedTimeLabel && lastUpdatedTimeLabel !== '—' ? ` · ${lastUpdatedTimeLabel}` : ''}`
                  : `TennisStats · Respaldo${lastUpdatedTimeLabel && lastUpdatedTimeLabel !== '—' ? ` · ${lastUpdatedTimeLabel}` : ''}`
                : liveStatus === 'sackmann'
                ? 'Tennis Abstract · Datos reales'
                : liveStatus === 'syncing'
                ? 'Sincronizando...'
                : liveStatus === 'error'
                ? 'Error de sincronización'
                : 'Sin conexión API'}
            </span>
          </div>

          {onRefreshLive && (
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={liveStatus === 'syncing'}
              data-testid="live-refresh-button"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#0B1120] border border-white/[0.1] hover:border-[#00F5B8]/45 hover:text-white text-[11px] font-semibold text-[#CBD5E1] transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
              title="Sincronizar datos desde TennisStats (ignora caché de 15 min)"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${liveStatus === 'syncing' ? 'animate-spin text-[#38BDF8]' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">
                {liveStatus === 'syncing' ? 'Sincronizando...' : 'Sincronizar datos'}
              </span>
            </button>
          )}

          <div
            role="group"
            aria-label="Seleccionar circuito"
            className="inline-flex items-center rounded-lg bg-[#0B1120] border border-white/[0.08] p-0.5"
          >
            {(['ATP', 'WTA'] as RapidTour[]).map((t) => {
              const active = tour === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTourChange(t)}
                  aria-pressed={active}
                  className={`px-2 sm:px-3 py-1 rounded-md text-[11px] sm:text-xs font-semibold tracking-wide transition-all duration-150 whitespace-nowrap ${
                    active
                      ? 'bg-[#008BFF] text-white shadow-[0_0_12px_rgba(0,139,255,0.45)]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {/* Bell notifications popover */}
          <div ref={bellRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setBellOpen((o) => !o);
                setProfileOpen(false);
              }}
              aria-label="Alertas del circuito"
              aria-expanded={bellOpen}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent hover:border-white/[0.08] transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.8} />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#FF6800]" />
            </button>

            {bellOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#0E1729] border border-white/[0.12] shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-white">Alertas {tour}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      onOpenNews();
                    }}
                    className="text-[11px] font-medium text-[#00F5B8] hover:underline"
                  >
                    Ver todas
                  </button>
                </div>
                <div className="space-y-2">
                  {relevantAlerts.length === 0 ? (
                    <div className="p-3 rounded-lg bg-[#090E1A]/70 border border-white/[0.05] text-xs text-center text-[#94A3B8]">
                      Sin dato en vivo / Esperando sincronización
                    </div>
                  ) : (
                    relevantAlerts.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 rounded-lg bg-[#090E1A]/70 border border-white/[0.05] text-xs"
                      >
                        <div className="font-medium text-white leading-snug">{item.title}</div>
                        <div className="mt-1 text-[11px] text-[#94A3B8] flex items-center justify-between">
                          <span>{item.source}</span>
                          <span className="font-mono tabular-nums">{item.date}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Avatar popover */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((o) => !o);
                setBellOpen(false);
              }}
              aria-label="Perfil de analista"
              aria-expanded={profileOpen}
              className="w-8 h-8 rounded-full bg-[#16223A] border border-white/15 flex items-center justify-center text-xs font-semibold text-[#F8FAFC] hover:border-[#008BFF]/60 transition-colors"
            >
              RQ
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#0E1729] border border-white/[0.12] shadow-2xl p-3 z-50">
                <div className="flex items-center gap-2.5 pb-2.5 mb-2 border-b border-white/[0.08]">
                  <div className="w-8 h-8 rounded-full bg-[#008BFF]/20 border border-[#008BFF]/40 flex items-center justify-center text-xs font-bold text-[#008BFF]">
                    RQ
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">RACQUET Pro Desk</div>
                    <div className="text-[11px] text-[#94A3B8] truncate">Analista · {tour}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[#00F5B8] px-1 py-1">
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Motor ATENAS-v2.0.0-rc1 activo</span>
                </div>
                <div className="text-[11px] text-[#94A3B8] px-1 pt-1">
                  55 indicadores · 19 Bet + 28 Analytics + 8 ADN
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
