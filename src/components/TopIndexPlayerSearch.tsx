import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { ComputedPlayerRow, PlayerRecord, RapidTour } from '../types/rapid';
import { PlayerPortrait } from './PlayerPortrait';

interface TopIndexPlayerSearchProps {
  value: string;
  tour: RapidTour;
  allPlayers: PlayerRecord[];
  activeRows: ComputedPlayerRow[];
  activeMetricShortLabel: string;
  formatMetric: (val: number | null) => string;
  onChange: (value: string) => void;
  onSelectPlayer: (player: PlayerRecord) => void;
}

export function normalizeSearchQuery(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const TopIndexPlayerSearch: React.FC<TopIndexPlayerSearchProps> = ({
  value,
  tour,
  allPlayers,
  activeRows,
  activeMetricShortLabel,
  formatMetric,
  onChange,
  onSelectPlayer,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeRowById = useMemo(
    () => new Map(activeRows.map((r) => [r.player.playerId, r])),
    [activeRows]
  );

  const suggestions = useMemo(() => {
    const q = normalizeSearchQuery(value);
    const rankDigits = q.replace(/^#/, '');

    const matches = allPlayers.filter((rec) => {
      if (!q) return rec.identity.tour === tour;
      const id = rec.identity;
      const fields = [
        id.officialName,
        id.shortName,
        id.countryName,
        id.nationality,
        `#${id.latestRank}`,
        String(id.latestRank),
      ];
      const textHit = fields.some((f) => normalizeSearchQuery(f).includes(q));
      const rankHit =
        rankDigits.length > 0 && /^\d+$/.test(rankDigits) && String(id.latestRank) === rankDigits;
      return textHit || rankHit;
    });

    // Prioritize active tour first, then prefix name match, then ATP/WTA rank
    return matches
      .sort((a, b) => {
        const aSameTour = a.identity.tour === tour ? 0 : 1;
        const bSameTour = b.identity.tour === tour ? 0 : 1;
        if (aSameTour !== bSameTour) return aSameTour - bSameTour;

        if (q) {
          const aStarts = normalizeSearchQuery(a.identity.officialName).startsWith(q) ? 0 : 1;
          const bStarts = normalizeSearchQuery(b.identity.officialName).startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }

        return a.identity.latestRank - b.identity.latestRank;
      })
      .slice(0, 8);
  }, [allPlayers, tour, value]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [value, tour]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handlePick = (rec: PlayerRecord) => {
    onSelectPlayer(rec);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (suggestions.length > 0 ? (prev + 1) % suggestions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        suggestions.length > 0 ? (prev - 1 + suggestions.length) % suggestions.length : 0
      );
    } else if (e.key === 'Enter' && open && suggestions[highlightedIdx]) {
      e.preventDefault();
      handlePick(suggestions[highlightedIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full sm:w-[340px] lg:w-[380px] shrink-0">
      <label htmlFor="top-index-player-search" className="sr-only">
        Buscar jugador en Top Index
      </label>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-[#00F5B8] absolute left-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="top-index-player-search"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls="top-index-player-listbox"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={`Buscar jugador ${tour} (nombre, país o #rank)...`}
          className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#0B1120] border border-white/15 text-[13px] text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#00F5B8]/70 focus:ring-2 focus:ring-[#00F5B8]/25 transition-all"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
            }}
            aria-label="Limpiar búsqueda de jugador"
            className="absolute right-2.5 w-6 h-6 rounded-md flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Live Autocomplete Dropdown */}
      {open && (
        <div
          id="top-index-player-listbox"
          role="listbox"
          aria-label="Jugadores sugeridos"
          className="absolute right-0 left-0 mt-1.5 rounded-xl bg-[#0B1120] border border-white/15 shadow-[0_18px_40px_rgba(0,0,0,0.65)] overflow-hidden z-50"
        >
          <div className="px-3 py-1.5 border-b border-white/[0.08] bg-[#080D1A] flex items-center justify-between text-[11px] font-semibold text-[#94A3B8]">
            <span>
              {value.trim()
                ? `Resultados (${suggestions.length})`
                : `Jugadores destacados ${tour}`}
            </span>
            <span className="text-[10.5px] text-[#CBD5E1]">Enter para abrir</span>
          </div>

          {suggestions.length === 0 ? (
            <div className="px-3.5 py-4 text-center text-[12.5px] text-[#CBD5E1]">
              No se encontraron jugadores para &ldquo;{value.trim()}&rdquo;.
            </div>
          ) : (
            <ul className="max-h-72 overflow-y-auto divide-y divide-white/[0.05]">
              {suggestions.map((rec, idx) => {
                const isActive = idx === highlightedIdx;
                const rowMatch = activeRowById.get(rec.identity.playerId);
                const otherTour = rec.identity.tour !== tour;
                return (
                  <li key={rec.identity.playerId} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handlePick(rec)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors ${
                        isActive ? 'bg-[#16223A]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerPortrait player={rec.identity} variant="avatar" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-white truncate">
                              {rec.identity.officialName}
                            </span>
                            {otherTour && (
                              <span className="px-1.5 py-0.5 rounded bg-[#008BFF]/20 border border-[#008BFF]/40 text-[10px] font-bold text-[#38BDF8] shrink-0">
                                {rec.identity.tour}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-extrabold font-mono tabular-nums leading-none whitespace-nowrap border ${
                                rec.identity.latestRank <= 10
                                  ? 'bg-[#F59E0B]/20 border-[#FBBF24]/55 text-[#FDE68A]'
                                  : rec.identity.latestRank <= 50
                                  ? 'bg-[#008BFF]/22 border-[#38BDF8]/50 text-[#BAE6FD]'
                                  : 'bg-white/[0.08] border-white/20 text-[#E2E8F0]'
                              }`}
                            >
                              {rec.identity.tour} #{rec.identity.latestRank}
                            </span>
                            <span className="text-[11px] text-[#94A3B8] truncate">
                              {rec.identity.countryName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {rowMatch && (
                          <div className="text-right">
                            <div className="text-[12.5px] font-bold font-mono tabular-nums text-[#00F5B8] leading-tight">
                              {formatMetric(rowMatch.activeMetricValue)}
                            </div>
                            <div className="text-[10px] text-[#94A3B8] leading-tight">
                              {activeMetricShortLabel}
                            </div>
                          </div>
                        )}
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
