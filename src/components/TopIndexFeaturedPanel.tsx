import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Dna,
  X,
} from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import {
  computeTopIndexAccordionAnalytics,
  type AccordionBarPoint,
} from '../engine/topIndexAccordionAnalytics';
import { computeSurfaceBreakdown, formatReadableDateEs } from '../engine/physicalTelemetry';
import { analyzePlayerDNA, type SummarySegmentTone } from '../engine/playerDnaAnalysis';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { CountryFlag } from './CountryFlag';
import { InfoTooltip } from './InfoTooltip';
import { NeonTickRing, getHitRateRingTheme } from './players/NeonTickRing';
import { TopIndexNeonBarsChart } from './TopIndexNeonBarsChart';
import { TopIndexSplineChart } from './TopIndexSplineChart';
import { TopIndexRangeChart } from './TopIndexRangeChart';
import {
  getMetricKpiUnit,
  getTraitBarTheme,
} from './topIndexTheme';
import { DNA_TRAIT_GLOSSARY, UI_CONCEPT_GLOSSARY } from '../data/metricsGlossary';

export type TopIndexChartVariant = 'bars' | 'spline';

interface TopIndexFeaturedPanelProps {
  row: ComputedPlayerRow;
  metricDef: MetricDefinition;
  filters: FilterState;
  top100Avg?: number | null;
  compareCandidates?: ComputedPlayerRow[];
  chartVariant?: TopIndexChartVariant;
  onChartVariantChange?: (variant: TopIndexChartVariant) => void;
  onPeriodChange?: (period: FilterState['period']) => void;
  onOpenPropsForPlayer?: (playerId: string) => void;
  /** Subtle outer wrapper padding/backdrop when embedded inside a table row accordion. */
  variant?: 'standalone' | 'accordion';
}

const QUICK_PERIOD_OPTIONS: Array<{ key: FilterState['period']; label: string }> = [
  { key: 'U5', label: 'U5' },
  { key: 'U10', label: 'U10' },
  { key: 'U15', label: 'U15' },
  { key: 'U20', label: 'U20' },
  { key: 'SEASON', label: 'Temp' },
  { key: 'ALL', label: 'Hist' },
];

interface TraitItem {
  id: string;
  label: string;
  value: number;
}

function getSummarySegmentClass(tone: SummarySegmentTone, bold?: boolean): string {
  const weight = bold ? 'font-bold' : 'font-medium';
  switch (tone) {
    case 'strength':
      return `${weight} text-[#34D399]`;
    case 'weakness':
      return `${weight} text-[#FBBF24]`;
    case 'context':
      return `${weight} text-[#38BDF8]`;
    default:
      return `${weight} text-[#E2E8F0]`;
  }
}

