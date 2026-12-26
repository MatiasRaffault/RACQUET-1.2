import React from 'react';
import {
  ArrowRight,
  Calendar,
  Home,
  Newspaper,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { AppRoute, RapidTour } from '../types/rapid';

interface SidebarProps {
  activeRoute: AppRoute;
  onSelectRoute: (route: AppRoute) => void;
  tour: RapidTour;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: AppRoute;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
  activeClasses: string;
}

/**
 * Exact "CORE + AURA DUAL" sidebar route mapping specified in Module 2.
 * Do NOT alter box-shadows, colors, or add left vertical bar indicators.
 */
const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    activeClasses:
      'bg-[#FF6800] text-[#060912] shadow-[0_0_16px_rgba(255,104,0,0.45),0_0_26px_rgba(203,255,0,0.28)]',
  },
  {
    id: 'trends',
    label: 'Trends',
    icon: TrendingUp,
    activeClasses:
      'bg-[#CBFF00] text-[#060912] shadow-[0_0_18px_rgba(0,245,184,0.38),0_0_28px_rgba(0,139,255,0.28)]',
  },
  {
    id: 'playerProps',
    label: 'PlayerProps',
    icon: Users,
    activeClasses:
      'bg-[#00F5B8] text-[#060912] shadow-[0_0_18px_rgba(203,255,0,0.35),0_0_28px_rgba(0,139,255,0.30)]',
  },
  {
    id: 'topIndex',
    label: 'Top Index',
    icon: Target,
    activeClasses:
      'bg-gradient-to-r from-[#008BFF] to-[#00B8FF] text-white rounded-xl shadow-[0_0_20px_rgba(0,139,255,0.45)]',
  },
  {
    id: 'calendar',
    label: 'Calendario',
    icon: Calendar,
    activeClasses:
      'bg-[#F8FAFC] text-[#060912] shadow-[0_0_16px_rgba(0,139,255,0.32),0_0_26px_rgba(0,245,184,0.35)]',
  },
  {
    id: 'news',
    label: 'News',
    icon: Newspaper,
    activeClasses:
      'bg-[#16223A] text-[#FFFFFF] border border-white/15 shadow-[-6px_0_16px_rgba(255,104,0,0.28),0_-4px_14px_rgba(203,255,0,0.22),6px_0_16px_rgba(0,139,255,0.30),0_4px_14px_rgba(0,245,184,0.25)]',
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  tour,
  mobileOpen,
  onCloseMobile,
}) => {
  const sidebarBody = (
    <div className="w-60 shrink-0 h-full bg-[#080D1A] border-r border-white/[0.08] flex flex-col justify-between p-3">
      <div>
        <div className="flex items-center justify-between lg:hidden mb-3 px-1">
          <span className="text-xs font-semibold text-[#94A3B8]">Navegación</span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5"
            aria-label="Cerrar menú"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Secciones principales" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectRoute(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={
                  isActive
                    ? `h-10 w-full px-3.5 py-2 flex items-center gap-3 rounded-xl font-semibold text-sm tracking-wide transition-all duration-300 hover:scale-[1.01] ${item.activeClasses}`
                    : 'h-10 w-full px-3.5 py-2 flex items-center gap-3 rounded-xl text-sm font-medium text-[#94A3B8] bg-transparent hover:bg-white/5 hover:text-white transition-all duration-200'
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Season Calendar Card — compact & subtle */}
      <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B1120] p-3 mt-4">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,104,0,0.45) 0%, transparent 50%, rgba(0,245,184,0.18) 100%)',
          }}
        />
        <div className="relative z-10">
          <div className="inline-flex items-center px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[9.5px] font-mono font-semibold text-[#F8FAFC] tracking-wider mb-1.5">
            TEMPORADA 2026 · {tour}
          </div>
          <div className="text-xs font-semibold text-white leading-snug">
            Gira de Polvo de Ladrillo
          </div>
          <p className="mt-0.5 text-[10.5px] text-[#94A3B8] leading-snug">
            Madrid en vivo, Roma y Roland Garros.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectRoute('calendar');
              onCloseMobile();
            }}
            className="mt-2.5 w-full h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[10.5px] font-medium text-white flex items-center justify-between whitespace-nowrap transition-colors"
          >
            <span>Explorar calendario</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop static sidebar */}
      <aside className="hidden lg:block sticky top-14 h-[calc(100vh-3.5rem)] shrink-0 z-30">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-label="Cerrar menú lateral"
          />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
};
