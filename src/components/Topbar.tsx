import React, { useEffect, useRef, useState } from 'react';
import { Bell, Menu, Search, UserCheck, X } from 'lucide-react';
import type { ContextNewsItem, RapidTour } from '../types/rapid';

interface TopbarProps {
  tour: RapidTour;
  onTourChange: (tour: RapidTour) => void;
  search: string;
  onSearchChange: (val: string) => void;
  notifications: ContextNewsItem[];
  onOpenNews: () => void;
  onToggleMobileMenu: () => void;
  onLogoClick: () => void;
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
  notifications,
  onOpenNews,
  onToggleMobileMenu,
  onLogoClick,
}) => {
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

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

        {/* Center-Right: Global Search */}
        <div className="flex-1 max-w-sm ml-auto mr-1 sm:mr-2 hidden sm:block">
          <label htmlFor="global-search-input" className="sr-only">
            Buscar jugadores o torneos {tour}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="global-search-input"
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Buscar jugadores o torneos ${tour}...`}
              className="w-full h-8 pl-9 pr-7 rounded-lg bg-[#0B1120] border border-white/[0.08] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#008BFF]/70 focus:ring-1 focus:ring-[#008BFF]/40 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-white"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: ATP|WTA connected toggle, Bell, User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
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
                  {relevantAlerts.map((item) => (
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
                  ))}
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
                  <span>Motor RAPID-v1.0.0 activo</span>
                </div>
                <div className="text-[11px] text-[#94A3B8] px-1 pt-1">
                  47 métricas · 19 Data Bet + 28 Analytics
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