function formatMetricVal(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2' || def.format === 'mult2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

/**
 * Shared 63% / 37% Obsidian Neon analytical pair replicating OPCIÓN 1 strictly 1:1.
 * Keeps the previous bicolor spline (`TopIndexSplineChart`) selectable as the 2nd graphic
 * option via the compact `Barras | Curva` switcher in the header.
 */
export const TopIndexFeaturedPanel: React.FC<TopIndexFeaturedPanelProps> = ({
  row,
  metricDef,
  filters,
  top100Avg,
  compareCandidates = [],
  chartVariant,
  onChartVariantChange,
  onPeriodChange,
  variant = 'standalone',
}) => {
  const [hoveredBar, setHoveredBar] = useState<AccordionBarPoint | null>(null);
  const [selectedBarId, setSelectedBarId] = useState<string | null>(null);
  const [dnaAnalysisOpen, setDnaAnalysisOpen] = useState(false);
  const [localChartVariant, setLocalChartVariant] = useState<TopIndexChartVariant>('spline');
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const activeChartVariant = chartVariant ?? localChartVariant;
  const handleSelectChartVariant = (next: TopIndexChartVariant) => {
    setLocalChartVariant(next);
    onChartVariantChange?.(next);
  };

  useEffect(() => {
    setSelectedBarId(null);
    setHoveredBar(null);
  }, [row.player.playerId, metricDef.key, filters.period, filters.surface, filters.tournament]);

  useEffect(() => {
    setDnaAnalysisOpen(false);
  }, [row.player.playerId]);

  // Dismiss pinned match detail on outside click or Escape
  useEffect(() => {
    if (!selectedBarId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && chartContainerRef.current?.contains(target)) return;
      setSelectedBarId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBarId(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedBarId]);

  const analytics = computeTopIndexAccordionAnalytics(row, metricDef, filters);
  const isRangeMode = analytics.chartMode === 'monthly' || analytics.chartMode === 'yearly';
  const surfaceBreakdown = useMemo(
    () => computeSurfaceBreakdown(row.allMatches, metricDef),
    [row.allMatches, metricDef]
  );
  const dnaAnalysis = useMemo(
    () =>
      analyzePlayerDNA(
        row,
        compareCandidates.length > 0 ? compareCandidates : [row],
        metricDef,
        filters
      ),
    [row, compareCandidates, metricDef, filters]
  );

  const effectiveTop100Avg =
    top100Avg !== null && top100Avg !== undefined ? top100Avg : row.baselineAvgForMetric;
  const ringTheme = getHitRateRingTheme(analytics.hitRatePct);
  const formattedPct =
    analytics.hitRatePct >= 99.95 ? '100' : analytics.hitRatePct.toFixed(1);
  const missRatePct = Math.max(0, 100 - analytics.hitRatePct);
  const deltaVsTop100 = analytics.avg10 - effectiveTop100Avg;
  const kpiUnit = getMetricKpiUnit(metricDef);
  const promKpiTitle =
    metricDef.shortLabel.length <= 8
      ? `PROM. ${metricDef.shortLabel.toUpperCase()}`
      : 'PROMEDIO';

  const allTraits: TraitItem[] = [
    {
      id: 'servePower',
      label: row.dna.servePower >= 85 ? 'Saque Élite' : 'Potencia Saque',
      value: row.dna.servePower,
    },
    {
      id: 'consistency',
      label: 'Consistencia',
      value: row.dna.consistency,
    },
    {
      id: 'secondServe',
      label: row.dna.secondServeQuality >= 70 ? '2° Saque Sólido' : '2° Saque',
      value: row.dna.secondServeQuality,
    },
    {
      id: 'returnStrength',
      label: 'Fuerza al Resto',
      value: row.dna.returnStrength,
    },
    {
      id: 'clutch',
      label: 'Presión / Clutch',
      value: row.dna.pressurePerformance,
    },
  ];
  const sortedTraits = [...allTraits].sort((a, b) => b.value - a.value);
  const strongTraits = sortedTraits.slice(0, 3);
  const weakTraits = [...sortedTraits.slice(3)].sort((a, b) => a.value - b.value);

  const archetypeShort = dnaAnalysis.archetype.primary.shortLabel;
  const archetypeTooltip =
    dnaAnalysis.archetype.secondary.length > 0
      ? `${dnaAnalysis.archetype.primary.label} · ${dnaAnalysis.archetype.secondary
          .map((s) => s.label)
          .join(' · ')}`
      : dnaAnalysis.archetype.primary.label;

  const pinnedBar =
    selectedBarId !== null
      ? analytics.bars.find((b) => b.matchId === selectedBarId && b.hasData !== false) ?? null
      : null;
  const inspectedBar =
    pinnedBar ?? (hoveredBar && hoveredBar.hasData !== false ? hoveredBar : null);

  return (
    <div
      className={`grid grid-cols-1 xl:grid-cols-[63%_minmax(0,1fr)] gap-3.5 items-stretch w-full ${
        variant === 'accordion' ? 'p-3 bg-[#050A14]/60 rounded-xl' : ''
      }`}
      data-testid="top-index-featured-panel"
    >
      {/* LEFT PANEL (~63%): OPCIÓN 1 — Neon Bars (or 2nd option Spline) + NeonTickRing 152px */}
      <article className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] shadow-[0_14px_36px_rgba(0,0,0,0.55)] p-4 flex flex-col justify-between gap-3 min-w-0">
        {/* Top specular emerald line */}
        <div
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/50 to-transparent"
          aria-hidden="true"
        />
        {/* Subtle ambient emerald aurora behind chart */}
        <div
          className="pointer-events-none absolute left-10 bottom-8 w-[60%] h-44 rounded-full bg-[#10B981]/10 blur-[85px]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-3 min-w-0">
          {/* Row 1: Header — Metric · Player + Flag/Rank | Chart Switcher + Period Selector */}
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Activity className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
              <h2 className="text-[14.5px] font-bold text-[#F8FAFC] leading-tight tracking-tight truncate">
                {metricDef.label} · {row.player.officialName}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#1E293B] bg-[#111B2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#CBD5E1] shrink-0 tabular-nums whitespace-nowrap">
                <CountryFlag
                  code={row.player.nationality}
                  className="w-3.5 h-2.5 rounded-[1px] block shrink-0"
                />
                <span>{row.player.nationality}</span>
              </span>
              <span className="rounded-md border border-[#1E293B] bg-[#111B2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8] shrink-0 tabular-nums whitespace-nowrap">
                {row.player.tour} #{row.player.latestRank}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* 2nd Graphic Option Switcher: Barras (OPCIÓN 1) | Curva (OPCIÓN 3 Spline) */}
              {!isRangeMode && (
                <div
                  role="group"
                  aria-label="Tipo de gráfico en Top Index"
                  className="rounded-[8px] bg-[#111B2E] border border-[#1E293B] p-[2px] flex items-center"
                >
                  <button
                    type="button"
                    aria-pressed={activeChartVariant === 'spline'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectChartVariant('spline');
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-[6px] text-[10.5px] transition-all whitespace-nowrap cursor-pointer ${
                      activeChartVariant === 'spline'
                        ? 'bg-[#1E293B] text-[#38BDF8] font-extrabold shadow-[inset_0_0_0_1px_rgba(14,165,233,0.45)]'
                        : 'text-[#94A3B8] hover:text-white font-semibold'
                    }`}
                    title="Vista principal: Curva spline bicolor"
                  >
                    <Activity className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Curva</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeChartVariant === 'bars'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectChartVariant('bars');
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-[6px] text-[10.5px] transition-all whitespace-nowrap cursor-pointer ${
                      activeChartVariant === 'bars'
                        ? 'bg-[#1E293B] text-[#34D399] font-extrabold shadow-[inset_0_0_0_1px_rgba(16,185,129,0.45)]'
                        : 'text-[#94A3B8] hover:text-white font-semibold'
                    }`}
                    title="Segunda opción gráfica: Barras verticales neón"
                  >
                    <BarChart3 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Barras</span>
                  </button>
                </div>
              )}

              {onPeriodChange && (
                <div
                  role="group"
                  aria-label="Selector rápido de muestra"
                  className="rounded-[8px] bg-[#111B2E] border border-[#1E293B] p-[2px] flex items-center"
                >
                  {QUICK_PERIOD_OPTIONS.map((opt) => {
                    const active = filters.period === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        aria-pressed={active}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPeriodChange(opt.key);
                        }}
                        className={`px-1.5 py-1 rounded-[6px] text-[10.5px] transition-all whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-[#050A14] font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.4)]'
                            : 'text-[#94A3B8] hover:text-white font-semibold'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Subheader — Hit Rate + OVER/UNDER + Probability Pill + Window Subtitle */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums whitespace-nowrap">
              <span
                className="text-[20px] font-black leading-none tracking-tight"
                style={{ color: ringTheme.color }}
              >
                {analytics.hitRatePct.toFixed(1)}%
              </span>
              <span className="text-[12px] font-bold uppercase tracking-wide text-[#CBD5E1]">
                {ringTheme.direction}
              </span>
              <span className="text-[12px] text-[#94A3B8]">
                · {analytics.hits} / {analytics.activeBarsCount} · Over{' '}
                <strong className="text-[#E2E8F0] font-bold">
                  {analytics.threshold.toFixed(1)}
                </strong>
              </span>
              <span className="rounded-md border border-[#0EA5E9]/45 bg-[#0EA5E9]/12 px-2 py-0.5 text-[11px] font-semibold text-[#38BDF8]">
                {analytics.probabilityLabel}
              </span>
            </div>
            <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">
              ({analytics.windowSubtitle})
            </span>
          </div>

          {/* Row 3: 4 KPI Obsidian Neon Capsules (left-aligned stack + glowing 2.5px bottom laser) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 min-w-0">
            {/* PROMEDIO */}
            <div className="relative overflow-hidden h-[66px] rounded-[10px] border border-[#1E293B] bg-gradient-to-b from-[#131E33] to-[#0D1526] px-3 pt-2 pb-[10px] flex flex-col justify-between shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
              <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#94A3B8] whitespace-nowrap">
                {promKpiTitle}
              </span>
              <div className="flex flex-col leading-none">
                <span className="text-[20px] font-black text-[#F8FAFC] tabular-nums whitespace-nowrap leading-none">
                  {formatRankingMetricValue(analytics.avg10, metricDef.format)}
                </span>
                <span className="mt-1 text-[10px] font-medium text-[#94A3B8] whitespace-nowrap leading-none">
                  {kpiUnit}
                </span>
              </div>
              <span
                className="absolute inset-x-0 bottom-0 h-[2.5px]"
                style={{ backgroundColor: '#0EA5E9', boxShadow: '0 0 10px #0EA5E9' }}
              />
            </div>

            {/* ACIERTOS */}
            <div className="relative overflow-hidden h-[66px] rounded-[10px] border border-[#1E293B] bg-gradient-to-b from-[#131E33] to-[#0D1526] px-3 pt-2 pb-[10px] flex flex-col justify-between shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
              <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#94A3B8] whitespace-nowrap">
                Aciertos
              </span>
              <div className="flex flex-col leading-none">
                <div className="flex items-baseline gap-1 tabular-nums whitespace-nowrap leading-none">
                  <span className="text-[20px] font-black text-[#34D399]">
                    {analytics.hits}
                  </span>
                  <span className="text-[13px] font-bold text-[#94A3B8]">
                    / {analytics.activeBarsCount}
                  </span>
                </div>
                <span className="mt-1 text-[10px] font-semibold text-[#34D399] tabular-nums whitespace-nowrap leading-none">
                  {analytics.hitRatePct.toFixed(0)}% Over {analytics.threshold.toFixed(1)}
                </span>
              </div>
              <span
                className="absolute inset-x-0 bottom-0 h-[2.5px]"
                style={{ backgroundColor: '#10B981', boxShadow: '0 0 10px #10B981' }}
              />
            </div>

            {/* FALLOS */}
            <div className="relative overflow-hidden h-[66px] rounded-[10px] border border-[#1E293B] bg-gradient-to-b from-[#131E33] to-[#0D1526] px-3 pt-2 pb-[10px] flex flex-col justify-between shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
              <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#94A3B8] whitespace-nowrap">
                Fallos
              </span>
              <div className="flex flex-col leading-none">
                <div className="flex items-baseline gap-1 tabular-nums whitespace-nowrap leading-none">
                  <span className="text-[20px] font-black text-[#FB7185]">
                    {analytics.misses}
                  </span>
                  <span className="text-[13px] font-bold text-[#94A3B8]">
                    / {analytics.activeBarsCount}
                  </span>
                </div>
                <span className="mt-1 text-[10px] font-semibold text-[#FB7185] tabular-nums whitespace-nowrap leading-none">
                  {missRatePct.toFixed(0)}% Under
                </span>
              </div>
              <span
                className="absolute inset-x-0 bottom-0 h-[2.5px]"
                style={{ backgroundColor: '#F43F5E', boxShadow: '0 0 10px #F43F5E' }}
              />
            </div>

            {/* MEDIA TOP 100 */}
            <div className="relative overflow-hidden h-[66px] rounded-[10px] border border-[#1E293B] bg-gradient-to-b from-[#131E33] to-[#0D1526] px-3 pt-2 pb-[10px] flex flex-col justify-between shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
              <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#94A3B8] whitespace-nowrap">
                Media Top 100
              </span>
              <div className="flex flex-col leading-none">
                <span className="text-[20px] font-black text-[#FBBF24] tabular-nums whitespace-nowrap leading-none">
                  {formatRankingMetricValue(effectiveTop100Avg, metricDef.format)}
                </span>
                <span className="mt-1 text-[10px] font-semibold text-[#FBBF24]/90 tabular-nums whitespace-nowrap leading-none">
                  {deltaVsTop100 >= 0 ? '+' : ''}
                  {deltaVsTop100.toFixed(1)} Δ vs Media
                </span>
              </div>
              <span
                className="absolute inset-x-0 bottom-0 h-[2.5px]"
                style={{ backgroundColor: '#F59E0B', boxShadow: '0 0 10px #F59E0B' }}
              />
            </div>
          </div>

          {/* Row 4: Visual Stage — NeonTickRing (152px) left + Vertical Bars / Spline right */}
          <div ref={chartContainerRef} className="min-w-0">
            <div className="flex flex-col sm:flex-row items-center gap-4 min-h-[210px] min-w-0">
              <div className="w-[164px] shrink-0 flex items-center justify-center">
                <NeonTickRing
                  value={analytics.hitRatePct}
                  size={152}
                  color={ringTheme.color}
                  secondaryColor={ringTheme.secondaryColor}
                  ariaLabel={`${analytics.hitRatePct.toFixed(1)}% ${ringTheme.direction} ${analytics.threshold.toFixed(1)}`}
                  testId="top-index-hit-rate-ring"
                >
                  <span className="inline-flex items-baseline justify-center leading-none whitespace-nowrap">
                    <span className="text-[24px] font-black text-[#F8FAFC] tracking-[-0.03em] tabular-nums leading-none">
                      {formattedPct}
                    </span>
                    <span className="text-[14px] font-extrabold text-[#CBD5E1] ml-0.5 leading-none">
                      %
                    </span>
                  </span>
                  <span
                    className="mt-1 text-[11px] font-extrabold uppercase tracking-[0.12em] leading-none whitespace-nowrap"
                    style={{ color: ringTheme.secondaryColor }}
                  >
                    {ringTheme.direction}
                  </span>
                  <span className="mt-1 text-[11px] font-semibold text-[#94A3B8] tabular-nums leading-none whitespace-nowrap">
                    {analytics.hits} / {analytics.activeBarsCount}
                  </span>
                </NeonTickRing>
              </div>

              <div className="flex-1 min-w-0 w-full">
                {isRangeMode ? (
                  <TopIndexRangeChart
                    bars={analytics.bars}
                    metricDef={metricDef}
                    minAxis={analytics.minAxis}
                    maxAxis={analytics.maxAxis}
                    threshold={analytics.threshold}
                    projectionValue={analytics.projectionValue}
                    selectedBarId={selectedBarId}
                    hoveredBarId={hoveredBar?.matchId ?? null}
                    onSelectBar={(barId) =>
                      setSelectedBarId((prev) => (prev === barId ? null : barId))
                    }
                    onHoverBar={setHoveredBar}
                  />
                ) : activeChartVariant === 'bars' ? (
                  <TopIndexNeonBarsChart
                    bars={analytics.bars}
                    metricDef={metricDef}
                    minAxis={analytics.minAxis}
                    maxAxis={analytics.maxAxis}
                    threshold={analytics.threshold}
                    projectionValue={analytics.projectionValue}
                    selectedBarId={selectedBarId}
                    hoveredBarId={hoveredBar?.matchId ?? null}
                    onSelectBar={(barId) =>
                      setSelectedBarId((prev) => (prev === barId ? null : barId))
                    }
                    onHoverBar={setHoveredBar}
                  />
                ) : (
                  <TopIndexSplineChart
                    bars={analytics.bars}
                    metricDef={metricDef}
                    minAxis={analytics.minAxis}
                    maxAxis={analytics.maxAxis}
                    threshold={analytics.threshold}
                    projectionValue={analytics.projectionValue}
                    selectedBarId={selectedBarId}
                    hoveredBarId={hoveredBar?.matchId ?? null}
                    onSelectBar={(barId) =>
                      setSelectedBarId((prev) => (prev === barId ? null : barId))
                    }
                    onHoverBar={setHoveredBar}
                  />
                )}
              </div>
            </div>

            {/* Interactive match detail drawer */}
            {inspectedBar && (
              <div
                role="region"
                aria-label="Detalle del partido seleccionado"
                className={`mt-2.5 rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] ${
                  pinnedBar
                    ? 'border-[#10B981]/55 bg-[#07131E] shadow-[0_6px_20px_rgba(16,185,129,0.12)]'
                    : 'border-[#1E293B] bg-[#090F1D]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  {inspectedBar.won !== undefined && (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                        inspectedBar.won
                          ? 'bg-[#10B981]/20 border border-[#10B981]/50 text-[#34D399]'
                          : 'bg-[#F43F5E]/20 border border-[#F43F5E]/50 text-[#FB7185]'
                      }`}
                    >
                      {inspectedBar.won ? 'Victoria' : 'Derrota'}
                    </span>
                  )}
                  <span className="text-[#CBD5E1] font-semibold tabular-nums whitespace-nowrap">
                    {isRangeMode
                      ? inspectedBar.fullLabel
                      : formatReadableDateEs(inspectedBar.date, true)}
                  </span>
                  {!isRangeMode && (
                    <span className="text-white font-bold truncate">
                      vs {inspectedBar.opponentName}
                    </span>
                  )}
                  {inspectedBar.score && (
                    <span className="font-bold text-white bg-white/[0.06] border border-[#334155]/70 px-1.5 py-0.5 rounded tabular-nums whitespace-nowrap">
                      {inspectedBar.score}
                    </span>
                  )}
                  {!isRangeMode && (
                    <span className="text-[#94A3B8] whitespace-nowrap">
                      {[inspectedBar.tournamentName, inspectedBar.round, inspectedBar.surface]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-extrabold text-[13px] tabular-nums whitespace-nowrap ${
                      inspectedBar.isHit ? 'text-[#34D399]' : 'text-[#FB7185]'
                    }`}
                  >
                    {formatMetricVal(inspectedBar.value, metricDef)} {metricDef.shortLabel}
                  </span>
                  {pinnedBar && (
                    <button
                      type="button"
                      onClick={() => setSelectedBarId(null)}
                      aria-label="Cerrar detalle"
                      className="p-0.5 rounded hover:bg-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 5: Footer — micro-hint + surface breakdown */}
        <div className="relative z-10 pt-2.5 border-t border-[#1E293B]/80 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
          <span className="whitespace-nowrap">
            Toca una columna para ver detalle.
          </span>
          <div className="flex items-center gap-2.5 tabular-nums shrink-0">
            {surfaceBreakdown.map((item) => (
              <span
                key={item.surface}
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={`${item.surface}: ${item.count} partidos`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span>{item.surface}:</span>
                <strong className="text-[#E2E8F0] font-bold">
                  {item.avg !== null
                    ? formatRankingMetricValue(item.avg, metricDef.format)
                    : 'N/D'}
                </strong>
              </span>
            ))}
            <span className="text-[#475569]">·</span>
            <span className="whitespace-nowrap">
              Base: <strong className="text-[#E2E8F0] font-bold">{analytics.totalMatchesInPeriod} part.</strong>
            </span>
          </div>
        </div>
      </article>

      {/* RIGHT PANEL (~37%): ADN del Jugador (Obsidian Neon) */}
      <article
        className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] shadow-[0_14px_36px_rgba(0,0,0,0.55)] p-4 flex flex-col justify-between gap-3 min-w-0"
        data-panel="adn-jugador"
      >
        {/* Top specular highlight */}
        <div
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/45 to-transparent"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Dna className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <h2 className="text-[15.5px] font-bold text-[#F8FAFC] tracking-tight truncate">
              {row.player.tour === 'WTA' ? 'ADN de la Jugadora' : 'ADN del Jugador'}
            </h2>
            <InfoTooltip
              title={UI_CONCEPT_GLOSSARY.adnJugador.title}
              description={UI_CONCEPT_GLOSSARY.adnJugador.description}
              formulaOrRule={UI_CONCEPT_GLOSSARY.adnJugador.formulaOrRule}
              marketsOrInsight={UI_CONCEPT_GLOSSARY.adnJugador.marketsOrInsight}
              iconClassName="w-3.5 h-3.5"
            />
          </div>
          <span
            className="bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white text-[11px] font-bold px-3 py-1 rounded-full whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(14,165,233,0.35)]"
            title={archetypeTooltip}
          >
            {archetypeShort}
          </span>
        </div>

        {/* Strengths / Weaknesses (2 columns with sleek horizontal bars) */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          {/* PUNTOS FUERTES */}
          <div className="space-y-2.5 min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#34D399]">
              Puntos Fuertes
            </div>
            <div className="space-y-2.5">
              {strongTraits.map((trait, sIdx) => {
                const theme = getTraitBarTheme(trait.value, false, sIdx);
                const traitGlossary = DNA_TRAIT_GLOSSARY[trait.id];
                const pct = Math.max(0, Math.min(100, trait.value));
                return (
                  <div key={trait.id} className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[12px] font-semibold text-[#E2E8F0] whitespace-nowrap">
                          {trait.label}
                        </span>
                        {traitGlossary && (
                          <InfoTooltip
                            title={traitGlossary.title}
                            description={traitGlossary.description}
                            formulaOrRule={traitGlossary.formulaOrRule}
                            marketsOrInsight={traitGlossary.marketsOrInsight}
                            iconClassName="w-3 h-3"
                          />
                        )}
                      </div>
                      <span
                        className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded tabular-nums leading-none shrink-0 border ${
                          sIdx === 2
                            ? 'bg-[#0EA5E9]/18 border-[#0EA5E9]/45 text-[#38BDF8]'
                            : 'bg-[#10B981]/18 border-[#10B981]/45 text-[#34D399]'
                        }`}
                      >
                        {trait.value}
                      </span>
                    </div>
                    <div className="h-[5px] w-full rounded-full bg-[#1E293B] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: theme.barColor,
                          boxShadow: `0 0 8px ${theme.barGlow}`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PUNTOS DÉBILES */}
          <div className="space-y-2.5 min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#FB923C]">
              Puntos Débiles
            </div>
            <div className="space-y-2.5">
              {weakTraits.map((trait, wIdx) => {
                const traitGlossary = DNA_TRAIT_GLOSSARY[trait.id];
                const pct = Math.max(0, Math.min(100, trait.value));
                const isCoral = wIdx === 1;
                const barColor = isCoral ? '#F43F5E' : '#F59E0B';
                const barGlow = isCoral
                  ? 'rgba(244,63,94,0.45)'
                  : 'rgba(245,158,11,0.45)';
                return (
                  <div key={trait.id} className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[12px] font-semibold text-[#E2E8F0] whitespace-nowrap">
                          {trait.label}
                        </span>
                        {traitGlossary && (
                          <InfoTooltip
                            title={traitGlossary.title}
                            description={traitGlossary.description}
                            formulaOrRule={traitGlossary.formulaOrRule}
                            marketsOrInsight={traitGlossary.marketsOrInsight}
                            iconClassName="w-3 h-3"
                          />
                        )}
                      </div>
                      <span
                        className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded tabular-nums leading-none shrink-0 border ${
                          isCoral
                            ? 'bg-[#F43F5E]/18 border-[#F43F5E]/45 text-[#FB7185]'
                            : 'bg-[#F59E0B]/18 border-[#F59E0B]/45 text-[#FBBF24]'
                        }`}
                      >
                        {trait.value}
                      </span>
                    </div>
                    <div className="h-[5px] w-full rounded-full bg-[#1E293B] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: barColor,
                          boxShadow: `0 0 8px ${barGlow}`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* PERFIL TÉCNICO */}
        <div className="relative z-10 space-y-2 pt-2 border-t border-[#1E293B]/70">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Perfil Técnico
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[10px] bg-[#0D1526] border border-[#1E293B] px-2.5 py-2.5 text-center">
              <div className="text-[10.5px] font-medium text-[#94A3B8] whitespace-nowrap">
                Hold %
              </div>
              <div className="mt-1 text-[16px] font-black text-[#F8FAFC] tabular-nums whitespace-nowrap">
                {row.dna.holdRatePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-[10px] bg-[#0D1526] border border-[#1E293B] px-2.5 py-2.5 text-center">
              <div className="text-[10.5px] font-medium text-[#94A3B8] whitespace-nowrap">
                Break %
              </div>
              <div className="mt-1 text-[16px] font-black text-[#F8FAFC] tabular-nums whitespace-nowrap">
                {row.dna.breakRatePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-[10px] bg-[#0D1526] border border-[#1E293B] px-2.5 py-2.5 text-center">
              <div className="text-[10.5px] font-medium text-[#94A3B8] whitespace-nowrap">
                1º Saque
              </div>
              <div className="mt-1 text-[16px] font-black text-[#F8FAFC] tabular-nums whitespace-nowrap">
                {row.dna.firstServeInPct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* LECTURA DEL JUGADOR */}
        <div
          className="relative z-10 rounded-[12px] bg-[#0D1526]/90 border border-[#1E293B] border-l-[3px] border-l-[#0EA5E9] p-3 flex flex-col gap-2"
          data-panel="lectura-jugador"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Lectura del Jugador
            </span>
            <span className="rounded border border-[#1E293B] bg-[#111B2E] px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8] tabular-nums whitespace-nowrap">
              {dnaAnalysis.sampleQuality.label} · n={dnaAnalysis.sampleQuality.validMatches}
            </span>
          </div>

          <p className="text-[12px] leading-relaxed text-[#CBD5E1]">
            {dnaAnalysis.summarySegments.map((segment, idx) => (
              <span key={idx} className={getSummarySegmentClass(segment.tone, segment.bold)}>
                {segment.text}
              </span>
            ))}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10.5px] text-[#94A3B8] truncate">
              {dnaAnalysis.archetype.primary.label}
              {dnaAnalysis.archetype.secondary.length > 0
                ? ` · ${dnaAnalysis.archetype.secondary.map((s) => s.shortLabel).join(' · ')}`
                : ''}
            </span>
            <button
              type="button"
              aria-expanded={dnaAnalysisOpen}
              onClick={(e) => {
                e.stopPropagation();
                setDnaAnalysisOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#38BDF8] hover:underline transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dnaAnalysisOpen ? (
                <>
                  <span>Ocultar análisis</span>
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </>
              ) : (
                <span>Ver análisis completo →</span>
              )}
            </button>
          </div>

          {dnaAnalysisOpen && (
            <div className="pt-2.5 mt-1 border-t border-[#1E293B] space-y-2.5">
              {dnaAnalysis.detailed.sections.map((section) => {
                const accentClass =
                  section.code === '02'
                    ? 'text-[#34D399]'
                    : section.code === '03'
                    ? 'text-[#FBBF24]'
                    : section.code === '04'
                    ? 'text-[#38BDF8]'
                    : 'text-[#CBD5E1]';
                return (
                  <div key={section.code} className="space-y-1">
                    <div className={`text-[10.5px] font-extrabold uppercase tracking-wider ${accentClass}`}>
                      {section.code}. {section.title}
                    </div>
                    {section.paragraphs.map((p, idx) => (
                      <p key={idx} className="text-[11.5px] text-[#E2E8F0] leading-relaxed">
                        {p}
                      </p>
                    ))}
                    {section.bullets.length > 0 && (
                      <ul className="space-y-1 pl-3 list-disc marker:text-[#475569]">
                        {section.bullets.map((b, idx) => (
                          <li key={idx} className="text-[11.5px] text-[#E2E8F0] leading-relaxed">
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}

              <div className="pt-2 border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-[10.5px] text-[#94A3B8]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span>Muestra: {dnaAnalysis.detailed.footer.sampleLabel}</span>
                  <span>·</span>
                  <span>Sup.: {dnaAnalysis.detailed.footer.surfaceLabel}</span>
                  <span>·</span>
                  <span>n={dnaAnalysis.detailed.footer.validMatchesCount}</span>
                </div>
                <InfoTooltip
                  title={`Metodología (${dnaAnalysis.detailed.footer.tourLabel} · n=${dnaAnalysis.detailed.footer.peerPoolSize})`}
                  description={dnaAnalysis.detailed.footer.methodologyNote}
                  iconClassName="w-3 h-3"
                />
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
};
