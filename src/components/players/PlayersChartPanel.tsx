import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Minus,
  Plus,
} from 'lucide-react';
import type {
  LineOutcomeSummary,
  LineRangeConfig,
  PlayerChartPoint,
  ProjectionSummary,
  RivalTierId,
  UntrackedExhibitionSlot,
} from '../../engine/playersModuleEngine';
import type {
  LiveSurfaceKey,
  MetricDefinition,
  PlayerMatchPerspective,
  PlayerRecord,
  RankingStatsWindowKey,
} from '../../types/rapid';
import {
  buildPlayersTemporalBuckets,
  clampLineValue,
  computeSurfaceAndRivalChartBreakdown,
  formatLineValue,
} from '../../engine/playersModuleEngine';
import { formatRankingMetricValue, getMetricDef } from '../../engine/metricsCatalog';
import { resolvePlayerStatsAggregate } from '../../engine/analyticsEngine';
import { TopIndexTripleRingGauge } from '../TopIndexTripleRingGauge';
import { TelemetrySplineChart } from './TelemetrySplineChart';
import { TopIndexSplineChart } from '../TopIndexSplineChart';
import { TopIndexRangeChart } from '../TopIndexRangeChart';
import type { AccordionBarPoint } from '../../engine/topIndexAccordionAnalytics';
import { formatReadableDateEs } from '../../engine/physicalTelemetry';

export type ChartViewMode =
  | 'MARGIN_GAUGE'
  | 'SPLIT_DELTA'
  | 'TELEMETRY_CURVE'
  | 'TOP_INDEX_CURVE';

interface PlayersChartPanelProps {
  playerId?: string;
  player?: PlayerRecord | null;
  filteredMatches?: PlayerMatchPerspective[];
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
  isHistoryLoading?: boolean;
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
  { id: null, label: 'Todos' },
  { id: 'TOP_1_10', label: 'Top 10' },
  { id: 'TOP_11_30', label: 'Top 11-30' },
  { id: 'TOP_31_50', label: 'Top 31-50' },
  { id: 'TOP_51_PLUS', label: '51+' },
];

const L12_SUMMARY_METRIC_KEYS: readonly string[] = [
  'dominanceRatio',
  'spwPct',
  'rpwPct',
  'holdPct',
  'breakPct',
  'firstServeInPct',
  'firstServeWonPct1',
  'secondServeWonPct1',
  'bpSavedPct',
  'bpConvertedPct1',
  'winRatePct',
  'tiebreaksPerMatch',
];

function formatHeaderDelta(delta: number, metricDef: MetricDefinition): string {
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.005) return '0,0';
  const abs = Math.abs(delta);
  const decimals =
    metricDef.format === 'pct' || metricDef.isBinary
      ? 1
      : abs >= 10
      ? 1
      : metricDef.key === 'tiebreaksPerMatch'
      ? 2
      : 1;
  return `${delta > 0 ? '+' : '-'}${abs.toFixed(decimals).replace('.', ',')}`;
}

