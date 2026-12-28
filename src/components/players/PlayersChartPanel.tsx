import React, { useCallback, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Flame,
  Minus,
  Plus,
  Shield,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  LiveSurfaceKey,
  MetricDefinition,
  RankingStatsWindowKey,
} from '../../types/rapid';
import type {
  LineOutcomeSummary,
  LineRangeConfig,
  PlayerChartPoint,
  ProjectionSummary,
  RivalTierId,
  UntrackedExhibitionSlot,
} from '../../engine/playersModuleEngine';
import {
  clampLineValue,
  formatLineValue,
} from '../../engine/playersModuleEngine';
import { formatRankingMetricValue } from '../../engine/metricsCatalog';
import { PodiumDeltaBadge } from '../PodiumFloatingBadges';
import { MarginGauge } from './MarginGauge';
import {
  NEON_PRIMARY_ACTIVE,
  NEON_PRIMARY_INACTIVE,
  NEON_SECONDARY_ACTIVE,
  NEON_SECONDARY_INACTIVE,
} from './neonStyles';

export type ChartViewMode = 'MARGIN_GAUGE' | 'SPLIT_DELTA';

interface PlayersChartPanelProps {
  playerId?: string;
  metricDef: MetricDefinition;
  chartMode: ChartViewMode;
  period: RankingStatsWindowKey;
  onPeriodChange: (p: RankingStatsWindowKey) => void;
  surface: LiveSurfaceKey;
  onSurfaceChange: (s: LiveSurfaceKey) => void;
  h2hOnly: boolean;
  onToggleH2H: () => void;
  hasSelectedRival: boolean;
  selectedRivalTier: RivalTierId | null;
  onSelectRivalTier: (tier: RivalTierId | null) => void;
  points: PlayerChartPoint[];
  projection: ProjectionSummary;
  lineValue: number;
  lineRange: LineRangeConfig;
  onLineChange: (nextVal: number) => void;
  lineStats: LineOutcomeSummary;
  metricDelta: number;
  sampleAvg: number;
  baselineAvg: number;
  matchesInWindow: number;
  activeRivalTierLabel?: string | null;
  untrackedExhibitions?: UntrackedExhibitionSlot[];
  onQuickSwitchMetric?: (metricKey: string) => void;
  matchupFooter: React.ReactNode;
}

const PERIOD_OPTIONS: Array<{ id: RankingStatsWindowKey; label: string }> = [
  { id: 'U5', label: 'U5' },
  { id: 'U10', label: 'U10' },
  { id: 'U15', label: 'U15' },
  { id: 'U20', label: 'U20' },
  { id: 'SEASON', label: 'Temporada' },
  { id: 'ALL', label: 'Histórico' },
];

const SURFACE_OPTIONS: Array<{ id: LiveSurfaceKey; label: string }> = [
  { id: 'All', label: 'Todas' },
  { id: 'Hard', label: 'Dura' },
  { id: 'Clay', label: 'Arcilla' },
  { id: 'Grass', label: 'Césped' },
];

const RIVAL_TIER_OPTIONS: Array<{ id: RivalTierId | null; label: string }> = [
  { id: null, label: 'Nivel Rival: Todos' },
  { id: 'TOP_1_10', label: 'Top 10' },
  { id: 'TOP_11_30', label: 'Top 11-30' },
  { id: 'TOP_31_50', label: 'Top 31-50' },
];

function getMetricIcon(metricDef: MetricDefinition) {
  if (metricDef.key === 'acesPerMatch' || metricDef.key === 'acePct') return Crosshair;
  if (metricDef.key === 'doubleFaultsPerMatch' || metricDef.key === 'dfPct') return Shield;
  if (metricDef.key === 'winRatePct' || metricDef.key === 'winFirstSetPct') return Trophy;
  if (metricDef.key === 'gameHandicapAvg' || metricDef.key === 'totalGamesPerMatch') return BarChart3;
  if (metricDef.key === 'breaksPerMatch' || metricDef.key === 'breakPct') return Flame;
  if (metricDef.key === 'eloSurface' || metricDef.key === 'dominanceRatio') return TrendingUp;
  if (metricDef.subTab === 'SAQUE' || metricDef.subTab === 'SAQUE_QUIEBRE') return Zap;
  if (metricDef.subTab === 'MODEL') return Activity;
  return Target;
}

