import React, { useMemo, useState } from 'react';
import type {
  PlayerMatchPerspective,
  PlayerRecord,
  RankingStatsWindowKey,
} from '../../types/rapid';
import {
  computeWinRateStats,
  getSurfaceKey,
  SURFACE_THEME,
  WIN_RATE_SURFACES,
  WIN_RATE_WINDOWS,
  type WinRateSurfaceLabel,
} from './winRateData';

export interface WinRateCardProps {
  matches: PlayerMatchPerspective[];
  playerStatsBySurface?: PlayerRecord['playerStatsBySurface'];
}

export const WinRateCard: React.FC<WinRateCardProps> = ({
  matches,
  playerStatsBySurface,
}) => {
  const [windowKey, setWindowKey] = useState<RankingStatsWindowKey>('U10');
  const [surfaceLabel, setSurfaceLabel] = useState<WinRateSurfaceLabel>('Todas');

  const stats = useMemo(
    () => computeWinRateStats(matches, windowKey, surfaceLabel),
    [matches, windowKey, surfaceLabel]
  );

  const l12Agg = useMemo(() => {
    if (!playerStatsBySurface) return null;
    const key = getSurfaceKey(surfaceLabel);
    const exact = key !== 'All' ? playerStatsBySurface[key] : playerStatsBySurface.All;
    return exact ?? playerStatsBySurface.All ?? null;
  }, [playerStatsBySurface, surfaceLabel]);

  const l12IsExactSurface = useMemo(() => {
    if (!playerStatsBySurface) return false;
    const key = getSurfaceKey(surfaceLabel);
    return key === 'All' ? Boolean(playerStatsBySurface.All) : Boolean(playerStatsBySurface[key]);
  }, [playerStatsBySurface, surfaceLabel]);

  const usingL12 = !stats.hasMatches && l12Agg?.metrics.winRatePct != null;
  const displayWinRate = usingL12 ? Math.round(l12Agg!.metrics.winRatePct!) : stats.winRate;
  const displayLossRate = usingL12
    ? l12Agg!.metrics.lossRatePct != null
      ? Math.round(l12Agg!.metrics.lossRatePct!)
      : Math.max(0, 100 - displayWinRate)
    : stats.lossRate;
  const displayHasData = stats.hasMatches || usingL12;

  const theme = SURFACE_THEME[surfaceLabel];
  const isPositiveRecord = displayWinRate >= 50;
  const l12SampleLabel =
    l12Agg?.sampleMatches != null && l12Agg.sampleMatches > 0
      ? `n=${l12Agg.sampleMatches} · L12`
      : 'L12 · 12 meses';

  return (
    <div
      data-testid="win-rate-card"
      data-surface={surfaceLabel}
      data-window={windowKey}
      className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-3.5 flex flex-col justify-between gap-2 min-h-[156px] h-full shadow-[0_12px_32px_rgba(0,0,0,0.55)] font-['Inter',system-ui,sans-serif]"
    >
      {/* Línea especular superior centrada (1px) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent ${theme.topLine} to-transparent transition-colors duration-200`}
      />

      {/* Fila 1 — Header + Badge de Racha o L12 */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#94A3B8]"
          >
            <path
              d="M2.5 2.5V13.5H13.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M5 10.5L7.5 7.5L9.8 9.2L13 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[14px] font-bold text-[#F8FAFC] leading-none whitespace-nowrap">
            Win Rate
          </span>
        </div>

        {stats.streak ? (
          <span
            data-testid="win-rate-streak"
            className={`px-2 py-0.5 rounded-[7px] text-[12px] font-extrabold leading-none tabular-nums whitespace-nowrap shrink-0 border ${
              stats.streak.type === 'W'
                ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#34D399] shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'bg-[#F43F5E]/15 border-[#F43F5E]/60 text-[#FB7185] shadow-[0_0_12px_rgba(244,63,94,0.3)]'
            }`}
          >
            {stats.streak.label}
          </span>
        ) : usingL12 ? (
          <span
            data-testid="win-rate-streak"
            className="px-2 py-0.5 rounded-[7px] text-[11px] font-extrabold leading-none tabular-nums whitespace-nowrap shrink-0 bg-[#00F5B8]/12 border border-[#00F5B8]/45 text-[#00F5B8]"
            title="Porcentaje real de victorias en los últimos 12 meses (TennisStats)"
          >
            L12
          </span>
        ) : (
          <span
            data-testid="win-rate-streak"
            className="px-2 py-0.5 rounded-[7px] text-[12px] font-extrabold leading-none tabular-nums whitespace-nowrap shrink-0 bg-[#111B2E] border border-[#1E293B] text-[#64748B]"
          >
            —
          </span>
        )}
      </div>

      {/* Fila 2 — Selector de Ventana (U5 | U10 | U15 | U20 | Temp | Hist) */}
      <div
        role="group"
        aria-label="Ventana de Win Rate"
        className="h-[28px] rounded-[7px] bg-[#111B2E] border border-[#1E293B] p-[2px] grid grid-cols-6 gap-0.5"
      >
        {WIN_RATE_WINDOWS.map((opt) => {
          const isActive = windowKey === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={isActive}
              data-testid={`win-rate-window-${opt.label}`}
              onClick={() => setWindowKey(opt.key)}
              className={`rounded-[5px] text-[11px] leading-none flex items-center justify-center whitespace-nowrap tabular-nums cursor-pointer transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] ${
                isActive
                  ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] font-bold text-[#F8FAFC] shadow-[0_0_8px_rgba(14,165,233,0.35)]'
                  : 'font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Fila 3 — KPI Principal + Selector de Superficie */}
      <div className="flex flex-col gap-2 min-w-0">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            data-testid="win-rate-kpi"
            className="text-[30px] font-black text-[#FFFFFF] leading-none tracking-[-0.02em] tabular-nums whitespace-nowrap"
          >
            {displayHasData ? `${displayWinRate}%` : '—'}
          </span>
          <span
            data-testid="win-rate-record"
            className={`px-2.5 py-0.5 rounded-full bg-[#111B2E] border border-[#1E293B] text-[12px] font-bold leading-tight tabular-nums whitespace-nowrap ${
              !displayHasData
                ? 'text-[#64748B]'
                : isPositiveRecord
                ? 'text-[#34D399]'
                : 'text-[#FB7185]'
            }`}
          >
            {stats.hasMatches
              ? `${stats.wins}-${stats.losses} · ${stats.windowLabel}`
              : usingL12
              ? l12SampleLabel
              : `${stats.wins}-${stats.losses} · ${stats.windowLabel}`}
          </span>
        </div>

        <div
          role="group"
          aria-label="Superficie de Win Rate"
          className="grid grid-cols-4 gap-1"
        >
          {WIN_RATE_SURFACES.map((opt) => {
            const isActive = surfaceLabel === opt.label;
            const surfaceStyle = SURFACE_THEME[opt.label];
            return (
              <button
                key={opt.label}
                type="button"
                aria-pressed={isActive}
                data-testid={`win-rate-surface-${opt.label}`}
                onClick={() => setSurfaceLabel(opt.label)}
                className={`rounded-[6px] border py-1 text-[11.5px] leading-snug whitespace-nowrap cursor-pointer transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0EA5E9] ${
                  isActive
                    ? `font-bold ${surfaceStyle.activeBtn}`
                    : 'bg-[#0D1526] border-[#1E293B] font-semibold text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fila 4 — Indicador Único Full-Width (100% reactivo al filtro activo) */}
      <div
        data-testid="win-rate-indicator"
        className={`rounded-[10px] border ${theme.capsuleBorder} ${theme.capsuleBg} px-3 py-2 flex flex-col gap-1.5 transition-colors duration-200`}
      >
        <span
          data-testid="win-rate-indicator-tag"
          className={`self-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold leading-none whitespace-nowrap tabular-nums ${theme.tag}`}
        >
          {usingL12
            ? `${l12IsExactSurface ? surfaceLabel : 'General'} · Últimos 12m`
            : `${surfaceLabel} · ${stats.windowLabel}`}
        </span>

        {displayHasData ? (
          <>
            <div className="flex items-center justify-between gap-2 text-[12px] font-bold leading-none tabular-nums whitespace-nowrap">
              <span className="text-[#34D399] whitespace-nowrap tabular-nums">
                {stats.hasMatches
                  ? `${stats.wins} Vic. (${displayWinRate}%)`
                  : `${displayWinRate}% Vic.`}
              </span>
              <span className="text-[#FB7185] whitespace-nowrap tabular-nums">
                {stats.hasMatches
                  ? `${stats.losses} Der. (${displayLossRate}%)`
                  : `${displayLossRate}% Der.`}
              </span>
            </div>

            <div className="h-[6px] w-full rounded-full bg-[#1E293B] overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all duration-300"
                style={{
                  width: `${displayWinRate}%`,
                  boxShadow:
                    displayWinRate > 0 ? '0 0 10px rgba(16,185,129,0.55)' : 'none',
                }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] transition-all duration-300"
                style={{
                  width: `${displayLossRate}%`,
                  boxShadow:
                    displayLossRate > 0 ? '0 0 10px rgba(244,63,94,0.45)' : 'none',
                }}
              />
            </div>
          </>
        ) : (
          <div
            data-testid="win-rate-empty"
            className="text-[12px] font-medium text-[#94A3B8] text-center py-1 whitespace-nowrap"
          >
            Sin partidos en {surfaceLabel} ({stats.windowLabel})
          </div>
        )}
      </div>
    </div>
  );
};