export const PlayersChartPanel: React.FC<PlayersChartPanelProps> = ({
  playerId = '',
  player = null,
  filteredMatches = [],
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
  baselineAvg,
  activeRivalTierLabel = null,
  untrackedExhibitions = [],
  isHistoryLoading = false,
  onQuickSwitchMetric,
  matchupFooter,
}) => {
  const chartBreakdowns = React.useMemo(
    () =>
      computeSurfaceAndRivalChartBreakdown(
        player,
        metricDef,
        surface,
        Number.isFinite(baselineAvg) && baselineAvg > 0 ? baselineAvg : null
      ),
    [player, metricDef, surface, baselineAvg]
  );
  const chartAreaRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const [draggingChart, setDraggingChart] = useState(false);
  const [draggingScrubber, setDraggingScrubber] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredGhostId, setHoveredGhostId] = useState<string | null>(null);
  const [selectedIndexBarId, setSelectedIndexBarId] = useState<string | null>(null);
  const [hoveredIndexBar, setHoveredIndexBar] = useState<AccordionBarPoint | null>(null);
  const hoveredGhost =
    hoveredGhostId ? untrackedExhibitions.find((g) => g.matchId === hoveredGhostId) ?? null : null;

  const l12Agg =
    points.length === 0 && !h2hOnly && player
      ? resolvePlayerStatsAggregate(player, surface)
      : null;
  const l12ActiveVal = l12Agg?.metrics[metricDef.key] ?? null;
  const isL12Fallback = points.length === 0 && !h2hOnly && l12Agg !== null;
  const l12IsExactSurface = Boolean(
    isL12Fallback &&
      player?.playerStatsBySurface &&
      (surface === 'All'
        ? player.playerStatsBySurface.All
        : player.playerStatsBySurface[surface])
  );
  const l12ActiveFormatted =
    l12ActiveVal !== null
      ? formatRankingMetricValue(l12ActiveVal, metricDef.format, metricDef.mode)
      : 'N/D';
  const l12SampleCount = l12Agg?.sampleMatches ?? null;

  const animTriggerKey = `${playerId}|${metricDef.key}|${period}|${surface}|${h2hOnly ? '1' : '0'}|${selectedRivalTier ?? 'ALL'}`;
  const lineFormatted = formatLineValue(lineValue, metricDef);
  const avgFormatted = isL12Fallback
    ? l12ActiveFormatted
    : formatRankingMetricValue(lineStats.avg, metricDef.format, metricDef.mode);
  const projFormatted = formatRankingMetricValue(projection.projectedValue, metricDef.format, metricDef.mode);

  const allBarValues = [...points.map((p) => p.value), projection.projectedValue, lineValue];
  const rawMax = allBarValues.length > 0 ? Math.max(...allBarValues, 1) : 10;
  const rawMin = allBarValues.length > 0 ? Math.min(...allBarValues, 0) : 0;
  const yMin = metricDef.isBinary ? 0 : rawMin < 0 ? Math.floor(rawMin - 1) : 0;
  const yMax = metricDef.isBinary ? 115 : Math.max(yMin + 2, Math.ceil(rawMax * 1.18));
  const ySpan = Math.max(yMax - yMin, 1);

  const linePercentFromBottom = Math.max(6, Math.min(92, ((lineValue - yMin) / ySpan) * 100));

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
    if (chartMode === 'MARGIN_GAUGE' || chartMode === 'TELEMETRY_CURVE') {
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

  const yTicks = metricDef.isBinary
    ? [0, 100]
    : [0, 0.33, 0.66, 1].map((t) => yMin + t * ySpan);
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const isHitRatePositive = lineStats.hitRatePct >= 50;
  const pointRingBars = points.map((p) => ({ value: p.value, hasData: true }));
  const isDeltaNeg = metricDelta < -0.005;
  const isDeltaPos = metricDelta > 0.005;
  const headerDeltaText = formatHeaderDelta(metricDelta, metricDef);

  const isProjOver = metricDef.isBinary
    ? projection.projectedValue >= 50
    : projection.projectedValue >= lineValue;

  const kpiCards = isL12Fallback
    ? [
        {
          label: 'PROMEDIO L12',
          value: avgFormatted,
          accent: '#0EA5E9',
          topTint: 'rgba(14,165,233,0.10)',
          valueColor: '#F8FAFC',
        },
        {
          label: 'MUESTRA',
          value: l12SampleCount != null && l12SampleCount > 0 ? String(l12SampleCount) : '—',
          accent: '#8B5CF6',
          topTint: 'rgba(139,92,246,0.10)',
          valueColor: '#F8FAFC',
        },
        {
          label: 'DR',
          value:
            l12Agg?.metrics.dominanceRatio != null
              ? l12Agg.metrics.dominanceRatio.toFixed(2)
              : 'N/D',
          accent: '#10B981',
          topTint: 'rgba(16,185,129,0.10)',
          valueColor: '#34D399',
        },
        {
          label: '% HOLD',
          value:
            l12Agg?.metrics.holdPct != null ? `${l12Agg.metrics.holdPct.toFixed(1)}%` : 'N/D',
          accent: '#0EA5E9',
          topTint: 'rgba(14,165,233,0.10)',
          valueColor: '#38BDF8',
        },
        {
          label: '% BREAK',
          value:
            l12Agg?.metrics.breakPct != null ? `${l12Agg.metrics.breakPct.toFixed(1)}%` : 'N/D',
          accent: '#F59E0B',
          topTint: 'rgba(245,158,11,0.10)',
          valueColor: '#FBBF24',
        },
        {
          label: 'GAN %',
          value:
            l12Agg?.metrics.winRatePct != null
              ? `${Math.round(l12Agg.metrics.winRatePct)}%`
              : 'N/D',
          accent: '#10B981',
          topTint: 'rgba(16,185,129,0.10)',
          valueColor: '#34D399',
        },
      ]
    : [
        {
          label: 'PROMEDIO',
          value: avgFormatted,
          accent: '#0EA5E9',
          topTint: 'rgba(14,165,233,0.10)',
          valueColor: '#F8FAFC',
        },
        {
          label: 'ACIERTOS',
          value: String(lineStats.hits),
          accent: '#10B981',
          topTint: 'rgba(16,185,129,0.10)',
          valueColor: '#34D399',
        },
        {
          label: 'FALLOS',
          value: String(lineStats.misses),
          accent: '#F43F5E',
          topTint: 'rgba(244,63,94,0.10)',
          valueColor: '#FB7185',
        },
        {
          label: 'MUESTRA',
          value: String(lineStats.sample),
          accent: '#8B5CF6',
          topTint: 'rgba(139,92,246,0.10)',
          valueColor: '#F8FAFC',
        },
        {
          label: 'FRECUENCIA',
          value: lineStats.frequencyLabel,
          accent: '#10B981',
          topTint: 'rgba(16,185,129,0.10)',
          valueColor: '#34D399',
        },
        {
          label: 'LÍNEA',
          value: lineFormatted,
          accent: '#F59E0B',
          topTint: 'rgba(245,158,11,0.10)',
          valueColor: '#FBBF24',
        },
      ];

  // Dynamic short X-axis label budget so bars never collide at 1280px or 1440px
  const totalSlots = points.length + untrackedExhibitions.length + 1;
  const maxChars = totalSlots >= 18 ? 3 : totalSlots >= 15 ? 4 : totalSlots >= 12 ? 5 : 8;
  const compactName = (raw: string) =>
    raw.length > maxChars ? raw.slice(0, maxChars) : raw;

  return (
    <div className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-4 flex flex-col justify-start gap-3 shadow-[0_14px_36px_rgba(0,0,0,0.6)] min-w-0 h-full">
      {/* 1px centered top specular hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/45 to-transparent z-10"
      />

      {/* 3 Ambient Chromatic Aurora Layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-16 w-[420px] h-[240px] rounded-full bg-[#10B981]/12 blur-[95px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/3 -translate-x-1/4 -translate-y-1/4 w-[380px] h-[220px] rounded-full bg-[#0EA5E9]/12 blur-[90px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-12 w-[340px] h-[220px] rounded-full bg-[#8B5CF6]/12 blur-[95px]"
      />

      {/* ROW 1: Metric Header | Window Segmented Control | Hit Rate */}
      <div className="relative z-10 flex flex-col gap-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
          {/* Left: Title + Delta Pill + Subtitle */}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-nowrap overflow-hidden h-[28px]">
              <h3 className="text-[20px] font-black text-[#F8FAFC] tracking-tight leading-none truncate">
                {metricDef.label}
              </h3>
              {isL12Fallback ? (
                <span className="inline-flex items-center gap-1 rounded-[6px] px-2 py-[2px] text-[11px] font-extrabold tabular-nums whitespace-nowrap border bg-[#00F5B8]/12 border-[#00F5B8]/45 text-[#00F5B8]">
                  <span>L12</span>
                  {l12SampleCount != null && l12SampleCount > 0 && (
                    <span className="text-[#94A3B8] font-bold">· n={l12SampleCount}</span>
                  )}
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-[6px] px-2 py-[2px] text-[12px] font-bold tabular-nums whitespace-nowrap border ${
                    isDeltaNeg
                      ? 'bg-[#F43F5E]/20 border-[#F43F5E]/55 text-[#FDA4AF]'
                      : isDeltaPos
                      ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#6EE7B7]'
                      : 'bg-[#111B2E] border-[#334155] text-[#CBD5E1]'
                  }`}
                >
                  <span>{isDeltaNeg ? '▾' : isDeltaPos ? '▴' : '·'}</span>
                  <span>{headerDeltaText}</span>
                </span>
              )}
              {activeRivalTierLabel && (
                <span className="inline-flex items-center px-2 py-[2px] rounded-[6px] bg-[#0EA5E9]/15 border border-[#0EA5E9]/45 text-[11.5px] font-bold text-[#38BDF8] shrink-0 whitespace-nowrap">
                  {activeRivalTierLabel}
                </span>
              )}
            </div>
            <p className="mt-1 h-[18px] text-[13px] text-[#94A3B8] leading-snug truncate">
              {metricDef.description}
            </p>
          </div>

          {/* Center & Right: Window Toggle + Hit Rate */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between xl:justify-end gap-2.5 sm:gap-3 shrink-0">
            <div
              role="group"
              aria-label="Período de análisis"
              className="inline-flex flex-wrap items-center min-h-[32px] rounded-lg bg-[#0B1120] border border-white/[0.08] p-0.5 gap-[1px]"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onPeriodChange(opt.id)}
                    aria-pressed={active}
                    className={`h-[26px] px-2.5 rounded-[6px] text-[12px] xl:text-[12.5px] whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#00F5B8] text-[#050A14] font-extrabold shadow-[0_1px_8px_rgba(0,245,184,0.3)]'
                        : 'text-slate-400 font-medium hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onToggleH2H}
                aria-pressed={h2hOnly}
                title={
                  hasSelectedRival
                    ? 'Filtrar por enfrentamientos directos (H2H)'
                    : 'Elegí un rival para filtrar por H2H'
                }
                className={`h-[26px] px-2.5 rounded-[6px] text-[12px] xl:text-[12.5px] whitespace-nowrap transition-all cursor-pointer ${
                  h2hOnly
                    ? 'bg-[#2563EB] text-white font-bold shadow-[0_1px_6px_rgba(37,99,235,0.35)]'
                    : 'text-slate-400 font-medium hover:text-white'
                }`}
              >
                H2H
              </button>
            </div>

            <div className="text-left sm:text-right shrink-0">
              {isL12Fallback ? (
                <>
                  <div className="text-[28px] font-black tabular-nums whitespace-nowrap leading-none text-[#00F5B8] drop-shadow-[0_0_12px_rgba(0,245,184,0.3)]">
                    {l12ActiveFormatted}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {l12IsExactSurface
                      ? SURFACE_OPTIONS.find((s) => s.id === surface)?.label ?? 'Todas'
                      : 'General'}{' '}
                    · Últimos 12m{l12SampleCount != null && l12SampleCount > 0 ? ` · n=${l12SampleCount}` : ''}
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={`text-[28px] font-black tabular-nums whitespace-nowrap leading-none ${
                      isHitRatePositive
                        ? 'text-[#10B981] drop-shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                        : 'text-[#F43F5E] drop-shadow-[0_0_12px_rgba(244,63,94,0.4)]'
                    }`}
                  >
                    {lineStats.hitRatePct.toFixed(1)}%
                  </div>
                  <div className="mt-1 text-[12px] text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {lineStats.hits} / {lineStats.sample} · {lineStats.overSideLabel} {lineFormatted} · n={lineStats.sample}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ROW 2: Surface & Rival Tier Segmented Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Superficie"
            className="inline-flex items-center h-[30px] rounded-lg bg-[#0B1120] border border-white/[0.08] p-0.5 gap-[1px]"
          >
            {SURFACE_OPTIONS.map((opt) => {
              const active = surface === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSurfaceChange(opt.id)}
                  aria-pressed={active}
                  className={`h-full px-2.5 rounded-[6px] text-[12.5px] whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white font-bold shadow-[0_1px_6px_rgba(37,99,235,0.35)]'
                      : 'text-slate-400 font-medium hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[12.5px] font-semibold text-slate-500 whitespace-nowrap">
              Nivel Rival:
            </span>
            <div
              role="group"
              aria-label="Nivel del rival"
              className="inline-flex items-center h-[30px] rounded-lg bg-[#0B1120] border border-white/[0.08] p-0.5 gap-[1px]"
            >
              {RIVAL_TIER_OPTIONS.map((opt) => {
                const active = selectedRivalTier === opt.id;
                return (
                  <button
                    key={opt.id ?? 'ALL'}
                    type="button"
                    onClick={() => onSelectRivalTier(opt.id)}
                    aria-pressed={active}
                    className={`h-full px-2.5 rounded-[6px] text-[12.5px] whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white font-bold shadow-[0_1px_6px_rgba(37,99,235,0.35)]'
                        : 'text-slate-400 font-medium hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: 6 KPI Capsules (h=62px) with 8% top tint & 2.5px glowing bottom strip */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[10px]">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#0F172A]/70 border border-white/[0.06] rounded-xl px-3.5 py-2.5 flex flex-col justify-center gap-1 min-w-0"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 leading-none truncate">
              {kpi.label}
            </span>
            <span
              className="text-[20px] font-bold tabular-nums whitespace-nowrap leading-none"
              style={{ color: kpi.valueColor }}
            >
              {kpi.value}
            </span>
          </div>
        ))}
      </div>

      {/* ROW 4: Chart & Triple Ring Gauge Stage (EXH notice relocated below Row 6 to prevent vertical jump) */}
      <div className="relative z-10 min-w-0 min-h-[236px]">
        {points.length === 0 ? (
          isL12Fallback && l12Agg ? (
            <div
              data-testid="players-l12-summary"
              className="rounded-[12px] bg-[#0D1526]/70 border border-[#1E293B] p-3.5 flex flex-col gap-3"
            >
              {/* Header: Active L12 metric + Surface splits */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 pb-2.5 border-b border-white/[0.06]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#00F5B8]">
                      Resumen real · Últimos 12 meses
                    </span>
                    {isHistoryLoading && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#0EA5E9]/15 border border-[#0EA5E9]/45 text-[10.5px] font-semibold text-[#38BDF8]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
                        Cargando últimos partidos reales...
                      </span>
                    )}
                    {!l12IsExactSurface && surface !== 'All' && (
                      <span className="px-2 py-0.5 rounded-[5px] bg-[#F59E0B]/12 border border-[#F59E0B]/35 text-[10.5px] font-semibold text-[#FBBF24]">
                        Sin desglose en {SURFACE_OPTIONS.find((s) => s.id === surface)?.label}, mostrando General
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-[30px] font-black text-white tabular-nums leading-none">
                      {l12ActiveFormatted}
                    </span>
                    <span className="text-[13px] font-semibold text-[#94A3B8]">
                      {metricDef.label}
                      {l12SampleCount != null && l12SampleCount > 0
                        ? ` · ${l12SampleCount} partidos`
                        : ''}
                    </span>
                  </div>
                </div>

                {/* Surface split capsules */}
                <div className="grid grid-cols-4 gap-1.5 shrink-0">
                  {SURFACE_OPTIONS.map((opt) => {
                    const surfStats = player?.playerStatsBySurface?.[opt.id];
                    const surfVal = surfStats?.metrics[metricDef.key] ?? null;
                    const surfFormatted =
                      surfVal !== null
                        ? formatRankingMetricValue(surfVal, metricDef.format, metricDef.mode)
                        : '—';
                    const isActive = surface === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSurfaceChange(opt.id)}
                        className={`rounded-[8px] px-2.5 py-1.5 border text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#0EA5E9]/18 border-[#0EA5E9]/65'
                            : 'bg-[#0B1220]/80 border-[#1E293B] hover:border-[#334155]'
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8] leading-none">
                          {opt.label}
                        </div>
                        <div
                          className={`mt-1 text-[13.5px] font-extrabold tabular-nums leading-none ${
                            surfVal !== null ? 'text-[#F8FAFC]' : 'text-[#475569]'
                          }`}
                        >
                          {surfFormatted}
                        </div>
                        <div className="mt-0.5 text-[9.5px] text-[#64748B] tabular-nums leading-none">
                          {surfStats?.sampleMatches ? `n=${surfStats.sampleMatches}` : 'Sin datos'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Core real L12 serve / return / profile metrics grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
                {L12_SUMMARY_METRIC_KEYS.map((key) => {
                  const def = getMetricDef(key);
                  const val = l12Agg.metrics[key] ?? null;
                  const formatted = formatRankingMetricValue(val, def.format, def.mode);
                  const isActive = key === metricDef.key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onQuickSwitchMetric?.(key)}
                      className={`rounded-[10px] px-3 py-2 border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0EA5E9]/15 border-[#0EA5E9]/55'
                          : 'bg-[#0B1220]/85 border-white/[0.06] hover:border-[#334155]'
                      }`}
                    >
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8] truncate leading-none">
                        {def.shortLabel}
                      </div>
                      <div
                        className={`mt-1.5 text-[16px] font-extrabold tabular-nums leading-none ${
                          val === null
                            ? 'text-[#475569]'
                            : key === 'dominanceRatio' || key === 'winRatePct'
                            ? 'text-[#34D399]'
                            : 'text-[#F8FAFC]'
                        }`}
                      >
                        {formatted}
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11.5px] text-[#64748B] leading-snug">
                Promedios reales de TennisStats (últimos 12 meses). La evolución partido a partido no se incluye en <span className="text-[#94A3B8] font-medium">/player-stats</span>.
              </p>
            </div>
          ) : (
            <div className="h-[228px] rounded-[12px] bg-[#0D1526]/40 border border-[#1E293B]/60 flex flex-col items-center justify-center text-center px-4 gap-2">
              <p className="text-[14px] font-bold text-[#CBD5E1]">
                {h2hOnly
                  ? 'Sin partidos H2H registrados contra este rival en los filtros activos.'
                  : 'Sin partidos registrados para esta superficie, nivel rival o período.'}
              </p>
              <p className="text-[13px] text-[#64748B]">
                Probá cambiar a «Todas», quitar el filtro de nivel rival o ampliar a «Histórico».
              </p>
              {(surface !== 'All' || selectedRivalTier !== null) && (
                <div className="mt-1 flex items-center gap-2">
                  {surface !== 'All' && (
                    <button
                      type="button"
                      onClick={() => onSurfaceChange('All')}
                      className="h-7 px-3 rounded-lg bg-[#2563EB]/20 border border-[#38BDF8]/45 text-xs font-semibold text-[#7DD3FC] hover:bg-[#2563EB]/30 transition-colors cursor-pointer"
                    >
                      Ver Todas las superficies
                    </button>
                  )}
                  {selectedRivalTier !== null && (
                    <button
                      type="button"
                      onClick={() => onSelectRivalTier(null)}
                      className="h-7 px-3 rounded-lg bg-white/[0.06] border border-white/[0.14] text-xs font-semibold text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                    >
                      Quitar filtro de rival
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        ) : (period === 'SEASON' || period === 'ALL') && !h2hOnly && player ? (
          (() => {
            const grouped = buildPlayersTemporalBuckets(
              player,
              metricDef,
              period,
              surface,
              lineValue,
              filteredMatches,
              selectedRivalTier
            );
            const activeBuckets = grouped.buckets.filter((b) => b.hasData);
            const allRangeVals = [
              lineValue,
              projection.projectedValue,
              ...activeBuckets.flatMap((b) => [b.value, b.min ?? b.value, b.max ?? b.value]),
            ].filter((v) => Number.isFinite(v));
            const rMin = allRangeVals.length > 0 ? Math.min(0, ...allRangeVals) : 0;
            const rMax = allRangeVals.length > 0 ? Math.max(...allRangeVals, 1) : 10;
            const gYMin = rMin < 0 ? Math.floor(rMin - 1) : 0;
            const gYMax = Math.max(gYMin + 2, Math.ceil(rMax * 1.18));

            const pinned =
              selectedIndexBarId !== null
                ? grouped.buckets.find((b) => b.matchId === selectedIndexBarId && b.hasData) ?? null
                : null;
            const inspected =
              pinned ?? (hoveredIndexBar && hoveredIndexBar.hasData !== false ? hoveredIndexBar : null);

            const hitsInBuckets = activeBuckets.filter((b) => b.isHit).length;

            return (
              <div
                className="grid grid-cols-1 md:grid-cols-[202px_minmax(0,1fr)] gap-2 items-start min-h-[236px]"
                data-testid="players-grouped-temporal-chart"
                data-period={period}
              >
                <div className="shrink-0 flex items-center justify-center md:justify-start md:-ml-2 md:h-[236px]">
                  <TopIndexTripleRingGauge
                    testId="chart-triple-ring-gauge"
                    bars={grouped.buckets}
                    avg={lineStats.avg}
                    metricDef={metricDef}
                    period={period}
                    size={208}
                    animationKey={animTriggerKey}
                  />
                </div>

                <div className="min-w-0 w-full flex flex-col justify-center">
                  <div className="mb-1 flex items-center justify-between gap-2 text-[12px] text-[#94A3B8]">
                    <span className="font-semibold text-[#CBD5E1]">{grouped.label}</span>
                    <span className="tabular-nums whitespace-nowrap">
                      {hitsInBuckets} / {activeBuckets.length}{' '}
                      {period === 'SEASON' ? 'meses' : 'años'} sobre línea {lineFormatted}
                    </span>
                  </div>

                  <TopIndexRangeChart
                    bars={grouped.buckets}
                    metricDef={metricDef}
                    minAxis={gYMin}
                    maxAxis={gYMax}
                    threshold={lineValue}
                    projectionValue={projection.projectedValue}
                    selectedBarId={selectedIndexBarId}
                    hoveredBarId={hoveredIndexBar?.matchId ?? null}
                    onSelectBar={(barId) =>
                      setSelectedIndexBarId((prev) => (prev === barId ? null : barId))
                    }
                    onHoverBar={setHoveredIndexBar}
                  />

                  {inspected && (
                    <div
                      role="region"
                      aria-label="Detalle del período seleccionado"
                      className="mt-1.5 rounded-lg border border-[#1E293B] bg-[#070E1A]/95 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="text-white font-bold whitespace-nowrap">
                          {inspected.fullLabel}
                        </span>
                        <span className="text-[#94A3B8] tabular-nums whitespace-nowrap">
                          {inspected.matchesCount ?? 0} part.
                          {inspected.wins !== undefined && inspected.losses !== undefined
                            ? ` (${inspected.wins}V–${inspected.losses}D)`
                            : ''}
                        </span>
                        {inspected.min !== undefined && inspected.max !== undefined && (
                          <span className="text-[#CBD5E1] tabular-nums whitespace-nowrap">
                            Rango: {formatRankingMetricValue(inspected.min, metricDef.format, metricDef.mode)}–{formatRankingMetricValue(inspected.max, metricDef.format, metricDef.mode)}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-extrabold tabular-nums whitespace-nowrap ${
                          inspected.isHit ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        Prom. {formatRankingMetricValue(inspected.value, metricDef.format, metricDef.mode)}{' '}
                        {metricDef.shortLabel}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        ) : chartMode === 'MARGIN_GAUGE' ? (
          <div className="grid grid-cols-1 md:grid-cols-[202px_minmax(0,1fr)] gap-2 items-center min-h-[236px] md:h-[236px]">
            <div className="shrink-0 flex items-center justify-center md:justify-start md:-ml-2 md:h-[236px]">
              <TopIndexTripleRingGauge
                testId="chart-triple-ring-gauge"
                bars={pointRingBars}
                avg={lineStats.avg}
                metricDef={metricDef}
                period={period}
                size={208}
                animationKey={animTriggerKey}
              />
            </div>

            <div className="h-[228px] flex flex-col min-w-0">
              <div className="relative flex flex-1 min-h-0 gap-1.5">
                {/* Y-axis ticks */}
                <div className="hidden sm:flex flex-col justify-between text-[11.5px] font-semibold tabular-nums text-[#64748B] pr-0.5 pb-0.5 select-none">
                  {[...yTicks].reverse().map((tk, i) => (
                    <span key={i} className="leading-none text-right">
                      {metricDef.isBinary ? (tk >= 50 ? '1' : '0') : Math.round(tk)}
                    </span>
                  ))}
                </div>

                {/* Plot with dedicated right gutter for amber laser pill */}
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
                      draggingChart ? 'ring-1 ring-[#F59E0B]/50 rounded-[8px]' : ''
                    }`}
                  >
                    {/* Dotted horizontal gridlines */}
                    {[0, 33, 66, 100].map((pct) => (
                      <div
                        key={pct}
                        className="absolute left-0 right-[58px] border-t border-dotted border-[#1E293B] pointer-events-none"
                        style={{ bottom: `${pct}%` }}
                      />
                    ))}

                    {/* Bars + EXH Ghosts + PROY. (inside pr-[58px] so amber pill NEVER overlaps) */}
                    <div className="absolute inset-y-0 left-0 right-[58px] flex items-end justify-between gap-[4px] xl:gap-[5px] px-0.5">
                      {points.map((pt, idx) => {
                        const heightPct = metricDef.isBinary
                          ? pt.value >= 50
                            ? 78
                            : 10
                          : Math.max(
                              8,
                              Math.min(86, ((pt.value - yMin) / ySpan) * 100)
                            );
                        const isOver = metricDef.isBinary
                          ? pt.value >= 50
                          : pt.value > lineValue;
                        const isPush = !metricDef.isBinary && Math.abs(pt.value - lineValue) < 0.001;
                        const isHovered = hoveredIdx === idx;

                        const barBg = isPush
                          ? 'linear-gradient(180deg, rgba(245,158,11,0.92) 0%, rgba(217,119,6,0.52) 55%, rgba(120,53,15,0.16) 100%)'
                          : isOver
                          ? 'linear-gradient(180deg, rgba(16,185,129,0.95) 0%, rgba(5,150,105,0.55) 55%, rgba(6,78,59,0.15) 100%)'
                          : 'linear-gradient(180deg, rgba(244,63,94,0.95) 0%, rgba(249,115,22,0.65) 65%, rgba(136,19,55,0.18) 100%)';

                        const capColor = isPush ? '#FBBF24' : isOver ? '#34D399' : '#FDA4AF';
                        const labelColor = isHovered
                          ? '#F8FAFC'
                          : isPush
                          ? '#FBBF24'
                          : isOver
                          ? '#34D399'
                          : '#FDA4AF';

                        return (
                          <div
                            key={pt.matchId}
                            className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center"
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                          >
                            <span
                              key={`lbl-${animTriggerKey}-${pt.matchId}`}
                              style={{
                                color: labelColor,
                                animationDelay: `${Math.min(idx * 22, 260) + 120}ms`,
                              }}
                              className="relative z-30 text-[11.5px] xl:text-[12px] font-bold tabular-nums whitespace-nowrap mb-1 leading-none drop-shadow-[0_1px_3px_rgba(5,10,20,0.95)] player-bar-label-in"
                            >
                              {metricDef.isBinary
                                ? pt.value >= 50
                                  ? '1'
                                  : '0'
                                : metricDef.format === 'pct'
                                ? Math.round(pt.value)
                                : pt.value.toFixed(pt.value % 1 === 0 ? 0 : 1)}
                            </span>
                            <div
                              key={`bar-${animTriggerKey}-${pt.matchId}`}
                              className={`relative z-10 w-full max-w-[28px] rounded-t-[5px] overflow-hidden transition-[height,filter] duration-150 player-bar-grow-up ${
                                pt.isExhibition ? 'ring-1 ring-inset ring-[#8B5CF6]/70' : ''
                              } ${isHovered ? 'brightness-125' : ''}`}
                              style={{
                                height: `${heightPct}%`,
                                background: barBg,
                                animationDelay: `${Math.min(idx * 22, 260)}ms`,
                              }}
                            >
                              {/* 2.5px neon top cap */}
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 top-0 h-[2.5px]"
                                style={{
                                  backgroundColor: capColor,
                                  boxShadow: `0 0 8px ${capColor}`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}

                      {/* Untracked EXH ghost bars (S/D placed cleanly INSIDE bottom half so laser never hides it) */}
                      {untrackedExhibitions.map((g) => (
                        <div
                          key={`ghost-${g.matchId}`}
                          className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center"
                          onMouseEnter={() => setHoveredGhostId(g.matchId)}
                          onMouseLeave={() => setHoveredGhostId(null)}
                        >
                          <div
                            className="relative z-10 w-full max-w-[28px] rounded-t-[5px] border border-dashed border-[#8B5CF6]/45 bg-[#8B5CF6]/10 transition-colors hover:bg-[#8B5CF6]/20 flex items-center justify-center"
                            style={{ height: '26%' }}
                          >
                            <span className="text-[10px] font-bold tabular-nums whitespace-nowrap text-[#C4B5FD] leading-none">
                              S/D
                            </span>
                          </div>
                        </div>
                      ))}

                      {/* PROY. dashed cyan bar */}
                      <div className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center pl-1 border-l border-dashed border-[#1E293B]">
                        <span
                          key={`proy-lbl-${animTriggerKey}`}
                          style={{ animationDelay: `${Math.min(points.length * 22, 260) + 160}ms` }}
                          className="relative z-30 text-[11px] font-black tabular-nums whitespace-nowrap text-[#38BDF8] mb-1 leading-tight text-center drop-shadow-[0_1px_3px_rgba(5,10,20,0.95)] player-bar-label-in"
                        >
                          <span className="block text-[9.5px] font-bold tracking-wide text-[#7DD3FC]">
                            PROY.
                          </span>
                          {projFormatted}
                        </span>
                        <div
                          key={`proy-bar-${animTriggerKey}`}
                          className={`relative z-10 w-full max-w-[28px] rounded-t-[5px] border-[1.5px] border-dashed player-bar-grow-up ${
                            isProjOver
                              ? 'border-[#0EA5E9] bg-[#0EA5E9]/18'
                              : 'border-[#F43F5E]/80 bg-[#F43F5E]/14'
                          }`}
                          style={{
                            height: `${Math.max(
                              10,
                              Math.min(84, ((projection.projectedValue - yMin) / ySpan) * 100)
                            )}%`,
                            animationDelay: `${Math.min(points.length * 22, 260) + 40}ms`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Signature DB6 Draggable Amber Laser extending cleanly to right-gutter pill */}
                    <div
                      className="absolute left-0 right-[54px] z-20 pointer-events-none"
                      style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
                    >
                      <div className="w-full h-[2px] bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.75)]" />
                    </div>
                    <div
                      className="absolute right-0 z-40 pointer-events-none flex items-center"
                      style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
                    >
                      <div
                        className={`h-[24px] w-[58px] justify-center rounded-full bg-[#F59E0B] text-[#050A14] font-black text-[11.5px] tabular-nums whitespace-nowrap shadow-[0_0_16px_rgba(245,158,11,0.7)] cursor-ns-resize flex items-center gap-0.5 transition-transform ${
                          draggingChart ? 'scale-105' : ''
                        }`}
                      >
                        <ArrowUpDown className="w-2.5 h-2.5 shrink-0 stroke-[2.75]" />
                        <span>{lineFormatted}</span>
                      </div>
                    </div>

                    {/* Hover Tooltip */}
                    {hoveredGhost && !draggingChart && (
                      <div className="absolute top-0.5 left-1 z-40 pointer-events-none rounded-[8px] border border-[#8B5CF6]/45 bg-[#050A14]/95 px-2.5 py-1.5 shadow-xl text-[12.5px]">
                        <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                          <span>vs {hoveredGhost.opponentName}</span>
                          <span className="rounded bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 px-1 text-[10.5px] font-black text-[#C4B5FD]">
                            EXH
                          </span>
                        </div>
                        <div className="text-[#94A3B8] tabular-nums">
                          {hoveredGhost.date} · {hoveredGhost.score}
                          {hoveredGhost.durationMinutes ? ` · ${hoveredGhost.durationMinutes}m` : ''} ·{' '}
                          <span className="text-[#C4B5FD] font-semibold">
                            {metricDef.label} no publicado
                          </span>
                        </div>
                      </div>
                    )}
                    {!hoveredGhost && hoveredPoint && !draggingChart && (
                      <div className="absolute top-0.5 left-1 z-40 pointer-events-none rounded-[8px] border border-[#334155] bg-[#050A14]/95 px-2.5 py-1.5 shadow-xl text-[12.5px]">
                        <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                          <span>
                            vs {hoveredPoint.opponentName}
                            {hoveredPoint.opponentRank ? ` (#${hoveredPoint.opponentRank})` : ''}
                          </span>
                          {hoveredPoint.isExhibition && (
                            <span className="rounded bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 px-1 text-[10.5px] font-black text-[#C4B5FD]">
                              EXH
                            </span>
                          )}
                        </div>
                        <div className="text-[#94A3B8] tabular-nums">
                          {hoveredPoint.date} · {hoveredPoint.tournamentName} · {hoveredPoint.score} ·{' '}
                          <span
                            className={`font-bold ${
                              (metricDef.isBinary
                                ? hoveredPoint.value >= 50
                                : hoveredPoint.value >= lineValue)
                                ? 'text-[#34D399]'
                                : 'text-[#FB7185]'
                            }`}
                          >
                            {metricDef.isBinary
                              ? hoveredPoint.value >= 50
                                ? '1 (Sí)'
                                : '0 (No)'
                              : formatRankingMetricValue(hoveredPoint.value, metricDef.format, metricDef.mode)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* X-axis opponent labels (matching right-[58px] plot area) */}
                  <div className="mt-1.5 mr-[58px] flex items-center justify-between gap-[4px] xl:gap-[5px] px-0.5">
                    {points.map((pt) => (
                      <span
                        key={`${pt.matchId}-lbl`}
                        className={`flex-1 min-w-0 text-center text-[10.5px] xl:text-[11px] font-semibold tracking-[-0.02em] whitespace-nowrap overflow-hidden ${
                          pt.isExhibition ? 'text-[#A78BFA]' : 'text-[#94A3B8]'
                        }`}
                        title={`${pt.opponentName} · ${pt.date}${pt.isExhibition ? ' (Exh.)' : ''}`}
                      >
                        {compactName(pt.opponentShort)}
                      </span>
                    ))}
                    {untrackedExhibitions.map((g) => (
                      <span
                        key={`ghost-lbl-${g.matchId}`}
                        className="flex-1 min-w-0 text-center text-[10.5px] xl:text-[11px] font-semibold tracking-[-0.02em] text-[#A78BFA] whitespace-nowrap overflow-hidden"
                        title={`${g.opponentName} · ${g.date} (Exh. sin ${metricDef.label})`}
                      >
                        {compactName(g.opponentShort)}
                      </span>
                    ))}
                    <span className="flex-1 min-w-0 text-center text-[10.5px] xl:text-[11px] font-bold text-[#38BDF8] whitespace-nowrap pl-1">
                      PROY.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : chartMode === 'TELEMETRY_CURVE' ? (
          <div className="grid grid-cols-1 md:grid-cols-[202px_minmax(0,1fr)] gap-2 items-center min-h-[236px] md:h-[236px]">
            <div className="shrink-0 flex items-center justify-center md:justify-start md:-ml-2 md:h-[236px]">
              <TopIndexTripleRingGauge
                testId="chart-triple-ring-gauge"
                bars={pointRingBars}
                avg={lineStats.avg}
                metricDef={metricDef}
                period={period}
                size={208}
                animationKey={animTriggerKey}
              />
            </div>

            <TelemetrySplineChart
              chartAreaRef={chartAreaRef}
              metricDef={metricDef}
              points={points}
              untrackedExhibitions={untrackedExhibitions}
              projection={projection}
              lineValue={lineValue}
              lineFormatted={lineFormatted}
              projFormatted={projFormatted}
              yMin={yMin}
              yMax={yMax}
              ySpan={ySpan}
              yTicks={yTicks}
              linePercentFromBottom={linePercentFromBottom}
              draggingChart={draggingChart}
              hoveredIdx={hoveredIdx}
              hoveredGhostId={hoveredGhostId}
              compactName={compactName}
              onChartPointerDown={handleChartPointerDown}
              onChartPointerMove={handleChartPointerMove}
              onChartPointerUp={handleChartPointerUp}
              onHoverPoint={setHoveredIdx}
              onHoverGhost={setHoveredGhostId}
            />
          </div>
        ) : chartMode === 'TOP_INDEX_CURVE' ? (
          (() => {
            const indexBars: AccordionBarPoint[] = points.map((pt) => {
              const isHit = metricDef.isBinary ? pt.value >= 100 : pt.value >= lineValue;
              return {
                matchId: pt.matchId,
                date: pt.date,
                opponentShort: pt.opponentShort,
                opponentName: pt.opponentName,
                surface: pt.surface,
                value: pt.value,
                isHit,
                score: pt.score,
                won: pt.won,
                tournamentName: pt.tournamentName,
                hasData: true,
              };
            });
            const pinned =
              selectedIndexBarId !== null
                ? indexBars.find((b) => b.matchId === selectedIndexBarId) ?? null
                : null;
            const inspected = pinned ?? hoveredIndexBar;

            return (
              <div className="grid grid-cols-1 md:grid-cols-[202px_minmax(0,1fr)] gap-2 items-start min-h-[236px]">
                <div className="shrink-0 flex items-center justify-center md:justify-start md:-ml-2 md:h-[236px]">
                  <TopIndexTripleRingGauge
                    testId="chart-triple-ring-gauge"
                    bars={indexBars}
                    avg={lineStats.avg}
                    metricDef={metricDef}
                    period={period}
                    size={208}
                    animationKey={animTriggerKey}
                  />
                </div>

                <div className="min-w-0 w-full flex flex-col justify-center">
                  <TopIndexSplineChart
                    bars={indexBars}
                    metricDef={metricDef}
                    minAxis={yMin}
                    maxAxis={yMax}
                    threshold={lineValue}
                    projectionValue={projection.projectedValue}
                    selectedBarId={selectedIndexBarId}
                    hoveredBarId={hoveredIndexBar?.matchId ?? null}
                    onSelectBar={(barId) =>
                      setSelectedIndexBarId((prev) => (prev === barId ? null : barId))
                    }
                    onHoverBar={setHoveredIndexBar}
                  />

                  {inspected && (
                    <div
                      role="region"
                      aria-label="Detalle del partido seleccionado"
                      className="mt-1.5 rounded-lg border border-[#1E293B] bg-[#070E1A]/95 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        {inspected.won !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-extrabold uppercase ${
                              inspected.won
                                ? 'bg-[#10B981]/20 text-[#34D399]'
                                : 'bg-[#F43F5E]/20 text-[#FB7185]'
                            }`}
                          >
                            {inspected.won ? 'Victoria' : 'Derrota'}
                          </span>
                        )}
                        <span className="text-[#CBD5E1] font-semibold tabular-nums whitespace-nowrap">
                          {formatReadableDateEs(inspected.date, true)}
                        </span>
                        <span className="text-white font-bold truncate">
                          vs {inspected.opponentName}
                        </span>
                        {inspected.score && (
                          <span className="text-[#E2E8F0] font-semibold tabular-nums">
                            {inspected.score}
                          </span>
                        )}
                        <span className="text-[#94A3B8] whitespace-nowrap">
                          {[inspected.tournamentName, inspected.surface].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      <span
                        className={`font-extrabold tabular-nums whitespace-nowrap ${
                          inspected.isHit ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        {formatRankingMetricValue(inspected.value, metricDef.format, metricDef.mode)}{' '}
                        {metricDef.shortLabel}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        ) : (
          /* SPLIT DELTA VIEW — DB6 Broadcast F1 diverging bars */
          <div className="h-[228px] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[12.5px] text-[#94A3B8]">
              <span>
                Split Delta vs Línea{' '}
                <strong className="px-1.5 py-0.5 rounded-[6px] bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FBBF24] tabular-nums whitespace-nowrap">
                  0 = {lineFormatted}
                </strong>
              </span>
              <span className="whitespace-nowrap font-semibold">
                <span className="text-[#34D399]">▲ Over</span>
                {' · '}
                <span className="text-[#FB7185]">▼ Under</span>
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
              <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.6)] z-20 pointer-events-none" />
              <div className="absolute inset-0 flex items-stretch justify-between gap-[5px] px-0.5 z-10">
                {points.map((pt, idx) => {
                  const diff = pt.value - lineValue;
                  const pct = Math.min(39, Math.max(5, (Math.abs(diff) / maxAbsDelta) * 39));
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
                            className="absolute bottom-1/2 w-full max-w-[28px] rounded-t-[5px] overflow-hidden player-bar-grow-up"
                            style={{
                              height: `${pct}%`,
                              background:
                                'linear-gradient(180deg, rgba(16,185,129,0.95) 0%, rgba(5,150,105,0.55) 60%, rgba(6,78,59,0.18) 100%)',
                              animationDelay: `${Math.min(idx * 22, 260)}ms`,
                            }}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 top-0 h-[2.5px] bg-[#34D399]"
                            />
                          </div>
                          <span
                            key={`sd-pos-lbl-${animTriggerKey}-${pt.matchId}`}
                            className="absolute z-20 text-[11px] font-bold tabular-nums whitespace-nowrap text-[#34D399] pointer-events-none player-bar-label-in"
                            style={{
                              bottom: `calc(50% + ${pct}% + 3px)`,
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
                            className="absolute top-1/2 w-full max-w-[28px] rounded-b-[5px] overflow-hidden player-bar-grow-down"
                            style={{
                              height: `${pct}%`,
                              background:
                                'linear-gradient(0deg, rgba(244,63,94,0.95) 0%, rgba(249,115,22,0.65) 65%, rgba(136,19,55,0.18) 100%)',
                              animationDelay: `${Math.min(idx * 22, 260)}ms`,
                            }}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#FDA4AF]"
                            />
                          </div>
                          <span
                            key={`sd-neg-lbl-${animTriggerKey}-${pt.matchId}`}
                            className="absolute z-20 text-[11px] font-bold tabular-nums whitespace-nowrap text-[#FDA4AF] pointer-events-none player-bar-label-in"
                            style={{
                              top: `calc(50% + ${pct}% + 3px)`,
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
                    className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center"
                    onMouseEnter={() => setHoveredGhostId(g.matchId)}
                    onMouseLeave={() => setHoveredGhostId(null)}
                  >
                    <div className="relative z-20 rounded-[5px] border border-dashed border-[#8B5CF6]/55 bg-[#8B5CF6]/15 px-1 py-0.5 text-[10.5px] font-bold text-[#C4B5FD] leading-none">
                      EXH
                    </div>
                  </div>
                ))}

                <div className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center pl-1 border-l border-dashed border-[#1E293B]">
                  {(() => {
                    const proyPct = Math.min(39, Math.max(6, (Math.abs(projDelta) / maxAbsDelta) * 39));
                    const proyDelay = Math.min(points.length * 22, 260) + 40;
                    return projDelta >= 0 ? (
                      <>
                        <div
                          key={`sd-proy-pos-${animTriggerKey}`}
                          className="absolute bottom-1/2 w-full max-w-[28px] rounded-t-[5px] border-[1.5px] border-dashed border-[#0EA5E9] bg-[#0EA5E9]/18 player-bar-grow-up"
                          style={{
                            height: `${proyPct}%`,
                            animationDelay: `${proyDelay}ms`,
                          }}
                        />
                        <span
                          key={`sd-proy-pos-lbl-${animTriggerKey}`}
                          className="absolute z-20 text-[11px] font-bold tabular-nums whitespace-nowrap text-[#38BDF8] pointer-events-none player-bar-label-in"
                          style={{
                            bottom: `calc(50% + ${proyPct}% + 3px)`,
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
                          className="absolute top-1/2 w-full max-w-[28px] rounded-b-[5px] border-[1.5px] border-dashed border-[#F43F5E] bg-[#F43F5E]/16 player-bar-grow-down"
                          style={{
                            height: `${proyPct}%`,
                            animationDelay: `${proyDelay}ms`,
                          }}
                        />
                        <span
                          key={`sd-proy-neg-lbl-${animTriggerKey}`}
                          className="absolute z-20 text-[11px] font-bold tabular-nums whitespace-nowrap text-[#FDA4AF] pointer-events-none player-bar-label-in"
                          style={{
                            top: `calc(50% + ${proyPct}% + 3px)`,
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

            <div className="flex items-center justify-between gap-[5px] px-0.5">
              {points.map((pt) => (
                <span
                  key={`${pt.matchId}-sd-lbl`}
                  className={`flex-1 min-w-0 text-center text-[11px] font-semibold whitespace-nowrap overflow-hidden ${
                    pt.isExhibition ? 'text-[#A78BFA]' : 'text-[#94A3B8]'
                  }`}
                >
                  {compactName(pt.opponentShort)}
                </span>
              ))}
              {untrackedExhibitions.map((g) => (
                <span
                  key={`sd-ghost-lbl-${g.matchId}`}
                  className="flex-1 min-w-0 text-center text-[11px] font-semibold text-[#A78BFA] whitespace-nowrap overflow-hidden"
                >
                  {compactName(g.opponentShort)}
                </span>
              ))}
              <span className="flex-1 min-w-0 text-center text-[11px] font-bold text-[#38BDF8] whitespace-nowrap pl-1">
                PROY.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ROW 6: Stepper [- | line | +] + Continuous Slider */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-[172px_minmax(0,1fr)] gap-3 items-center">
        <div className="h-[32px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] flex items-center justify-between px-1">
          <button
            type="button"
            onClick={stepDown}
            aria-label="Reducir línea"
            className="h-[24px] w-[28px] rounded-[6px] flex items-center justify-center text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC] transition-colors cursor-pointer active:scale-95"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="active-line-value"
            className="text-[14.5px] font-extrabold text-[#FBBF24] tabular-nums whitespace-nowrap"
          >
            {lineFormatted}
          </span>
          <button
            type="button"
            onClick={stepUp}
            aria-label="Aumentar línea"
            className="h-[24px] w-[28px] rounded-[6px] flex items-center justify-center text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC] transition-colors cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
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
          className="h-[32px] flex items-center gap-3 px-1 cursor-ew-resize touch-none select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F59E0B] rounded-[8px]"
        >
          <span className="text-[12.5px] font-semibold text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
            {lineRange.min}
          </span>
          <div className="relative flex-1 h-[5px] rounded-full bg-[#1E293B]">
            <div
              className="absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#0EA5E9]"
              style={{ width: `${scrubberPct}%` }}
            />
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[15px] h-[15px] rounded-full bg-white border-2 border-[#0EA5E9] shadow-[0_0_12px_#0EA5E9] transition-transform ${
                draggingScrubber ? 'scale-125' : ''
              }`}
              style={{ left: `${scrubberPct}%` }}
            />
          </div>
          <span className="text-[12.5px] font-semibold text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
            {lineRange.max}
          </span>
          <span className="hidden lg:inline text-[12px] font-medium text-[#64748B] whitespace-nowrap shrink-0">
            Arrastrar para ajustar línea
          </span>
        </div>
      </div>

      {/* Conditional EXH Notice Bar (below chart & slider so metrics never shift vertically) */}
      {untrackedExhibitions.length > 0 && (
        <div
          data-testid="chart-untracked-exh-notice"
          className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-[9px] bg-[#111B2E]/90 border border-[#8B5CF6]/30 px-3 py-1.5 text-[12.5px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex shrink-0 items-center rounded-[5px] bg-[#8B5CF6]/25 border border-[#8B5CF6]/55 px-1.5 py-0.5 text-[11px] font-black tracking-wide text-[#C4B5FD] shadow-[0_0_8px_rgba(139,92,246,0.45)] leading-none">
              EXH
            </span>
            <span className="text-[#CBD5E1] truncate tabular-nums">
              {untrackedExhibitions.length}{' '}
              {untrackedExhibitions.length === 1 ? 'partido reciente' : 'partidos recientes'} sin{' '}
              {metricDef.label}:{' '}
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
              className="shrink-0 text-[12.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ver Total juegos →
            </button>
          )}
        </div>
      )}

      {/* Paired Companion Breakdown Bar Charts: Superficie (Dura, Arcilla, Césped) + Nivel del Rival */}
      {player && (
        <div
          data-testid="players-breakdown-bars"
          className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {/* Surface Breakdown Bars */}
          <div className="rounded-[12px] bg-[#0D1526]/80 border border-[#1E293B] px-3.5 py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#CBD5E1]">
                Superficie · {metricDef.shortLabel}
              </span>
              {surface !== 'All' ? (
                <button
                  type="button"
                  onClick={() => onSurfaceChange('All')}
                  className="text-[10.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer"
                >
                  Ver Todas
                </button>
              ) : (
                <span className="text-[10.5px] text-[#64748B]">Clic para filtrar</span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              {chartBreakdowns.surfaces.map((item) => {
                const isSelected = surface === item.id;
                const valText =
                  item.avg === null
                    ? 'S/D'
                    : formatRankingMetricValue(item.avg, metricDef.format, metricDef.mode);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`surface-bar-${item.id.toLowerCase()}`}
                    aria-pressed={isSelected}
                    onClick={() => onSurfaceChange(isSelected ? 'All' : item.id)}
                    className={`group flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#2563EB]/18 border-[#38BDF8]/60 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
                        : 'bg-[#090F1D]/70 border-white/[0.05] hover:border-white/[0.14]'
                    }`}
                  >
                    <span className="w-[54px] text-[11.5px] font-bold text-[#E2E8F0] shrink-0">
                      {item.label}
                    </span>
                    <div className="flex-1 h-[8px] rounded-full bg-[#1E293B] overflow-hidden">
                      {item.avg !== null && (
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${item.barPct}%`,
                            backgroundColor: item.color,
                            boxShadow: `0 0 8px ${item.color}66`,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`w-[46px] text-right font-mono tabular-nums text-[12px] font-extrabold shrink-0 ${
                        item.avg !== null ? 'text-white' : 'text-[#475569]'
                      }`}
                    >
                      {valText}
                    </span>
                    <span className="w-[46px] text-right font-mono tabular-nums text-[10px] text-[#64748B] shrink-0">
                      {item.source === 'l12'
                        ? item.sample > 0
                          ? `L12·${item.sample}`
                          : 'L12'
                        : item.sample > 0
                        ? `n=${item.sample}`
                        : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rival Rank Tier Breakdown Bars */}
          <div className="rounded-[12px] bg-[#0D1526]/80 border border-[#1E293B] px-3.5 py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#CBD5E1]">
                Nivel del Rival · {SURFACE_OPTIONS.find((s) => s.id === surface)?.label ?? 'Todas'}
              </span>
              {selectedRivalTier !== null ? (
                <button
                  type="button"
                  onClick={() => onSelectRivalTier(null)}
                  className="text-[10.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer"
                >
                  Ver Todos
                </button>
              ) : (
                <span className="text-[10.5px] text-[#64748B]">Clic para filtrar</span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              {chartBreakdowns.rivalTiers.map((item) => {
                const isSelected = selectedRivalTier === item.id;
                const isPositive =
                  item.deltaVsBase === null
                    ? true
                    : metricDef.sortDir === 'asc'
                    ? item.deltaVsBase <= 0
                    : item.deltaVsBase >= 0;
                const barColor =
                  item.avg === null
                    ? '#334155'
                    : isPositive
                    ? '#10B981'
                    : '#F43F5E';
                const valText =
                  item.avg === null
                    ? 'S/D'
                    : formatRankingMetricValue(item.avg, metricDef.format, metricDef.mode);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`rival-tier-bar-${item.id.toLowerCase()}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectRivalTier(isSelected ? null : item.id)}
                    className={`group flex items-center gap-2.5 rounded-[8px] px-2 py-1 border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#2563EB]/18 border-[#38BDF8]/60 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
                        : 'bg-[#090F1D]/70 border-white/[0.05] hover:border-white/[0.14]'
                    }`}
                  >
                    <span className="w-[68px] text-[11px] font-bold text-[#E2E8F0] shrink-0 whitespace-nowrap">
                      {item.label}
                    </span>
                    <div className="flex-1 h-[7px] rounded-full bg-[#1E293B] overflow-hidden">
                      {item.avg !== null && (
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${item.barPct}%`,
                            backgroundColor: barColor,
                            boxShadow: `0 0 8px ${barColor}55`,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`w-[46px] text-right font-mono tabular-nums text-[11.5px] font-extrabold shrink-0 ${
                        item.avg !== null ? 'text-white' : 'text-[#475569]'
                      }`}
                    >
                      {valText}
                    </span>
                    <span className="w-[38px] text-right font-mono tabular-nums text-[10px] text-[#64748B] shrink-0">
                      {item.sample > 0 ? `n=${item.sample}` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Footer Dock */}
      <div className="relative z-10 mt-auto">{matchupFooter}</div>
    </div>
  );
};