export const PlayersChartPanel: React.FC<PlayersChartPanelProps> = ({
  playerId = '',
  metricDef,
  chartMode,
  period,
  onPeriodChange,
  surface,
  onSurfaceChange,
  h2hOnly,
  onToggleH2H,
  hasSelectedRival,
  selectedRivalTier,
  onSelectRivalTier,
  points,
  projection,
  lineValue,
  lineRange,
  onLineChange,
  lineStats,
  metricDelta,
  sampleAvg,
  baselineAvg,
  matchesInWindow,
  activeRivalTierLabel = null,
  untrackedExhibitions = [],
  onQuickSwitchMetric,
  matchupFooter,
}) => {
  const chartAreaRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const [draggingChart, setDraggingChart] = useState(false);
  const [draggingScrubber, setDraggingScrubber] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredGhostId, setHoveredGhostId] = useState<string | null>(null);
  const hoveredGhost =
    hoveredGhostId ? untrackedExhibitions.find((g) => g.matchId === hoveredGhostId) ?? null : null;

  const animTriggerKey = `${playerId}|${metricDef.key}|${period}|${surface}|${h2hOnly ? '1' : '0'}|${selectedRivalTier ?? 'ALL'}`;
  const Icon = getMetricIcon(metricDef);
  const lineFormatted = formatLineValue(lineValue, metricDef);
  const avgFormatted = formatRankingMetricValue(lineStats.avg, metricDef.format, metricDef.mode);
  const projFormatted = formatRankingMetricValue(projection.projectedValue, metricDef.format, metricDef.mode);

  const allBarValues = [...points.map((p) => p.value), projection.projectedValue, lineValue];
  const rawMax = allBarValues.length > 0 ? Math.max(...allBarValues, 1) : 10;
  const rawMin = allBarValues.length > 0 ? Math.min(...allBarValues, 0) : 0;
  const yMin = rawMin < 0 ? Math.floor(rawMin - 1) : 0;
  const yMax = Math.max(yMin + 2, Math.ceil(rawMax * 1.15));
  const ySpan = Math.max(yMax - yMin, 1);

  const linePercentFromBottom = Math.max(6, Math.min(94, ((lineValue - yMin) / ySpan) * 100));

  const deltas = points.map((p) => p.value - lineValue);
  const projDelta = projection.projectedValue - lineValue;
  const maxAbsDelta = Math.max(
    ...deltas.map((d) => Math.abs(d)),
    Math.abs(projDelta),
    lineRange.step * 2,
    1
  );

  const updateLineFromChartPointer = useCallback(
    (clientY: number) => {
      const el = chartAreaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratioFromBottom = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      if (chartMode === 'SPLIT_DELTA') {
        const deltaShift = (ratioFromBottom - 0.5) * maxAbsDelta * 1.2;
        onLineChange(clampLineValue(lineValue + deltaShift * 0.25, lineRange));
      } else {
        const nextRaw = yMin + ratioFromBottom * ySpan;
        onLineChange(clampLineValue(nextRaw, lineRange));
      }
    },
    [chartMode, lineRange, lineValue, maxAbsDelta, onLineChange, yMin, ySpan]
  );

  const handleChartPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingChart(true);
    if (chartMode === 'MARGIN_GAUGE') {
      updateLineFromChartPointer(e.clientY);
    }
  };

  const handleChartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingChart) return;
    updateLineFromChartPointer(e.clientY);
  };

  const handleChartPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingChart) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setDraggingChart(false);
    }
  };

  const scrubberSpan = Math.max(lineRange.max - lineRange.min, lineRange.step);
  const scrubberPct = Math.max(
    0,
    Math.min(100, ((lineValue - lineRange.min) / scrubberSpan) * 100)
  );

  const updateLineFromScrubberPointer = useCallback(
    (clientX: number) => {
      const el = scrubberRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onLineChange(clampLineValue(lineRange.min + ratio * scrubberSpan, lineRange));
    },
    [lineRange, onLineChange, scrubberSpan]
  );

  const handleScrubberPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingScrubber(true);
    updateLineFromScrubberPointer(e.clientX);
  };

  const handleScrubberPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingScrubber) return;
    updateLineFromScrubberPointer(e.clientX);
  };

  const handleScrubberPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingScrubber) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setDraggingScrubber(false);
    }
  };

  const stepDown = () => onLineChange(clampLineValue(lineValue - lineRange.step, lineRange));
  const stepUp = () => onLineChange(clampLineValue(lineValue + lineRange.step, lineRange));

  const yTicks = [0, 0.33, 0.66, 1].map((t) => yMin + t * ySpan);
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const hitRateToneClass = lineStats.hitRatePct >= 50 ? 'text-[#00E676]' : 'text-[#FF4D4D]';
  const isProjOver = metricDef.isBinary
    ? projection.projectedValue >= 50
    : projection.projectedValue >= lineValue;

  return (
    <div className="lg:col-span-9 flex flex-col justify-between gap-2.5 min-w-0">
      {/* FILA 1: Icono+Título+Delta | Segmented Glass Dock (Row 1: Período + H2H | Row 2: Superficie + Nivel Rival) | Hit Rate */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2">
          {/* Left: Metric title + Delta */}
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0 text-[#00C8FF]">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-white tracking-tight leading-none truncate">
                  {metricDef.label}
                </h3>
                <div className="shrink-0">
                  <PodiumDeltaBadge
                    delta={metricDelta}
                    sampleAvg={sampleAvg}
                    baselineAvg={baselineAvg}
                    metricDef={metricDef}
                    period={period}
                    matchesInWindow={matchesInWindow}
                  />
                </div>
                {activeRivalTierLabel && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#00C8FF]/15 border border-[#00C8FF]/40 text-[10px] font-mono font-bold text-[#29D3FF] shrink-0 whitespace-nowrap">
                    {activeRivalTierLabel}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-slate-200/90 leading-snug line-clamp-1">
                {metricDef.description}
              </p>
            </div>
          </div>

          {/* Center-Right: Row 1 (U5..Histórico + H2H) + Hit Rate */}
          <div className="flex items-center justify-between xl:justify-end gap-3 shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5">
              <div
                role="group"
                aria-label="Período de análisis"
                className="inline-flex items-center gap-0.5 bg-slate-950/60 p-0.5 rounded-full border border-slate-800/80"
              >
                {PERIOD_OPTIONS.map((opt) => {
                  const active = period === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onPeriodChange(opt.id)}
                      aria-pressed={active}
                      className={`h-8 px-2.5 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                        active ? NEON_PRIMARY_ACTIVE : NEON_PRIMARY_INACTIVE
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleH2H}
                aria-pressed={h2hOnly}
                title={
                  hasSelectedRival
                    ? 'Filtrar por enfrentamientos directos (H2H)'
                    : 'Elegí un rival para filtrar por H2H'
                }
                className={`h-8 px-3.5 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  h2hOnly ? NEON_SECONDARY_ACTIVE : NEON_SECONDARY_INACTIVE
                }`}
              >
                H2H
              </button>
            </div>

            <div className="text-right min-w-[116px] shrink-0">
              <div
                className={`text-2xl font-bold font-mono tabular-nums leading-none ${hitRateToneClass}`}
              >
                {lineStats.hitRatePct.toFixed(1)}%
              </div>
              <div className="mt-1 text-[12px] font-mono tabular-nums text-slate-200 whitespace-nowrap">
                {lineStats.hits} / {lineStats.sample} · {lineStats.overSideLabel} {lineFormatted} · n={lineStats.sample}
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Glass Dock Row 2: Superficie + Nivel Rival filter */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div
            role="group"
            aria-label="Superficie"
            className="inline-flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-slate-800/80"
          >
            {SURFACE_OPTIONS.map((opt) => {
              const active = surface === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSurfaceChange(opt.id)}
                  aria-pressed={active}
                  className={`h-8 px-3.5 rounded-lg text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    active ? NEON_SECONDARY_ACTIVE : NEON_SECONDARY_INACTIVE
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-white/15" />

          <div
            role="group"
            aria-label="Nivel del rival"
            className="inline-flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-slate-800/80 flex-wrap"
          >
            {RIVAL_TIER_OPTIONS.map((opt) => {
              const active = selectedRivalTier === opt.id;
              return (
                <button
                  key={opt.id ?? 'ALL'}
                  type="button"
                  onClick={() => onSelectRivalTier(opt.id)}
                  aria-pressed={active}
                  className={`h-8 px-3.5 rounded-lg text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    active ? NEON_SECONDARY_ACTIVE : NEON_SECONDARY_INACTIVE
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* FILA 2: Tira de KPIs compacta de 1 sola línea */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)_minmax(0,0.82fr)_minmax(0,0.92fr)_minmax(0,1.45fr)_minmax(0,0.86fr)] gap-2">
        {[
          { label: 'PROMEDIO', value: avgFormatted, tone: 'text-white' },
          { label: 'ACIERTOS', value: String(lineStats.hits), tone: 'text-[#00E676]' },
          { label: 'FALLOS', value: String(lineStats.misses), tone: 'text-[#FF4D4D]' },
          { label: 'MUESTRA', value: String(lineStats.sample), tone: 'text-white' },
          { label: 'FRECUENCIA', value: lineStats.frequencyLabel, tone: 'text-white' },
          { label: 'LÍNEA', value: lineFormatted, tone: 'text-[#F5B700]' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#080F1E] border border-white/15 rounded-lg px-2.5 py-2 flex items-center justify-center gap-1.5 text-[12px] font-mono tabular-nums whitespace-nowrap min-w-0"
          >
            <span className="text-slate-300 font-semibold">{kpi.label}:</span>
            <span className={`font-bold ${kpi.tone}`}>{kpi.value}</span>
          </div>
        ))}
      </div>

      {/* FILA 3: Anillo Radial + Gráfico de barras (h-[236px]) */}
      <div className="bg-[#070D19]/85 border border-white/[0.08] rounded-xl px-3 py-2">
        {untrackedExhibitions.length > 0 && (
          <div
            data-testid="chart-untracked-exh-notice"
            className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-purple-400/30 bg-purple-500/[0.08] px-2.5 py-1 text-[11px]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex shrink-0 items-center rounded bg-purple-500/25 border border-purple-400/40 px-1.5 py-0.5 text-[9.5px] font-black tracking-wide text-purple-200 leading-none">
                EXH
              </span>
              <span className="text-slate-200 truncate">
                <span className="font-semibold text-white">
                  {untrackedExhibitions.length}{' '}
                  {untrackedExhibitions.length === 1 ? 'partido reciente' : 'partidos recientes'} sin{' '}
                  {metricDef.label}:
                </span>{' '}
                {untrackedExhibitions
                  .map((g) => `${g.opponentShort} (${g.date.slice(5)})`)
                  .join(' · ')}
              </span>
            </div>
            {onQuickSwitchMetric && (
              <button
                type="button"
                data-testid="quick-switch-total-games"
                onClick={() => onQuickSwitchMetric('totalGamesPerMatch')}
                className="shrink-0 rounded-md border border-purple-300/40 bg-purple-500/20 px-2 py-0.5 text-[10.5px] font-bold text-purple-100 hover:bg-purple-500/35 hover:text-white transition-colors cursor-pointer"
              >
                Ver Total juegos →
              </button>
            )}
          </div>
        )}
        {points.length === 0 ? (
          <div className="h-[236px] flex flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-semibold text-slate-300">
              {h2hOnly
                ? 'Sin partidos H2H registrados contra este rival en los filtros activos.'
                : 'Sin partidos registrados para esta superficie, nivel rival o período.'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Probá cambiar a «Todas», quitar el filtro de nivel rival o ampliar a «Histórico».
            </p>
          </div>
        ) : chartMode === 'MARGIN_GAUGE' ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center md:h-[236px]">
            <div className="md:col-span-3 flex items-center justify-center">
              <MarginGauge
                pct={lineStats.hitRatePct}
                sideLabel={lineStats.overSideLabel}
                animTriggerKey={animTriggerKey}
              />
            </div>

            <div className="md:col-span-9 h-[236px] flex flex-col min-w-0">
              <div className="relative flex flex-1 min-h-0 gap-1.5">
                {/* Y-axis ticks */}
                <div className="hidden sm:flex flex-col justify-between text-[11px] font-mono font-semibold tabular-nums text-slate-300 pr-1.5 pb-0.5 select-none">
                  {[...yTicks].reverse().map((tk, i) => (
                    <span key={i} className="leading-none text-right">
                      {Math.round(tk)}
                    </span>
                  ))}
                </div>

                {/* Plot */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <div
                    ref={chartAreaRef}
                    onPointerDown={handleChartPointerDown}
                    onPointerMove={handleChartPointerMove}
                    onPointerUp={handleChartPointerUp}
                    onPointerCancel={handleChartPointerUp}
                    data-testid="players-chart-dropzone"
                    aria-label="Gráfico interactivo de barras. Arrastrá verticalmente para mover la línea."
                    className={`relative flex-1 min-h-0 w-full touch-none select-none cursor-ns-resize ${
                      draggingChart ? 'ring-1 ring-[#00C8FF]/45 rounded' : ''
                    }`}
                  >
                    {[0, 33, 66, 100].map((pct) => (
                      <div
                        key={pct}
                        className="absolute inset-x-0 border-t border-white/[0.06] pointer-events-none"
                        style={{ bottom: `${pct}%` }}
                      />
                    ))}

                    {/* Bars + PROY. */}
                    <div className="absolute inset-0 flex items-end justify-between gap-1 px-0.5">
                      {points.map((pt, idx) => {
                        const heightPct = Math.max(
                          6,
                          Math.min(92, ((pt.value - yMin) / ySpan) * 100)
                        );
                        const isOver = metricDef.isBinary
                          ? pt.value >= 100
                          : pt.value > lineValue;
                        const isPush = !metricDef.isBinary && Math.abs(pt.value - lineValue) < 0.001;
                        const barColor = isPush
                          ? 'bg-[#F5B700]'
                          : isOver
                          ? 'bg-gradient-to-t from-[#009E52] to-[#00E676]'
                          : 'bg-gradient-to-t from-[#B91C1C] to-[#FF4D4D]';
                        const isHovered = hoveredIdx === idx;

                        return (
                          <div
                            key={pt.matchId}
                            className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center"
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                          >
                            {pt.isExhibition && (
                              <span className="relative z-30 mb-0.5 rounded bg-[#1E1436] border border-purple-400/55 px-1 py-[1px] text-[8px] font-black leading-none tracking-wide text-purple-200 shadow-sm">
                                EXH
                              </span>
                            )}
                            <span
                              key={`lbl-${animTriggerKey}-${pt.matchId}`}
                              style={{ animationDelay: `${Math.min(idx * 22, 260) + 120}ms` }}
                              className={`relative z-30 px-0.5 rounded bg-[#070D19]/90 text-[11px] font-bold font-mono tabular-nums mb-0.5 leading-tight player-bar-label-in ${
                                isHovered
                                  ? 'text-white'
                                  : isOver
                                  ? 'text-[#00E676]'
                                  : isPush
                                  ? 'text-[#F5B700]'
                                  : 'text-[#FF4D4D]'
                              }`}
                            >
                              {metricDef.format === 'pct' || metricDef.isBinary
                                ? Math.round(pt.value)
                                : pt.value.toFixed(pt.value % 1 === 0 ? 0 : 1)}
                            </span>
                            <div
                              key={`bar-${animTriggerKey}-${pt.matchId}`}
                              className={`relative z-10 w-full max-w-[30px] rounded-t-sm transition-[height,filter] duration-150 player-bar-grow-up ${barColor} ${
                                pt.isExhibition ? 'ring-1 ring-inset ring-purple-300/70' : ''
                              } ${
                                isHovered ? 'brightness-125 ring-1 ring-white/50' : ''
                              }`}
                              style={{
                                height: `${heightPct}%`,
                                animationDelay: `${Math.min(idx * 22, 260)}ms`,
                              }}
                            />
                          </div>
                        );
                      })}

                      {/* Untracked EXH ghost slots (stat not published officially) */}
                      {untrackedExhibitions.map((g) => (
                        <div
                          key={`ghost-${g.matchId}`}
                          className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center pl-0.5"
                          onMouseEnter={() => setHoveredGhostId(g.matchId)}
                          onMouseLeave={() => setHoveredGhostId(null)}
                        >
                          <span className="relative z-30 mb-0.5 rounded bg-[#1E1436] border border-purple-400/55 px-1 py-[1px] text-[8px] font-black leading-none tracking-wide text-purple-200 shadow-sm">
                            EXH
                          </span>
                          <span className="relative z-30 px-0.5 rounded bg-[#070D19] text-[9.5px] font-mono font-bold text-purple-200 mb-0.5 leading-tight">
                            S/D
                          </span>
                          <div
                            className="relative z-10 w-full max-w-[30px] rounded-t-sm border border-dashed border-purple-400/55 bg-purple-500/15 transition-colors hover:bg-purple-500/25"
                            style={{ height: '28%' }}
                          />
                        </div>
                      ))}

                      {/* PROY. striped dashed bar */}
                      <div className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center pl-1 border-l border-dashed border-white/15">
                        <span
                          key={`proy-lbl-${animTriggerKey}`}
                          style={{ animationDelay: `${Math.min(points.length * 22, 260) + 160}ms` }}
                          className={`relative z-30 px-0.5 rounded bg-[#070D19]/90 text-[11px] font-bold font-mono tabular-nums mb-0.5 leading-tight player-bar-label-in ${
                            isProjOver ? 'text-[#00E676]' : 'text-[#FF4D4D]'
                          }`}
                        >
                          {projFormatted}
                        </span>
                        <div
                          key={`proy-bar-${animTriggerKey}`}
                          className={`relative z-10 w-full max-w-[30px] rounded-t-sm border-2 border-dashed player-bar-grow-up ${
                            isProjOver ? 'border-[#00E676]' : 'border-[#FF4D4D]'
                          }`}
                          style={{
                            height: `${Math.max(
                              8,
                              Math.min(92, ((projection.projectedValue - yMin) / ySpan) * 100)
                            )}%`,
                            animationDelay: `${Math.min(points.length * 22, 260) + 40}ms`,
                            backgroundImage: isProjOver
                              ? 'repeating-linear-gradient(45deg, rgba(0,230,118,0.16) 0px, rgba(0,230,118,0.16) 4px, transparent 4px, transparent 8px)'
                              : 'repeating-linear-gradient(45deg, rgba(255,77,77,0.16) 0px, rgba(255,77,77,0.16) 4px, transparent 4px, transparent 8px)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Dashed cutoff line (below labels) + drag pill (above labels) */}
                    <div
                      className="absolute inset-x-0 z-[15] pointer-events-none"
                      style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
                    >
                      <div className="w-full border-t-2 border-dashed border-white/80" />
                    </div>
                    <div
                      className="absolute inset-x-0 z-40 pointer-events-none flex items-center justify-center"
                      style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
                    >
                      <div
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold tabular-nums whitespace-nowrap flex items-center gap-1 border shadow-lg ${
                          draggingChart
                            ? 'bg-[#00C8FF] text-[#060912] border-[#00C8FF]'
                            : 'bg-[#0B1324]/95 text-[#29D3FF] border-[#00C8FF]/60'
                        }`}
                      >
                        <ArrowUpDown className="w-2.5 h-2.5 shrink-0" />
                        <span>Arrastrar línea ({lineFormatted})</span>
                      </div>
                    </div>

                    {/* Hover tooltip */}
                    {hoveredGhost && !draggingChart && (
                      <div className="absolute top-0.5 left-1 z-30 pointer-events-none rounded-lg border border-purple-400/40 bg-[#060912]/95 px-2.5 py-1 shadow-xl text-[11px]">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>vs {hoveredGhost.opponentName}</span>
                          <span className="rounded bg-purple-500/25 border border-purple-400/45 px-1 text-[9px] font-black text-purple-200">
                            EXH
                          </span>
                        </div>
                        <div className="text-slate-300 font-mono tabular-nums">
                          {hoveredGhost.date} · {hoveredGhost.score}
                          {hoveredGhost.durationMinutes ? ` · ${hoveredGhost.durationMinutes}m` : ''} ·{' '}
                          <span className="text-purple-200 font-semibold">
                            {metricDef.label} no publicado
                          </span>
                        </div>
                      </div>
                    )}
                    {!hoveredGhost && hoveredPoint && !draggingChart && (
                      <div className="absolute top-0.5 left-1 z-30 pointer-events-none rounded-lg border border-white/15 bg-[#060912]/95 px-2.5 py-1 shadow-xl text-[11px]">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>
                            vs {hoveredPoint.opponentName}
                            {hoveredPoint.opponentRank ? ` (#${hoveredPoint.opponentRank})` : ''}
                          </span>
                          {hoveredPoint.isExhibition && (
                            <span className="rounded bg-purple-500/25 border border-purple-400/45 px-1 text-[9px] font-black text-purple-200">
                              EXH
                            </span>
                          )}
                        </div>
                        <div className="text-[#94A3B8] font-mono tabular-nums">
                          {hoveredPoint.date} · {hoveredPoint.tournamentName} · {hoveredPoint.score} ·{' '}
                          <span
                            className={`font-bold ${
                              (metricDef.isBinary
                                ? hoveredPoint.value >= 100
                                : hoveredPoint.value >= lineValue)
                                ? 'text-[#00E676]'
                                : 'text-[#FF4D4D]'
                            }`}
                          >
                            {formatRankingMetricValue(hoveredPoint.value, metricDef.format, metricDef.mode)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* X-axis opponent surnames */}
                  <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
                    {points.map((pt) => (
                      <span
                        key={`${pt.matchId}-lbl`}
                        className={`flex-1 min-w-0 text-center text-[11px] font-semibold truncate ${
                          pt.isExhibition ? 'text-purple-200' : 'text-slate-200'
                        }`}
                        title={`${pt.opponentName} · ${pt.date}${pt.isExhibition ? ' (Exh.)' : ''}`}
                      >
                        {pt.opponentShort}
                      </span>
                    ))}
                    {untrackedExhibitions.map((g) => (
                      <span
                        key={`ghost-lbl-${g.matchId}`}
                        className="flex-1 min-w-0 text-center text-[11px] font-semibold text-purple-300/90 truncate pl-0.5"
                        title={`${g.opponentName} · ${g.date} (Exh. sin ${metricDef.label})`}
                      >
                        {g.opponentShort}
                      </span>
                    ))}
                    <span
                      className={`flex-1 min-w-0 text-center text-[11px] font-mono font-bold pl-1 ${
                        isProjOver ? 'text-[#00E676]' : 'text-[#FF4D4D]'
                      }`}
                    >
                      PROY.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* SPLIT DELTA VIEW — h-[236px] diverging bars around lineValue = 0 */
          <div className="h-[236px] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[12px] font-mono text-slate-200">
              <span>
                Split Delta vs Línea{' '}
                <strong className="px-1.5 py-0.5 rounded bg-[#F5B700]/15 border border-[#F5B700]/35 text-[#F5B700] tabular-nums">
                  0 = {lineFormatted}
                </strong>
              </span>
              <span>
                <span className="text-[#00E676] font-bold">▲ Over</span>
                {' · '}
                <span className="text-[#FF4D4D] font-bold">▼ Under</span>
              </span>
            </div>

            <div
              ref={chartAreaRef}
              onPointerDown={handleChartPointerDown}
              onPointerMove={handleChartPointerMove}
              onPointerUp={handleChartPointerUp}
              onPointerCancel={handleChartPointerUp}
              data-testid="players-split-delta-chart"
              aria-label="Gráfico Split Delta divergente alrededor de la línea activa"
              className="relative flex-1 min-h-0 w-full touch-none select-none cursor-ns-resize my-1"
            >
              <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-white/70 z-20 pointer-events-none" />
              <div className="absolute inset-0 flex items-stretch justify-between gap-1 px-0.5 z-10">
                {points.map((pt, idx) => {
                  const diff = pt.value - lineValue;
                  const pct = Math.min(40, Math.max(5, (Math.abs(diff) / maxAbsDelta) * 40));
                  const positive = diff >= 0;

                  return (
                    <div
                      key={pt.matchId}
                      className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      {positive ? (
                        <>
                          <div
                            key={`sd-pos-${animTriggerKey}-${pt.matchId}`}
                            className="absolute bottom-1/2 w-full max-w-[30px] rounded-t-sm bg-gradient-to-t from-[#009E52] to-[#00E676] player-bar-grow-up"
                            style={{
                              height: `${pct}%`,
                              animationDelay: `${Math.min(idx * 22, 260)}ms`,
                            }}
                          />
                          <span
                            key={`sd-pos-lbl-${animTriggerKey}-${pt.matchId}`}
                            className="absolute z-20 text-[10px] font-mono font-bold tabular-nums text-[#00E676] pointer-events-none player-bar-label-in"
                            style={{
                              bottom: `calc(50% + ${pct}% + 2px)`,
                              animationDelay: `${Math.min(idx * 22, 260) + 120}ms`,
                            }}
                          >
                            +{diff.toFixed(1)}
                          </span>
                        </>
                      ) : (
                        <>
                          <div
                            key={`sd-neg-${animTriggerKey}-${pt.matchId}`}
                            className="absolute top-1/2 w-full max-w-[30px] rounded-b-sm bg-gradient-to-b from-[#B91C1C] to-[#FF4D4D] player-bar-grow-down"
                            style={{
                              height: `${pct}%`,
                              animationDelay: `${Math.min(idx * 22, 260)}ms`,
                            }}
                          />
                          <span
                            key={`sd-neg-lbl-${animTriggerKey}-${pt.matchId}`}
                            className="absolute z-20 text-[10px] font-mono font-bold tabular-nums text-[#FF4D4D] pointer-events-none player-bar-label-in"
                            style={{
                              top: `calc(50% + ${pct}% + 2px)`,
                              animationDelay: `${Math.min(idx * 22, 260) + 120}ms`,
                            }}
                          >
                            {diff.toFixed(1)}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}

                {untrackedExhibitions.map((g) => (
                  <div
                    key={`sd-ghost-${g.matchId}`}
                    className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center pl-0.5"
                    onMouseEnter={() => setHoveredGhostId(g.matchId)}
                    onMouseLeave={() => setHoveredGhostId(null)}
                  >
                    <div className="relative z-20 rounded border border-dashed border-purple-400/55 bg-purple-500/15 px-1 py-0.5 text-[9px] font-mono font-bold text-purple-200 leading-none">
                      EXH
                    </div>
                  </div>
                ))}

                <div className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center pl-1 border-l border-dashed border-white/15">
                  {(() => {
                    const proyPct = Math.min(40, Math.max(6, (Math.abs(projDelta) / maxAbsDelta) * 40));
                    const proyDelay = Math.min(points.length * 22, 260) + 40;
                    return projDelta >= 0 ? (
                      <>
                        <div
                          key={`sd-proy-pos-${animTriggerKey}`}
                          className="absolute bottom-1/2 w-full max-w-[30px] rounded-t-sm border-2 border-dashed border-[#00E676] bg-[#00E676]/18 player-bar-grow-up"
                          style={{
                            height: `${proyPct}%`,
                            animationDelay: `${proyDelay}ms`,
                          }}
                        />
                        <span
                          key={`sd-proy-pos-lbl-${animTriggerKey}`}
                          className="absolute z-20 text-[10px] font-mono font-bold tabular-nums text-[#00E676] pointer-events-none player-bar-label-in"
                          style={{
                            bottom: `calc(50% + ${proyPct}% + 2px)`,
                            animationDelay: `${proyDelay + 120}ms`,
                          }}
                        >
                          +{projDelta.toFixed(1)}
                        </span>
                      </>
                    ) : (
                      <>
                        <div
                          key={`sd-proy-neg-${animTriggerKey}`}
                          className="absolute top-1/2 w-full max-w-[30px] rounded-b-sm border-2 border-dashed border-[#FF4D4D] bg-[#FF4D4D]/18 player-bar-grow-down"
                          style={{
                            height: `${proyPct}%`,
                            animationDelay: `${proyDelay}ms`,
                          }}
                        />
                        <span
                          key={`sd-proy-neg-lbl-${animTriggerKey}`}
                          className="absolute z-20 text-[10px] font-mono font-bold tabular-nums text-[#FF4D4D] pointer-events-none player-bar-label-in"
                          style={{
                            top: `calc(50% + ${proyPct}% + 2px)`,
                            animationDelay: `${proyDelay + 120}ms`,
                          }}
                        >
                          {projDelta.toFixed(1)}
                        </span>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1 px-0.5">
              {points.map((pt) => (
                <span
                  key={`${pt.matchId}-sd-lbl`}
                  className={`flex-1 min-w-0 text-center text-[11px] font-semibold truncate ${
                    pt.isExhibition ? 'text-purple-200' : 'text-slate-200'
                  }`}
                >
                  {pt.opponentShort}
                </span>
              ))}
              {untrackedExhibitions.map((g) => (
                <span
                  key={`sd-ghost-lbl-${g.matchId}`}
                  className="flex-1 min-w-0 text-center text-[11px] font-semibold text-purple-300/90 truncate pl-0.5"
                >
                  {g.opponentShort}
                </span>
              ))}
              <span
                className={`flex-1 min-w-0 text-center text-[11px] font-mono font-bold pl-1 ${
                  projDelta >= 0 ? 'text-[#00E676]' : 'text-[#FF4D4D]'
                }`}
              >
                PROY.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* FILA 4: Ajustador de línea 3-en-1 sincronizado */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-3 flex items-center justify-between bg-[#080F1E] border border-white/10 rounded-xl p-1">
          <button
            type="button"
            onClick={stepDown}
            aria-label="Reducir línea"
            className={`h-9 w-9 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 ${NEON_SECONDARY_INACTIVE}`}
          >
            <Minus className="w-4 h-4" />
          </button>
          <span
            data-testid="active-line-value"
            className="text-lg font-bold font-mono text-white tabular-nums"
          >
            {lineFormatted}
          </span>
          <button
            type="button"
            onClick={stepUp}
            aria-label="Aumentar línea"
            className={`h-9 w-9 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 ${NEON_SECONDARY_INACTIVE}`}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={scrubberRef}
          role="slider"
          tabIndex={0}
          aria-label="Arrastrar para ajustar línea"
          aria-valuemin={lineRange.min}
          aria-valuemax={lineRange.max}
          aria-valuenow={lineValue}
          onPointerDown={handleScrubberPointerDown}
          onPointerMove={handleScrubberPointerMove}
          onPointerUp={handleScrubberPointerUp}
          onPointerCancel={handleScrubberPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              stepDown();
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              stepUp();
            }
          }}
          className="md:col-span-9 bg-[#080F1E] border border-white/10 rounded-xl px-4 h-11 flex flex-col justify-center gap-1.5 cursor-ew-resize touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF]"
        >
          <div className="pointer-events-none flex items-center justify-between text-[11.5px] font-mono text-slate-200 leading-none">
            <span className="tabular-nums font-semibold">{lineRange.min}</span>
            <span className="inline-flex items-center gap-1 font-sans font-semibold text-slate-100">
              <ChevronLeft className="w-3.5 h-3.5 text-[#29D3FF]" />
              <span>Arrastrar para ajustar línea</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#29D3FF]" />
            </span>
            <span className="tabular-nums font-semibold">{lineRange.max}</span>
          </div>
          <div className="relative w-full h-1.5 rounded-full bg-white/12">
            <div
              className="absolute left-0 top-0 bottom-0 rounded-full bg-[#00C8FF]"
              style={{ width: `${scrubberPct}%` }}
            />
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#00C8FF] border-2 border-[#060912] shadow-[0_0_12px_rgba(0,200,255,0.8)] transition-transform ${
                draggingScrubber ? 'scale-125' : ''
              }`}
              style={{ left: `${scrubberPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* FILA 5: Footer compacto de proyección de rival */}
      {matchupFooter}
    </div>
  );
};
