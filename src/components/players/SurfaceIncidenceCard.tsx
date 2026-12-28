import React from 'react';
import { Calendar, LayoutGrid } from 'lucide-react';
import type { SurfaceCardItem, SurfaceCardKey } from './medicalCardsData';

export interface SurfaceIncidenceCardProps {
  totalEvents: number;
  surfaces: SurfaceCardItem[];
  onSelectSurface?: (key: SurfaceCardKey) => void;
}

const SURFACE_STYLES: Record<
  SurfaceCardKey,
  {
    bar: string;
    text: string;
    badge: string;
    square: string;
    hoverRing: string;
  }
> = {
  hard_indoor: {
    bar: 'bg-gradient-to-r from-blue-600 to-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.4)]',
    text: 'text-sky-400',
    badge: 'bg-sky-500/10 border-sky-500/25 text-sky-300',
    square: 'bg-sky-400',
    hoverRing: 'hover:bg-sky-500/[0.06] hover:border-sky-500/30',
  },
  clay: {
    bar: 'bg-gradient-to-r from-orange-700 to-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.4)]',
    text: 'text-orange-400',
    badge: 'bg-orange-500/10 border-orange-500/25 text-orange-300',
    square: 'bg-orange-400',
    hoverRing: 'hover:bg-orange-500/[0.06] hover:border-orange-500/30',
  },
  grass: {
    bar: 'bg-gradient-to-r from-emerald-600 to-green-400 shadow-[0_0_10px_rgba(74,222,128,0.4)]',
    text: 'text-emerald-400',
    badge: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300',
    square: 'bg-emerald-400',
    hoverRing: 'hover:bg-emerald-500/[0.06] hover:border-emerald-500/30',
  },
};

export const SurfaceIncidenceCard: React.FC<SurfaceIncidenceCardProps> = ({
  totalEvents,
  surfaces,
  onSelectSurface,
}) => {
  const maxCount = Math.max(...surfaces.map((s) => s.count), 1);
  const topSurface = [...surfaces].sort((a, b) => b.count - a.count)[0];
  const hasEvents = totalEvents > 0 && topSurface && topSurface.count > 0;

  return (
    <section
      aria-label="Incidencia por Superficie"
      className="bg-[#0B1220]/95 border border-slate-800/90 rounded-2xl p-5 min-h-[340px] h-full flex flex-col justify-between transition-colors hover:border-slate-700/80"
    >
      <div>
        {/* HEADER */}
        <div className="flex items-center gap-2.5 mb-2">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center shrink-0"
          >
            <LayoutGrid className="w-4 h-4 text-cyan-400" />
          </span>
          <h3 className="text-[15px] font-semibold text-slate-100 leading-tight">
            Incidencia por Superficie
          </h3>
        </div>

        {/* SUBTITLE */}
        <p className="text-xs text-slate-400 mb-3.5 tabular-nums whitespace-nowrap truncate">
          Distribución de {totalEvents} {totalEvents === 1 ? 'episodio' : 'episodios'}
          {onSelectSurface && hasEvents ? ' · Tocá para ver en calendario' : ''}
        </p>

        {/* SURFACE ROWS */}
        <div className={onSelectSurface ? 'space-y-2.5 flex-1' : 'space-y-4 flex-1'}>
          {surfaces.map((surface) => {
            const st = SURFACE_STYLES[surface.key];
            const widthPct =
              surface.count > 0 ? Math.max((surface.count / maxCount) * 100, 18) : 0;
            const isInteractive = Boolean(onSelectSurface) && surface.count > 0;

            const inner = (
              <>
                <div className="flex justify-between items-center gap-2 mb-1.5">
                  <span className="text-[12.5px] font-medium text-slate-200">
                    {surface.label}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap ${st.text}`}>
                    <span>
                      {surface.count} {surface.count === 1 ? 'episodio' : 'episodios'}
                    </span>
                    {isInteractive && (
                      <Calendar
                        className="w-3 h-3 opacity-60 group-hover:opacity-100 transition-opacity shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#162032] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${st.bar}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div
                  className={`mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium tabular-nums ${st.badge}`}
                >
                  <span
                    className={`w-[7px] h-[7px] rounded-[2px] shrink-0 ${st.square}`}
                    aria-hidden="true"
                  />
                  <span>
                    {surface.shortLabel}: {surface.count}
                  </span>
                </div>
              </>
            );

            if (isInteractive) {
              return (
                <button
                  key={surface.key}
                  type="button"
                  onClick={() => onSelectSurface?.(surface.key)}
                  title={`Ver ${surface.count} ${
                    surface.count === 1 ? 'incidencia' : 'incidencias'
                  } en ${surface.shortLabel} dentro del calendario`}
                  className={`group w-full text-left rounded-xl border border-transparent -mx-2 px-2 py-1.5 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${st.hoverRing}`}
                >
                  {inner}
                </button>
              );
            }

            return <div key={surface.key}>{inner}</div>;
          })}
        </div>
      </div>

      {/* FOOTER */}
      <div className="mt-4 pt-3 border-t border-slate-800/80">
        {hasEvents ? (
          onSelectSurface ? (
            <button
              type="button"
              onClick={() => onSelectSurface(topSurface.key)}
              title={`Abrir el calendario marcando las incidencias en ${topSurface.shortLabel}`}
              className="w-full flex items-center justify-between gap-2 text-[11.5px] text-slate-400 hover:text-slate-200 rounded-lg px-1.5 py-1 -mx-1.5 hover:bg-white/[0.04] transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  Mayor:{' '}
                  <span className="text-slate-200 font-medium tabular-nums">
                    {topSurface.shortLabel} ({topSurface.count}/{totalEvents})
                  </span>
                </span>
              </span>
              <span className="text-[11px] font-semibold text-cyan-400 whitespace-nowrap shrink-0">
                Calendario →
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 text-[11.5px] text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Mayor incidencia:{' '}
                <span className="text-slate-200 font-medium tabular-nums">
                  {topSurface.shortLabel} ({topSurface.count}/{totalEvents}{' '}
                  {totalEvents === 1 ? 'episodio' : 'episodios'})
                </span>
              </span>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2 text-[11.5px] text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>Sin episodios en cancha registrados</span>
          </div>
        )}
      </div>
    </section>
  );
};
