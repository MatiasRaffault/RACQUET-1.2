import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gauge,
  HeartPulse,
  Lightbulb,
  Plane,
  Radio,
  Target,
  X,
  Zap,
} from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import {
  computeTopIndexAccordionAnalytics,
  type AccordionBarPoint,
} from '../engine/topIndexAccordionAnalytics';
import {
  computePhysicalTelemetry,
  computeSurfaceBreakdown,
  formatReadableDateEs,
  type TelemetryMatchScope,
  type TimelineDaySlot,
} from '../engine/physicalTelemetry';
import {
  analyzePlayerDNA,
  type SummarySegmentTone,
} from '../engine/playerDnaAnalysis';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { InfoTooltip } from './InfoTooltip';
import {
  DNA_TRAIT_GLOSSARY,
  getPeriodLabel,
  UI_CONCEPT_GLOSSARY,
} from '../data/metricsGlossary';

const TELEMETRY_SCOPE_OPTIONS: ReadonlyArray<{
  key: TelemetryMatchScope;
  label: string;
  activeClass: string;
}> = [
  { key: 'OFFICIAL', label: 'Oficiales', activeClass: 'bg-[#00F5B8] text-[#060912]' },
  { key: 'EXHIBITION', label: 'Exhibición', activeClass: 'bg-[#A855F7] text-white' },
  { key: 'ALL', label: 'Ambos', activeClass: 'bg-[#008BFF] text-white' },
];

interface PlayerAccordionProps {
  row: ComputedPlayerRow;
  metricDef: MetricDefinition;
  filters: FilterState;
  top100Avg?: number | null;
  compareCandidates?: ComputedPlayerRow[];
  telemetryScope?: TelemetryMatchScope;
  onTelemetryScopeChange?: (scope: TelemetryMatchScope) => void;
  onPeriodChange?: (period: FilterState['period']) => void;
  onOpenPropsForPlayer: (playerId: string) => void;
}

const QUICK_PERIOD_OPTIONS: Array<{ key: FilterState['period']; label: string }> = [
  { key: 'U5', label: 'U5' },
  { key: 'U10', label: 'U10' },
  { key: 'U15', label: 'U15' },
  { key: 'U20', label: 'U20' },
  { key: 'SEASON', label: 'Temp' },
  { key: 'ALL', label: 'Hist' },
];

interface TraitCard {
  id: string;
  label: string;
  value: number;
  icon: React.FC<{ className?: string }>;
}

function getSummarySegmentClass(tone: SummarySegmentTone, bold?: boolean): string {
  const weight = bold ? 'font-bold' : 'font-medium';
  switch (tone) {
    case 'strength':
      return `${weight} text-[#00F5B8]`;
    case 'weakness':
      return `${weight} text-[#FF8A00]`;
    case 'context':
      return `${weight} text-[#38BDF8]`;
    default:
      return `${weight} text-[#F1F5F9]`;
  }
}

function getTraitStyle(value: number, isWeakness: boolean, strengthIdx: number) {
  if (isWeakness) {
    return {
      container: 'bg-[#FF8A00]/[0.09] border border-[#FF8A00]/80',
      icon: 'text-[#FF8A00]',
      badge: 'bg-[#FF8A00] text-[#060912]',
    };
  }
  if (value >= 90 || strengthIdx === 0) {
    return {
      container: 'bg-[#CBFF00]/[0.09] border border-[#CBFF00]/80',
      icon: 'text-[#CBFF00]',
      badge: 'bg-[#CBFF00] text-[#060912]',
    };
  }
  if (value >= 75 || strengthIdx === 1) {
    return {
      container: 'bg-[#00F5B8]/[0.09] border border-[#00F5B8]/80',
      icon: 'text-[#00F5B8]',
      badge: 'bg-[#00F5B8] text-[#060912]',
    };
  }
  return {
    container: 'bg-[#008BFF]/[0.12] border border-[#008BFF]/85',
    icon: 'text-[#38BDF8]',
    badge: 'bg-[#008BFF] text-white',
  };
}

function getMetricValueLabel(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

function buildSmoothCurvePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function getLoadNodeColor(load: number): string {
  if (load >= 70) return '#FF4D4D';
  if (load >= 40) return '#FF8A00';
  return '#00F5B8';
}

function getDayDotClasses(slot: TimelineDaySlot): string {
  if (slot.isRest) {
    return 'bg-[#0B1120] border-2 border-[#00F5B8]/60';
  }
  if (slot.intensity === 'heavy') {
    return 'bg-[#FF4D4D] border-2 border-[#FEE2E2]/80 shadow-[0_0_10px_rgba(255,77,77,0.65)]';
  }
  if (slot.intensity === 'moderate') {
    return 'bg-[#FF8A00] border-2 border-[#FED7AA]/80 shadow-[0_0_10px_rgba(255,138,0,0.6)]';
  }
  return 'bg-[#00F5B8] border-2 border-[#CCFBF1]/80 shadow-[0_0_10px_rgba(0,245,184,0.6)]';
}

function formatShortDayDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  const mIdx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${months[mIdx]}`;
}

function getCompactMatchLabel(label: string, dense: boolean): string {
  if (!dense) return label;
  const trimmed = label.trim();
  const parts = trimmed.split(/\s+/);
  const surname = parts[parts.length - 1] ?? trimmed;
  const clean = surname.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ-]/g, '');
  if (clean.includes('-')) {
    // e.g. Auger-Aliassime -> Aug
    return clean.split('-')[0].slice(0, 3);
  }
  return clean.slice(0, 3);
}

export const PlayerAccordion: React.FC<PlayerAccordionProps> = ({
  row,
  metricDef,
  filters,
  top100Avg,
  compareCandidates = [],
  telemetryScope,
  onTelemetryScopeChange,
  onPeriodChange,
  onOpenPropsForPlayer,
}) => {
  const [compareOpen, setCompareOpen] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<AccordionBarPoint | null>(null);
  const [selectedBarId, setSelectedBarId] = useState<string | null>(null);
  const [selectedTimelineDate, setSelectedTimelineDate] = useState<string | null>(null);
  const [localTelemetryScope, setLocalTelemetryScope] = useState<TelemetryMatchScope>('ALL');
  const [dnaAnalysisOpen, setDnaAnalysisOpen] = useState(false);
  const activeTelemetryScope = telemetryScope ?? localTelemetryScope;
  const handleTelemetryScopeChange = (nextScope: TelemetryMatchScope) => {
    setLocalTelemetryScope(nextScope);
    setSelectedTimelineDate(null);
    onTelemetryScopeChange?.(nextScope);
  };
  useEffect(() => {
    setSelectedBarId(null);
    setHoveredBar(null);
  }, [row.player.playerId, metricDef.key, filters.period, filters.surface, filters.tournament]);
  useEffect(() => {
    setDnaAnalysisOpen(false);
  }, [row.player.playerId]);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const chartCloseTimerRef = useRef<number | null>(null);
  const timelineCloseTimerRef = useRef<number | null>(null);
  const barPointerTypeRef = useRef<'mouse' | 'touch' | 'pen'>('mouse');

  const clearChartCloseTimer = () => {
    if (chartCloseTimerRef.current !== null) {
      window.clearTimeout(chartCloseTimerRef.current);
      chartCloseTimerRef.current = null;
    }
  };
  const clearTimelineCloseTimer = () => {
    if (timelineCloseTimerRef.current !== null) {
      window.clearTimeout(timelineCloseTimerRef.current);
      timelineCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (chartCloseTimerRef.current !== null) window.clearTimeout(chartCloseTimerRef.current);
      if (timelineCloseTimerRef.current !== null) window.clearTimeout(timelineCloseTimerRef.current);
    };
  }, []);

  // Capture-phase outside tap/click & Escape dismissal ("tacto inteligente")
  useEffect(() => {
    if (!selectedBarId && !selectedTimelineDate && !hoveredBar) return;

    const handlePointerDownOutside = (e: PointerEvent) => {
      barPointerTypeRef.current =
        e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse';
      const target = e.target as Node | null;
      if (
        (selectedBarId || hoveredBar) &&
        !(target && chartContainerRef.current?.contains(target))
      ) {
        clearChartCloseTimer();
        setSelectedBarId(null);
        setHoveredBar(null);
      }
      if (
        selectedTimelineDate &&
        !(target && timelineContainerRef.current?.contains(target))
      ) {
        clearTimelineCloseTimer();
        setSelectedTimelineDate(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearChartCloseTimer();
        clearTimelineCloseTimer();
        setSelectedBarId(null);
        setHoveredBar(null);
        setSelectedTimelineDate(null);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedBarId, selectedTimelineDate, hoveredBar]);

  const otherPlayers = useMemo(
    () => compareCandidates.filter((c) => c.player.playerId !== row.player.playerId),
    [compareCandidates, row.player.playerId]
  );
  const [selectedRivalId, setSelectedRivalId] = useState<string>('');
  const activeRival =
    otherPlayers.find((p) => p.player.playerId === selectedRivalId) ?? otherPlayers[0] ?? null;

  const analytics = computeTopIndexAccordionAnalytics(row, metricDef, filters);
  const periodLabel = getPeriodLabel(filters.period, analytics.totalMatchesInPeriod);
  const isRangeMode = analytics.chartMode === 'monthly' || analytics.chartMode === 'yearly';
  const axisSpan = Math.max(0.01, analytics.maxAxis - analytics.minAxis);
  const valueToPct = (val: number) =>
    Math.min(100, Math.max(0, ((val - analytics.minAxis) / axisSpan) * 100));

  const surfaceBreakdown = useMemo(
    () => computeSurfaceBreakdown(row.allMatches, metricDef),
    [row.allMatches, metricDef]
  );
  const telemetry = useMemo(
    () => computePhysicalTelemetry(row, undefined, activeTelemetryScope),
    [row, activeTelemetryScope]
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

  const isScrollableChart = isRangeMode && analytics.bars.length > 12;
  const isDenseMatchMode = !isRangeMode && analytics.bars.length >= 16;
  const isU15Mode = !isRangeMode && analytics.bars.length > 10 && analytics.bars.length < 16;
  const isMidMatchMode = !isRangeMode && analytics.bars.length > 5 && analytics.bars.length <= 10;
  const chartGapClass = isRangeMode
    ? 'gap-1.5'
    : analytics.bars.length <= 5
    ? 'gap-3'
    : analytics.bars.length <= 10
    ? 'gap-2.5'
    : analytics.bars.length <= 15
    ? 'gap-2'
    : 'gap-1.5';
  const matchBarWidthClass =
    analytics.bars.length <= 5
      ? 'w-full max-w-[44px]'
      : analytics.bars.length <= 10
      ? 'w-full max-w-[36px]'
      : analytics.bars.length <= 15
      ? 'w-full max-w-[28px]'
      : 'w-full max-w-[24px]';
  const proyFr = isDenseMatchMode
    ? '1.65fr'
    : isU15Mode
    ? '1.5fr'
    : isMidMatchMode
    ? '1.2fr'
    : '1fr';
  const chartTrackGridStyle: React.CSSProperties | undefined = isScrollableChart
    ? undefined
    : { gridTemplateColumns: `repeat(${analytics.bars.length}, minmax(0, 1fr)) minmax(0, ${proyFr})` };
  const effectiveTop100Avg =
    top100Avg !== null && top100Avg !== undefined ? top100Avg : row.baselineAvgForMetric;

  const probBadgeClasses =
    analytics.probabilityTone === 'high'
      ? 'bg-[#00F5B8]/15 border-[#00F5B8]/40 text-[#00F5B8]'
      : analytics.probabilityTone === 'mid'
      ? 'bg-[#008BFF]/15 border-[#008BFF]/40 text-[#38BDF8]'
      : 'bg-[#FF3B30]/15 border-[#FF3B30]/40 text-[#FF4D4D]';

  // Split 5 DNA traits dynamically into top 3 Puntos Fuertes + bottom 2 Puntos Débiles
  const allTraits: TraitCard[] = [
    {
      id: 'servePower',
      label: row.dna.servePower >= 85 ? 'Saque Élite' : 'Potencia Saque',
      value: row.dna.servePower,
      icon: Zap,
    },
    {
      id: 'consistency',
      label: 'Consistencia',
      value: row.dna.consistency,
      icon: Target,
    },
    {
      id: 'secondServe',
      label: row.dna.secondServeQuality >= 70 ? '2° Saque Sólido' : '2° Saque',
      value: row.dna.secondServeQuality,
      icon: Radio,
    },
    {
      id: 'returnStrength',
      label: 'Fuerza al Resto',
      value: row.dna.returnStrength,
      icon: ArrowLeftRight,
    },
    {
      id: 'clutch',
      label: 'Presión / Clutch',
      value: row.dna.pressurePerformance,
      icon: Gauge,
    },
  ];
  const sortedTraits = [...allTraits].sort((a, b) => b.value - a.value);
  const strongTraits = sortedTraits.slice(0, 3);
  const weakTraits = [...sortedTraits.slice(3)].sort((a, b) => a.value - b.value);

  const holdPct = row.dna.holdRatePct;
  const breakPct = row.dna.breakRatePct;
  const archetypeShort = dnaAnalysis.archetype.primary.shortLabel;
  const archetypeTooltip =
    dnaAnalysis.archetype.secondary.length > 0
      ? `${dnaAnalysis.archetype.primary.label} · ${dnaAnalysis.archetype.secondary
          .map((s) => s.label)
          .join(' · ')}`
      : dnaAnalysis.archetype.primary.label;

  const thresholdLinePct = Math.min(90, Math.max(10, valueToPct(analytics.threshold)));

  // Option H: 270° radial gauge SVG geometry (radius 52, sweep 270° — generous interior room)
  const gaugeRadius = 52;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeArcLength = gaugeCircumference * 0.75; // 270°
  const gaugeFilledLength = gaugeArcLength * (telemetry.fatigueScore / 100);
  const gaugeColor =
    telemetry.tier === 'critical'
      ? '#FF4D4D'
      : telemetry.tier === 'medium'
      ? '#FF8A00'
      : '#00F5B8';
  const statusPillCls =
    telemetry.tier === 'critical'
      ? 'bg-[#DC2626] text-white'
      : telemetry.tier === 'medium'
      ? 'bg-[#FF8A00] text-[#060912]'
      : 'bg-[#00F5B8] text-[#060912]';
  const alertBoxCls =
    telemetry.alert.tone === 'danger'
      ? 'bg-[#DC2626]/15 border border-[#EF4444]/40 text-[#FEE2E2]'
      : telemetry.alert.tone === 'warn'
      ? 'bg-[#FF8A00]/15 border border-[#FF8A00]/45 text-[#FED7AA]'
      : 'bg-[#00F5B8]/12 border border-[#00F5B8]/40 text-[#CCFBF1]';
  const alertIconColor =
    telemetry.alert.tone === 'danger'
      ? 'text-[#FF6B6B]'
      : telemetry.alert.tone === 'warn'
      ? 'text-[#FF8A00]'
      : 'text-[#00F5B8]';

  // Option H: 7-day SVG cumulative stress curve geometry (compact 92px)
  const curveSvgW = 700;
  const curveSvgH = 92;
  const curvePadTop = 12;
  const curvePadBottom = 10;
  const peakLoad7d = Math.max(...telemetry.timelineDays.map((d) => d.cumulativeLoad), 0);
  const curvePoints = telemetry.timelineDays.map((slot, i) => {
    const x = ((i + 0.5) / 7) * curveSvgW;
    const norm = Math.max(0, Math.min(1, slot.cumulativeLoad / 100));
    const y = curvePadTop + (1 - norm) * (curveSvgH - curvePadTop - curvePadBottom);
    return { x, y, slot };
  });
  const curveStrokePath = buildSmoothCurvePath(curvePoints);
  const curveAreaPath =
    curvePoints.length > 0
      ? `${curveStrokePath} L ${curvePoints[curvePoints.length - 1].x.toFixed(1)} ${curveSvgH} L ${curvePoints[0].x.toFixed(1)} ${curveSvgH} Z`
      : '';

  const gradIdCurve = `curve-stroke-${row.player.playerId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const gradIdArea = `curve-area-${row.player.playerId.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="relative space-y-3 w-full">
      {/* ============================================================
          ROW 1: TOP ANALYTICAL PAIR (50% BAR CHART / 50% ADN)
         ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-stretch">
        {/* LEFT CARD (50%): Metric Bar Chart + Surface Breakdown */}
        <div className="bg-[#0B1120] border border-white/10 rounded-xl p-3.5 flex flex-col justify-between min-w-0">
          <div className="flex flex-col gap-2">
            {/* Title + Inline Quick Period Selector */}
            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 min-w-0">
              <h3 className="text-[15.5px] font-bold text-white leading-tight whitespace-nowrap">
                {metricDef.label} · {row.player.officialName}
              </h3>
              {onPeriodChange && (
                <div
                  role="group"
                  aria-label="Selector rápido de muestra"
                  className="bg-[#0D1526] border border-white/10 rounded-lg p-0.5 flex items-center gap-0.5 shrink-0"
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
                        className={`text-[12px] font-semibold px-2 py-0.5 rounded-md transition whitespace-nowrap ${
                          active
                            ? 'bg-[#00F5B8] text-[#060912]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Subtitle + Hit Rate + Probability Pill */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-[22px] font-extrabold text-[#00F5B8] font-mono tabular-nums leading-none">
                  {analytics.hitRatePct.toFixed(1)}%
                </span>
                <span className="text-[13px] text-[#E2E8F0] font-mono tabular-nums">
                  {analytics.hits} / {analytics.activeBarsCount}
                  {isRangeMode ? ` ${analytics.barUnitLabel}` : ''} · Over{' '}
                  {analytics.threshold.toFixed(1)}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[12px] font-semibold whitespace-nowrap shrink-0 ${probBadgeClasses}`}
                >
                  {analytics.probabilityLabel}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-[#CBD5E1]">
                <span>({analytics.windowSubtitle})</span>
                {isScrollableChart && (
                  <span className="font-semibold text-[#00F5B8] whitespace-nowrap">
                    Deslizá →
                  </span>
                )}
              </div>
            </div>

            {/* 4 Compact KPI Chips + Range Whisker Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <span className="bg-[#0D1526] border border-white/15 rounded-md px-2 py-0.5 text-[12px] text-[#CBD5E1] whitespace-nowrap">
                  Prom:{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {formatRankingMetricValue(analytics.avg10, metricDef.format)}
                  </strong>
                </span>
                <span className="bg-[#0D1526] border border-white/15 rounded-md px-2 py-0.5 text-[12px] text-[#CBD5E1] whitespace-nowrap">
                  Aciertos:{' '}
                  <strong className="font-mono tabular-nums text-[#00F5B8]">
                    {analytics.hits}
                  </strong>
                </span>
                <span className="bg-[#0D1526] border border-white/15 rounded-md px-2 py-0.5 text-[12px] text-[#CBD5E1] whitespace-nowrap">
                  Fallos:{' '}
                  <strong className="font-mono tabular-nums text-[#FF4D4D]">
                    {analytics.misses}
                  </strong>
                </span>
                <span className="bg-[#0D1526] border border-white/15 rounded-md px-2 py-0.5 text-[12px] text-[#CBD5E1] whitespace-nowrap">
                  Media Top 100:{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {formatRankingMetricValue(effectiveTop100Avg, metricDef.format)}
                  </strong>
                </span>
              </div>
              {isRangeMode && (
                <div
                  className="inline-flex items-center gap-2 text-[11.5px] font-mono text-[#CBD5E1] bg-[#0D1526] border border-white/10 rounded-md px-2 py-0.5 whitespace-nowrap"
                  aria-hidden="true"
                >
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#00F5B8]" />
                    <span>Prom.</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-flex flex-col items-center justify-center h-3 w-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      <span className="w-[1.5px] h-1.5 bg-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full bg-white/80" />
                    </span>
                    <span>Mín–Máx</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Dynamic Bar Chart (match mode: h-[186px] | monthly/yearly range-whisker mode: h-[252px]) */}
          <div
            ref={chartContainerRef}
            className="mt-2 pt-1 relative"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') {
                barPointerTypeRef.current = 'mouse';
                clearChartCloseTimer();
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') {
                clearChartCloseTimer();
                chartCloseTimerRef.current = window.setTimeout(() => {
                  setHoveredBar(null);
                  setSelectedBarId(null);
                }, 120);
              }
            }}
          >
            {/* Unclipped interactive hover tooltip for Temporada (monthly) & Histórico (yearly) */}
            {isRangeMode && hoveredBar && hoveredBar.hasData && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute -top-2 right-0 z-40 rounded-lg border border-[#00F5B8]/50 bg-[#060C18]/95 backdrop-blur-md px-3 py-1.5 shadow-[0_10px_28px_rgba(3,7,18,0.88)] text-[12px] font-mono tabular-nums flex flex-wrap items-center gap-x-3 gap-y-0.5"
              >
                <span className="font-bold text-white whitespace-nowrap">
                  {hoveredBar.fullLabel ?? hoveredBar.opponentName}
                </span>
                <span className="text-[#CBD5E1] whitespace-nowrap">
                  Prom:{' '}
                  <strong className={hoveredBar.isHit ? 'text-[#00F5B8]' : 'text-[#FF8A00]'}>
                    {getMetricValueLabel(hoveredBar.value, metricDef)}
                  </strong>
                </span>
                {hoveredBar.max !== undefined && (
                  <span className="text-[#CBD5E1] whitespace-nowrap">
                    Máx: <strong className="text-white">{getMetricValueLabel(hoveredBar.max, metricDef)}</strong>
                  </span>
                )}
                {hoveredBar.min !== undefined && (
                  <span className="text-[#CBD5E1] whitespace-nowrap">
                    Mín: <strong className="text-[#E2E8F0]">{getMetricValueLabel(hoveredBar.min, metricDef)}</strong>
                  </span>
                )}
                <span className="text-[#94A3B8] whitespace-nowrap">
                  n = <strong className="text-white">{hoveredBar.matchesCount ?? 0}</strong> part.
                </span>
              </div>
            )}

            <div
              className={`relative flex gap-2 items-stretch ${
                isRangeMode ? 'h-[252px]' : 'h-[186px]'
              }`}
              onMouseLeave={() => setHoveredBar(null)}
            >
              {/* Y-axis ticks + pinned threshold pill */}
              <div
                className={`w-10 shrink-0 relative ${
                  isScrollableChart ? 'pb-[28px]' : 'pb-[26px]'
                } ${isRangeMode ? 'pt-8' : 'pt-5'} select-none`}
              >
                <div className="h-full flex flex-col justify-between text-right text-[11.5px] font-mono tabular-nums text-[#CBD5E1]">
                  <span>{analytics.maxAxis}</span>
                  <span
                    className={Math.abs(thresholdLinePct - 50) < 16 ? 'opacity-0' : 'opacity-100'}
                  >
                    {analytics.midAxis}
                  </span>
                  <span>{analytics.minAxis}</span>
                </div>
                <div
                  className="absolute right-[-6px] z-30 pointer-events-none"
                  style={{
                    bottom: `calc(${isScrollableChart ? '1.75rem' : '1.625rem'} + ${
                      (thresholdLinePct / 100) * (isRangeMode ? 182 : 134)
                    }px)`,
                  }}
                >
                  <span className="block translate-y-1/2 bg-[#062E26] border border-[#00F5B8] text-[#00F5B8] text-[10.5px] font-bold font-mono tabular-nums px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap">
                    &gt;{analytics.threshold.toFixed(1)}
                  </span>
                </div>
              </div>

              {/* Plot area (strictly contained horizontal scroll ONLY for Temporada/Histórico > 12 bars) */}
              <div
                className={`flex-1 w-0 min-w-0 relative ${
                  isScrollableChart ? 'overflow-x-auto scroll-smooth pb-1' : 'overflow-visible'
                }`}
                aria-label={`Gráfico de ${analytics.bars.length} ${analytics.barUnitLabel}`}
              >
                <div className={isScrollableChart ? 'inline-block min-w-full' : 'w-full'}>
                  <div
                    className={`relative ${
                      isRangeMode ? 'h-[214px] pt-8' : 'h-[154px] pt-5'
                    } border-b border-white/15`}
                  >
                    {/* Inner coordinate canvas below top headroom */}
                    <div
                      className={`relative w-full h-full ${
                        isScrollableChart
                          ? `flex items-end ${chartGapClass}`
                          : `grid items-end ${chartGapClass}`
                      }`}
                      style={chartTrackGridStyle}
                    >
                      {/* Horizontal gridlines */}
                      <div className="absolute inset-x-0 top-0 border-t border-white/[0.08] pointer-events-none" />
                      <div
                        className="absolute inset-x-0 border-t border-white/[0.06] pointer-events-none"
                        style={{ bottom: '50%' }}
                      />

                      {/* Dashed Mint Threshold Line */}
                      <div
                        className="absolute inset-x-0 z-20 border-t border-dashed border-[#00F5B8]/85 pointer-events-none"
                        style={{ bottom: `${thresholdLinePct}%` }}
                      />

                      {/* Match / Monthly / Yearly Bars */}
                      {analytics.bars.map((bar, idx) => {
                        const colWidthCls = isScrollableChart
                          ? isRangeMode
                            ? 'min-w-[44px] w-[48px] shrink-0'
                            : 'min-w-[32px] w-[36px] shrink-0'
                          : 'w-full min-w-0';

                        // Empty month placeholder in Temporada (no matches played yet in that month)
                        if (isRangeMode && bar.hasData === false) {
                          return (
                            <div
                              key={`${bar.matchId}-${idx}`}
                              className={`${colWidthCls} h-full flex flex-col items-center justify-end relative group`}
                              title={`${bar.fullLabel}: Sin partidos registrados`}
                              onMouseEnter={() => setHoveredBar(null)}
                            >
                              <span className="text-[11px] font-mono text-slate-500 mb-1.5 select-none">
                                —
                              </span>
                              <div className="w-6 h-[2px] rounded-full bg-white/15" />
                            </div>
                          );
                        }

                        // Redesigned clean range-whisker column for Temporada (monthly) & Histórico (yearly)
                        if (isRangeMode) {
                          const avgPct = Math.max(3, valueToPct(bar.value));
                          const minPct = valueToPct(bar.min ?? bar.value);
                          const maxPct = valueToPct(bar.max ?? bar.value);
                          const whiskerHeightPct = Math.max(0, maxPct - minPct);
                          const isHovered = hoveredBar?.matchId === bar.matchId;
                          const hasDistinctRange =
                            bar.min !== undefined &&
                            bar.max !== undefined &&
                            Math.abs(bar.max - bar.min) > 0.01;
                          const showMinLabel = hasDistinctRange && whiskerHeightPct >= 14;
                          const showAvgInside =
                            analytics.bars.length <= 10 ? avgPct >= 26 : isHovered;
                          const minInsideBottom = minPct < 14;
                          const tooltipText = `${bar.fullLabel} · Promedio: ${getMetricValueLabel(
                            bar.value,
                            metricDef
                          )} · Máx: ${getMetricValueLabel(
                            bar.max ?? bar.value,
                            metricDef
                          )} · Mín: ${getMetricValueLabel(
                            bar.min ?? bar.value,
                            metricDef
                          )} · Partidos jugados: ${bar.matchesCount ?? 0}`;

                          const isSelected = selectedBarId === bar.matchId;
                          return (
                            <div
                              key={`${bar.matchId}-${idx}`}
                              role="button"
                              tabIndex={0}
                              aria-pressed={isSelected}
                              aria-label={`${bar.fullLabel}: ${getMetricValueLabel(bar.value, metricDef)}`}
                              className={`${colWidthCls} h-full relative group cursor-pointer focus:outline-none`}
                              title={tooltipText}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBarId((prev) => (prev === bar.matchId ? null : bar.matchId));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSelectedBarId((prev) => (prev === bar.matchId ? null : bar.matchId));
                                }
                              }}
                              onMouseEnter={() => setHoveredBar(bar)}
                              onFocus={() => setHoveredBar(bar)}
                              onBlur={() => setHoveredBar(null)}
                              onMouseLeave={() => setHoveredBar(null)}
                            >
                              {/* Hover/selected spotlight rail */}
                              <div
                                className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[92%] rounded-md transition-opacity duration-150 ${
                                  isSelected
                                    ? 'bg-[#00F5B8]/10 opacity-100 ring-1 ring-[#00F5B8]/40'
                                    : isHovered
                                    ? 'bg-white/[0.06] opacity-100'
                                    : 'opacity-0'
                                }`}
                              />

                              {/* Solid Translucent Average Bar with crisp bright crest */}
                              <div
                                className={`absolute bottom-0 left-1/2 -translate-x-1/2 z-10 w-8 max-w-[82%] rounded-t-[5px] border-t-2 transition-all duration-200 ${
                                  bar.isHit ? 'border-[#E6FF99]' : 'border-[#FED7AA]'
                                } ${
                                  isSelected
                                    ? 'brightness-125 ring-2 ring-[#00F5B8]'
                                    : isHovered
                                    ? 'brightness-120 ring-1 ring-white/40'
                                    : ''
                                }`}
                                style={{
                                  height: `${Math.max(4, avgPct)}%`,
                                  background: bar.isHit
                                    ? 'linear-gradient(180deg, rgba(203,255,0,0.72) 0%, rgba(0,245,184,0.62) 55%, rgba(0,139,255,0.45) 100%)'
                                    : 'linear-gradient(180deg, rgba(255,138,0,0.72) 0%, rgba(255,59,48,0.52) 100%)',
                                }}
                              />

                              {/* Sleek Range Whisker (Mín – Máx) with circular end nodes */}
                              {hasDistinctRange && (
                                <div
                                  className="absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none"
                                  style={{
                                    bottom: `${minPct}%`,
                                    height: `${Math.max(2, whiskerHeightPct)}%`,
                                  }}
                                >
                                  {/* Vertical stem */}
                                  <div className="absolute left-1/2 -translate-x-1/2 inset-y-0 w-[2px] bg-white/90 shadow-[0_0_6px_rgba(6,9,18,0.95)]" />
                                  {/* Max top circular node */}
                                  <div className="absolute left-1/2 -translate-x-1/2 -top-[4px] w-2 h-2 rounded-full bg-white border-[1.5px] border-[#070D19] shadow-[0_0_6px_rgba(255,255,255,0.65)]" />
                                  {/* Min bottom circular node */}
                                  <div className="absolute left-1/2 -translate-x-1/2 -bottom-[4px] w-2 h-2 rounded-full bg-[#CBD5E1] border-[1.5px] border-[#070D19] shadow-[0_0_4px_rgba(6,9,18,0.9)]" />

                                  {/* Máx value pill cleanly ABOVE top node */}
                                  <span
                                    className={`absolute left-1/2 -translate-x-1/2 -top-[21px] text-[10.5px] leading-none font-mono tabular-nums font-bold px-1 py-[2px] rounded whitespace-nowrap shadow-sm border ${
                                      isHovered
                                        ? 'bg-white text-[#060912] border-white'
                                        : 'bg-[#070D19]/92 text-white border-white/15'
                                    }`}
                                  >
                                    {getMetricValueLabel(bar.max!, metricDef)}
                                  </span>

                                  {/* Mín value pill cleanly below node (or inside bottom base if near 0) */}
                                  {showMinLabel && (
                                    <span
                                      className={`absolute left-1/2 -translate-x-1/2 ${
                                        minInsideBottom ? 'bottom-[7px]' : '-bottom-[19px]'
                                      } text-[10px] leading-none font-mono tabular-nums font-semibold px-1 py-[1.5px] rounded whitespace-nowrap transition-opacity duration-150 ${
                                        isHovered
                                          ? 'bg-[#070D19] text-[#E2E8F0] border border-white/30 opacity-100'
                                          : 'bg-[#070D19]/88 text-[#CBD5E1] border border-white/10 opacity-95'
                                      }`}
                                    >
                                      {getMetricValueLabel(bar.min!, metricDef)}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Average value badge positioned cleanly at the bar crest without crowding Máx/Mín */}
                              {showAvgInside && (
                                <span
                                  className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none text-[10.5px] leading-none font-mono tabular-nums font-extrabold text-[#060912] bg-white px-1.5 py-[2px] rounded shadow-[0_2px_6px_rgba(0,0,0,0.55)] whitespace-nowrap"
                                  style={{
                                    bottom: `${Math.max(
                                      minInsideBottom ? 24 : 10,
                                      Math.min(82, avgPct - 9)
                                    )}%`,
                                  }}
                                >
                                  {metricDef.format === 'num1'
                                    ? bar.value.toFixed(1)
                                    : getMetricValueLabel(bar.value, metricDef)}
                                </span>
                              )}

                              {/* Single-value label when min === max (e.g. 1 match in month) */}
                              {!hasDistinctRange && (
                                <span
                                  className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none text-[10.5px] leading-none font-mono tabular-nums font-bold text-white bg-[#070D19]/92 border border-white/15 px-1 py-[2px] rounded whitespace-nowrap"
                                  style={{ bottom: `calc(${Math.max(4, avgPct)}% + 6px)` }}
                                >
                                  {getMetricValueLabel(bar.value, metricDef)}
                                </span>
                              )}
                            </div>
                          );
                        }

                        // Classic single-match bar (U5, U10, U15, U20)
                        const barHeightPct = Math.max(
                          8,
                          Math.min(100, valueToPct(Math.abs(bar.value)))
                        );
                        const isMatchSelected = selectedBarId === bar.matchId;
                        const isMatchHovered = hoveredBar?.matchId === bar.matchId;
                        return (
                          <button
                            key={`${bar.matchId}-${idx}`}
                            type="button"
                            aria-pressed={isMatchSelected}
                            aria-label={`${formatReadableDateEs(bar.date, true)} vs ${bar.opponentName}${
                              bar.score ? ` · ${bar.score}` : ''
                            }: ${getMetricValueLabel(bar.value, metricDef)}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBarId((prev) => (prev === bar.matchId ? null : bar.matchId));
                            }}
                            onMouseEnter={() => setHoveredBar(bar)}
                            onMouseLeave={() => setHoveredBar(null)}
                            onFocus={() => setHoveredBar(bar)}
                            onBlur={() => setHoveredBar(null)}
                            className={`${colWidthCls} h-full flex flex-col items-center justify-end relative group cursor-pointer focus:outline-none`}
                            title={`${formatReadableDateEs(bar.date, true)} vs ${bar.opponentName}${
                              bar.score ? ` (${bar.won ? 'V' : 'D'} ${bar.score})` : ''
                            } · ${bar.surface}: ${getMetricValueLabel(bar.value, metricDef)} — Clic para fijar`}
                          >
                            {(isMatchSelected || isMatchHovered) && (
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[92%] rounded-md ${
                                  isMatchSelected
                                    ? 'bg-[#00F5B8]/10 ring-1 ring-[#00F5B8]/50'
                                    : 'bg-white/[0.05]'
                                }`}
                              />
                            )}
                            <span
                              className={`relative z-30 font-bold font-mono tabular-nums rounded leading-tight mb-0.5 whitespace-nowrap ${
                                isMatchSelected
                                  ? 'text-[#00F5B8] bg-[#0B1120] ring-1 ring-[#00F5B8]/60'
                                  : 'text-white'
                              } ${
                                !isRangeMode && analytics.bars.length >= 11
                                  ? 'text-[9.5px] tracking-tighter px-0 py-0 bg-transparent'
                                  : 'text-[11.5px] px-1 py-[1px] bg-[#0B1120]/90'
                              }`}
                            >
                              {getMetricValueLabel(bar.value, metricDef)}
                            </span>
                            <div
                              className={`relative z-10 ${matchBarWidthClass} rounded-t-[5px] transition-all duration-200 ${
                                isMatchSelected
                                  ? 'brightness-125 ring-2 ring-white/80'
                                  : 'group-hover:brightness-115'
                              }`}
                              style={{
                                height: `${barHeightPct}%`,
                                background: bar.isHit
                                  ? 'linear-gradient(180deg, #CBFF00 0%, #00F5B8 50%, #008BFF 100%)'
                                  : 'linear-gradient(180deg, #FF8A00 0%, #FF3B30 100%)',
                              }}
                            />
                          </button>
                        );
                      })}

                      {/* Projection Bar */}
                      <div
                        className={`${
                          isScrollableChart ? 'w-[44px] shrink-0' : 'w-full min-w-0'
                        } h-full flex flex-col items-center justify-end relative`}
                        title={`Proyección ponderada (${periodLabel.short}×0.6 + Base×0.4): ${analytics.projectionValue}`}
                      >
                        <div
                          className={`relative z-30 flex flex-col items-center mb-1 gap-[1px] leading-[1.05] bg-[#0B1120]/95 rounded border border-[#00F5B8]/30 ${
                            isDenseMatchMode ? 'px-0.5 py-[1px]' : 'px-1 py-[2px]'
                          }`}
                        >
                          <span
                            className={`font-bold text-[#00F5B8] uppercase ${
                              isDenseMatchMode ? 'text-[7.5px] tracking-normal' : 'text-[9px] tracking-wider'
                            }`}
                          >
                            PROY.
                          </span>
                          <span
                            className={`font-bold font-mono tabular-nums text-[#00F5B8] ${
                              isDenseMatchMode ? 'text-[9.5px]' : 'text-[11px]'
                            }`}
                          >
                            {analytics.projectionValue.toFixed(1)}
                          </span>
                        </div>
                        <div
                          className={`relative z-10 ${
                            isRangeMode ? 'w-8 max-w-[82%]' : matchBarWidthClass
                          } rounded-t-[5px]`}
                          style={{
                            height: `${Math.max(
                              10,
                              Math.min(100, valueToPct(Math.abs(analytics.projectionValue)))
                            )}%`,
                            backgroundColor: 'rgba(0, 245, 184, 0.14)',
                            border: '2px dashed #00F5B8',
                            borderBottom: 'none',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* X-axis labels (readable 12px year YYYY / month Ene–Dic / adaptive opponent surname) */}
                  <div
                    className={`${
                      isScrollableChart
                        ? `flex ${chartGapClass}`
                        : `grid ${chartGapClass}`
                    } mt-2`}
                    style={chartTrackGridStyle}
                  >
                    {analytics.bars.map((bar, idx) => {
                      const colWidthCls = isScrollableChart
                        ? isRangeMode
                          ? 'min-w-[44px] w-[48px] shrink-0'
                          : 'min-w-[32px] w-[36px] shrink-0'
                        : 'w-full min-w-0';
                      const isHovered = hoveredBar?.matchId === bar.matchId;
                      const isSelected = selectedBarId === bar.matchId;
                      return (
                        <button
                          key={`lbl-${bar.matchId}-${idx}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (bar.hasData === false) return;
                            setSelectedBarId((prev) => (prev === bar.matchId ? null : bar.matchId));
                          }}
                          className={`${colWidthCls} text-center cursor-pointer transition-colors ${
                            isRangeMode
                              ? 'text-[12px] font-mono font-semibold tabular-nums tracking-tight truncate'
                              : isDenseMatchMode
                              ? 'text-[8.5px] font-medium tracking-tighter whitespace-nowrap overflow-hidden'
                              : 'text-[10.5px] font-medium truncate'
                          } ${
                            bar.hasData === false
                              ? 'text-slate-500 cursor-default'
                              : isSelected
                              ? 'text-[#00F5B8] font-bold'
                              : isHovered
                              ? 'text-[#00F5B8]'
                              : 'text-[#E2E8F0] hover:text-white'
                          }`}
                          title={
                            isRangeMode
                              ? `${bar.fullLabel}${
                                  bar.hasData ? ` · ${bar.matchesCount ?? 0} part.` : ' · Sin partidos'
                                }`
                              : `${formatReadableDateEs(bar.date, true)} · vs ${bar.opponentName}`
                          }
                        >
                          {isRangeMode
                            ? bar.opponentShort
                            : getCompactMatchLabel(bar.opponentShort, isDenseMatchMode)}
                        </button>
                      );
                    })}
                    <div
                      className={`${
                        isScrollableChart ? 'w-[44px] shrink-0' : 'w-full min-w-0'
                      } text-center ${
                        isDenseMatchMode ? 'text-[9px] tracking-tight' : 'text-[11.5px]'
                      } text-[#00F5B8] font-bold font-mono whitespace-nowrap overflow-hidden`}
                    >
                      {isDenseMatchMode ? 'Proy' : 'Proy.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Match / Period Detail Drawer (click or tap any column) */}
            {(() => {
              const pinnedBar =
                selectedBarId !== null
                  ? analytics.bars.find((b) => b.matchId === selectedBarId && b.hasData !== false) ?? null
                  : null;
              const inspectedBar =
                pinnedBar ??
                (hoveredBar && hoveredBar.hasData !== false ? hoveredBar : null);

              if (!inspectedBar) {
                return (
                  <div className="mt-2.5 flex items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0B1120]/40 px-3 py-1.5 text-[11.5px] text-[#94A3B8]">
                    Toca cualquier columna del gráfico para ver fecha, rival, torneo y resultado.
                  </div>
                );
              }

              // Single match mode (U5 / U10 / U15 / U20)
              if (!isRangeMode) {
                return (
                  <div
                    role="region"
                    aria-label="Detalle del partido seleccionado"
                    className={`mt-2.5 rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] transition-colors ${
                      pinnedBar
                        ? 'border-[#00F5B8]/55 bg-[#060C18]/95 shadow-[0_4px_18px_rgba(0,245,184,0.12)]'
                        : 'border-white/15 bg-[#0B1120]/90'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                      {inspectedBar.won !== undefined && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-extrabold uppercase tracking-wider shrink-0 ${
                            inspectedBar.won
                              ? 'bg-[#00F5B8]/20 border border-[#00F5B8]/50 text-[#00F5B8]'
                              : 'bg-[#FF4D4D]/20 border border-[#FF4D4D]/50 text-[#FF8A8A]'
                          }`}
                        >
                          {inspectedBar.won ? 'Victoria' : 'Derrota'}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap">
                        {formatReadableDateEs(inspectedBar.date, true)}
                      </span>
                      <span className="text-white font-bold truncate">
                        vs {inspectedBar.opponentName}
                      </span>
                      {inspectedBar.score && (
                        <span className="font-mono font-extrabold text-white bg-white/[0.08] border border-white/15 px-2 py-0.5 rounded tabular-nums whitespace-nowrap">
                          {inspectedBar.score}
                        </span>
                      )}
                      <span className="text-[#94A3B8] whitespace-nowrap">
                        {[inspectedBar.tournamentName, inspectedBar.round, inspectedBar.surface]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono font-extrabold text-[13px] tabular-nums whitespace-nowrap ${
                          inspectedBar.isHit ? 'text-[#00F5B8]' : 'text-[#FF8A00]'
                        }`}
                      >
                        {getMetricValueLabel(inspectedBar.value, metricDef)} {metricDef.shortLabel}
                      </span>
                      {pinnedBar && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBarId(null);
                          }}
                          aria-label="Cerrar detalle del partido"
                          className="p-0.5 rounded hover:bg-white/10 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              // Range mode (Temporada / Histórico) pinned panel with real matches list
              if (!pinnedBar) {
                return (
                  <div className="mt-2.5 flex items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0B1120]/40 px-3 py-1.5 text-[11.5px] text-[#94A3B8]">
                    Toca un {analytics.barUnitLabel === 'meses' ? 'mes' : 'año'} para fijar el resumen y ver sus partidos con fecha y resultado.
                  </div>
                );
              }

              return (
                <div
                  role="region"
                  aria-label={`Detalle de ${pinnedBar.fullLabel}`}
                  className="mt-2.5 rounded-lg border border-[#00F5B8]/50 bg-[#060C18]/95 p-2.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-bold text-white">{pinnedBar.fullLabel}</span>
                      <span className="font-mono text-[#CBD5E1] tabular-nums">
                        Prom:{' '}
                        <strong className={pinnedBar.isHit ? 'text-[#00F5B8]' : 'text-[#FF8A00]'}>
                          {getMetricValueLabel(pinnedBar.value, metricDef)}
                        </strong>
                      </span>
                      {pinnedBar.max !== undefined && pinnedBar.min !== undefined && (
                        <span className="font-mono text-[#94A3B8] tabular-nums">
                          Máx {getMetricValueLabel(pinnedBar.max, metricDef)} · Mín{' '}
                          {getMetricValueLabel(pinnedBar.min, metricDef)}
                        </span>
                      )}
                      {pinnedBar.wins !== undefined && pinnedBar.losses !== undefined && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[11px] font-semibold text-white tabular-nums">
                          {pinnedBar.wins}V–{pinnedBar.losses}D
                        </span>
                      )}
                      <span className="font-mono text-[#94A3B8] tabular-nums">
                        {pinnedBar.matchesCount ?? 0} part.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBarId(null);
                      }}
                      aria-label="Cerrar detalle del período"
                      className="p-0.5 rounded hover:bg-white/10 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {pinnedBar.matches && pinnedBar.matches.length > 0 ? (
                    <div className="max-h-36 overflow-y-auto divide-y divide-white/[0.06] rounded-md border border-white/[0.08] bg-[#0B1120]/70">
                      {pinnedBar.matches.map((m) => (
                        <div
                          key={m.matchId}
                          className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span
                              className={`w-4 h-4 rounded text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                                m.won
                                  ? 'bg-[#00F5B8]/20 text-[#00F5B8] border border-[#00F5B8]/40'
                                  : 'bg-[#FF4D4D]/20 text-[#FF8A8A] border border-[#FF4D4D]/40'
                              }`}
                            >
                              {m.won ? 'V' : 'D'}
                            </span>
                            <span className="font-mono text-[#94A3B8] tabular-nums whitespace-nowrap">
                              {formatReadableDateEs(m.date, true)}
                            </span>
                            <span className="text-white font-semibold truncate">
                              vs {m.opponentName}
                            </span>
                            <span className="font-mono font-bold text-[#E2E8F0] tabular-nums whitespace-nowrap">
                              {m.score}
                            </span>
                            <span className="text-[#94A3B8] text-[10.5px] whitespace-nowrap">
                              {m.tournamentName} · {m.surface}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-white tabular-nums whitespace-nowrap">
                            {getMetricValueLabel(m.value, metricDef)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#94A3B8]">
                      Resumen histórico agregado (boxscores individuales no disponibles para este año).
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Real Surface Breakdown Footer (Hard · Clay · Grass) */}
          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <div className="flex flex-wrap items-center gap-3.5">
              {surfaceBreakdown.map((item) => (
                <div
                  key={item.surface}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                  title={`${item.surface}: ${item.count} partidos`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[#CBD5E1] font-medium">{item.surface}:</span>
                  <span className="font-bold text-white tabular-nums">
                    {item.avg !== null
                      ? formatRankingMetricValue(item.avg, metricDef.format)
                      : 'N/D'}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#CBD5E1] font-mono tabular-nums">
              {analytics.chartMode === 'monthly' && (
                <span className="text-[#94A3B8]">
                  Totales 2026 verificados (Ene–Nov) · desglose mensual est.
                </span>
              )}
              <span className="text-white font-semibold">
                Base: {analytics.totalMatchesInPeriod} part.
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT CARD (50%): ADN DEL JUGADOR / JUGADORA (Tight Trait Pills + Technical Strip) */}
        <div
          className="bg-[#0B1120] border border-white/15 rounded-xl p-3.5 flex flex-col justify-between gap-3 min-w-0"
          data-panel="adn-jugador"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4.5 h-4.5 text-[#00F5B8] shrink-0" aria-hidden="true" />
              <h3 className="text-[16px] font-bold text-white tracking-tight leading-tight">
                {row.player.tour === 'WTA' ? 'ADN de la Jugadora' : 'ADN del Jugador'}
              </h3>
              <InfoTooltip
                title={UI_CONCEPT_GLOSSARY.adnJugador.title}
                description={UI_CONCEPT_GLOSSARY.adnJugador.description}
                formulaOrRule={UI_CONCEPT_GLOSSARY.adnJugador.formulaOrRule}
                marketsOrInsight={UI_CONCEPT_GLOSSARY.adnJugador.marketsOrInsight}
                iconClassName="w-3.5 h-3.5"
              />
            </div>
            <span
              className="bg-[#008BFF] text-white text-[12.5px] font-bold px-3 py-0.5 rounded-full whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(0,139,255,0.4)]"
              title={archetypeTooltip}
            >
              {archetypeShort}
            </span>
          </div>

          {/* Tight 2-Column Strength / Weakness Pills (no giant empty gap between label & score) */}
          <div className="flex flex-wrap items-start gap-x-5 gap-y-3 min-w-0">
            {/* PUNTOS FUERTES */}
            <div className="space-y-2 min-w-[210px] flex-1 max-w-[272px]">
              <div className="flex items-center gap-1.5 text-[12px] font-extrabold tracking-wide uppercase text-[#00F5B8]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Puntos Fuertes</span>
              </div>
              <div className="space-y-2">
                {strongTraits.map((trait, sIdx) => {
                  const style = getTraitStyle(trait.value, false, sIdx);
                  const Icon = trait.icon;
                  const traitGlossary = DNA_TRAIT_GLOSSARY[trait.id];
                  return (
                    <div
                      key={trait.id}
                      className={`w-full max-w-[254px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg min-w-0 ${style.container}`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${style.icon}`} aria-hidden="true" />
                        <span className="text-[13px] font-semibold text-white leading-tight truncate">
                          {trait.label}
                        </span>
                        {traitGlossary && (
                          <InfoTooltip
                            title={traitGlossary.title}
                            description={traitGlossary.description}
                            formulaOrRule={traitGlossary.formulaOrRule}
                            marketsOrInsight={traitGlossary.marketsOrInsight}
                            iconClassName="w-3.5 h-3.5"
                          />
                        )}
                      </div>
                      <span
                        className={`text-[13px] font-extrabold px-2 py-0.5 rounded-md tabular-nums leading-none shrink-0 ${style.badge}`}
                      >
                        {trait.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PUNTOS DÉBILES */}
            <div className="space-y-2 min-w-[210px] flex-1 max-w-[272px]">
              <div className="flex items-center gap-1.5 text-[12px] font-extrabold tracking-wide uppercase text-[#FF8A00]">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Puntos Débiles</span>
              </div>
              <div className="space-y-2">
                {weakTraits.map((trait) => {
                  const style = getTraitStyle(trait.value, true, 0);
                  const Icon = trait.icon;
                  const traitGlossary = DNA_TRAIT_GLOSSARY[trait.id];
                  return (
                    <div
                      key={trait.id}
                      className={`w-full max-w-[254px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg min-w-0 ${style.container}`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${style.icon}`} aria-hidden="true" />
                        <span className="text-[13px] font-semibold text-white leading-tight truncate">
                          {trait.label}
                        </span>
                        {traitGlossary && (
                          <InfoTooltip
                            title={traitGlossary.title}
                            description={traitGlossary.description}
                            formulaOrRule={traitGlossary.formulaOrRule}
                            marketsOrInsight={traitGlossary.marketsOrInsight}
                            iconClassName="w-3.5 h-3.5"
                          />
                        )}
                      </div>
                      <span
                        className={`text-[13px] font-extrabold px-2 py-0.5 rounded-md tabular-nums leading-none shrink-0 ${style.badge}`}
                      >
                        {trait.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Technical Profile Summary Strip (Hold / Break / 1st Serve In) */}
          <div className="mt-auto space-y-2 pt-2">
            <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#94A3B8]">
              Perfil técnico
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-[#070D19] border border-white/10 px-3 py-2.5 text-center">
                <div className="text-[11.5px] font-medium text-[#94A3B8]">Hold %</div>
                <div className="text-[15px] font-extrabold font-mono tabular-nums text-[#00F5B8]">
                  {holdPct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-[#070D19] border border-white/10 px-3 py-2.5 text-center">
                <div className="text-[11.5px] font-medium text-[#94A3B8]">Break %</div>
                <div className="text-[15px] font-extrabold font-mono tabular-nums text-[#38BDF8]">
                  {breakPct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-[#070D19] border border-white/10 px-3 py-2.5 text-center">
                <div className="text-[11.5px] font-medium text-[#94A3B8]">1° Saque</div>
                <div className="text-[15px] font-extrabold font-mono tabular-nums text-white">
                  {row.dna.firstServeInPct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Statistical Interpretation Card: Lectura del jugador */}
            <div
              className="bg-[#0F172A]/85 border border-white/15 rounded-lg px-3 py-2.5 space-y-2"
              data-panel="lectura-jugador"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Lightbulb className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                  <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#CBD5E1] truncate">
                    Lectura del jugador
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-[#94A3B8] whitespace-nowrap shrink-0 tabular-nums">
                  {dnaAnalysis.sampleQuality.label} · n={dnaAnalysis.sampleQuality.validMatches}
                </span>
              </div>

              <p className="text-[12.5px] leading-relaxed text-[#F1F5F9]">
                {dnaAnalysis.summarySegments.map((segment, idx) => (
                  <span
                    key={idx}
                    className={getSummarySegmentClass(segment.tone, segment.bold)}
                  >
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
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#38BDF8] hover:text-white transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{dnaAnalysisOpen ? 'Ocultar análisis' : 'Ver análisis completo'}</span>
                  {dnaAnalysisOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              {dnaAnalysisOpen && (
                <div className="pt-2.5 mt-1 border-t border-white/10 space-y-2.5">
                  {dnaAnalysis.detailed.sections.map((section) => {
                    const accentClass =
                      section.code === '02'
                        ? 'text-[#00F5B8]'
                        : section.code === '03'
                        ? 'text-[#FF8A00]'
                        : section.code === '04'
                        ? 'text-[#38BDF8]'
                        : 'text-[#CBD5E1]';
                    return (
                      <div key={section.code} className="space-y-1">
                        <div className={`text-[10.5px] font-extrabold uppercase tracking-wider ${accentClass}`}>
                          {section.code}. {section.title}
                        </div>
                        {section.paragraphs.map((p, idx) => (
                          <p key={idx} className="text-[12px] text-[#E2E8F0] leading-relaxed">
                            {p}
                          </p>
                        ))}
                        {section.bullets.length > 0 && (
                          <ul className="space-y-1 pl-3 list-disc marker:text-white/30">
                            {section.bullets.map((b, idx) => (
                              <li key={idx} className="text-[12px] text-[#E2E8F0] leading-relaxed">
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}

                  {/* Metadata Footer & Methodology Note */}
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] text-[#94A3B8]">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                      <span>Muestra: {dnaAnalysis.detailed.footer.sampleLabel}</span>
                      <span>·</span>
                      <span>Superficie: {dnaAnalysis.detailed.footer.surfaceLabel}</span>
                      <span>·</span>
                      <span>Partidos válidos: {dnaAnalysis.detailed.footer.validMatchesCount}</span>
                      <span>·</span>
                      <span>Act.: {dnaAnalysis.detailed.footer.updatedDate}</span>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <span>Calidad: {dnaAnalysis.detailed.footer.sampleQuality.label}</span>
                      <InfoTooltip
                        title={`Metodología (${dnaAnalysis.detailed.footer.tourLabel} · n=${dnaAnalysis.detailed.footer.peerPoolSize})`}
                        description={dnaAnalysis.detailed.footer.methodologyNote}
                        iconClassName="w-3 h-3"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          ROW 2 (FULL WIDTH): OPTION H — 7-DAY CHRONOLOGICAL TELEMETRY
         ============================================================ */}
      <section
        className="w-full bg-[#0B1120] border border-white/10 rounded-xl p-3"
        data-panel="carga-fisica-option-h"
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <HeartPulse className="w-4 h-4 text-[#FF4D4D] shrink-0" aria-hidden="true" />
            <h3 className="text-[13px] lg:text-[13.5px] font-extrabold text-white tracking-tight uppercase leading-tight">
              Carga Física &amp; Telemetría de Fatiga · Opción H (Cronología 7 Días)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Tipo de partidos en línea cronológica"
              className="inline-flex items-center bg-[#070D19] border border-white/15 rounded-lg p-0.5 gap-0.5"
            >
              {TELEMETRY_SCOPE_OPTIONS.map((opt) => {
                const active = activeTelemetryScope === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTelemetryScopeChange(opt.key);
                    }}
                    className={`text-[12px] font-bold px-2.5 py-1 rounded-md transition whitespace-nowrap cursor-pointer ${
                      active
                        ? `${opt.activeClass} shadow-sm`
                        : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <span
              className={`text-[13px] font-bold px-3 py-1 rounded-full whitespace-nowrap tabular-nums ${statusPillCls}`}
            >
              {telemetry.statusPillText}
            </span>
            {telemetry.tourShift.hasShift && telemetry.tourShift.badgeText && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold px-3 py-1 rounded-full whitespace-nowrap bg-[#FF8A00]/20 border border-[#FF8A00]/60 text-[#FDBA74]">
                <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{telemetry.tourShift.badgeText}</span>
              </span>
            )}
          </div>
        </div>

        {/* 3-Column Internal Grid (21fr / 52fr / 27fr) */}
        <div className="grid grid-cols-1 xl:grid-cols-[21fr_52fr_27fr] gap-3 mt-3 items-stretch">
          {/* A) LEFT COLUMN (21%): LOAD GAUGE & CORE METRICS */}
          <div className="bg-[#070D19] border border-white/10 rounded-lg p-3 flex flex-col items-center justify-between gap-2.5 min-w-0">
            <div className="relative w-[132px] h-[112px] flex items-center justify-center">
              <svg
                viewBox="0 0 140 124"
                className="w-[132px] h-[112px]"
                role="img"
                aria-label={`Carga física ${telemetry.fatigueScore}% ${telemetry.tierLabel}`}
              >
                {/* 270° Background Track */}
                <circle
                  cx="70"
                  cy="66"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${gaugeArcLength} ${gaugeCircumference}`}
                  transform="rotate(135 70 66)"
                />
                {/* Active Fatigue Arc */}
                <circle
                  cx="70"
                  cy="66"
                  r={gaugeRadius}
                  fill="none"
                  stroke={gaugeColor}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${gaugeFilledLength} ${gaugeCircumference}`}
                  transform="rotate(135 70 66)"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pb-1 pointer-events-none">
                <span className="text-[24px] font-extrabold text-white tabular-nums leading-none">
                  {telemetry.fatigueScore}%
                </span>
                <span
                  className="text-[11px] font-bold mt-1 leading-none whitespace-nowrap"
                  style={{ color: gaugeColor }}
                >
                  {telemetry.tierLabel}
                </span>
              </div>
              <span className="absolute bottom-0 left-1.5 text-[10px] font-medium text-[#CBD5E1] tabular-nums">
                0%
              </span>
              <span className="absolute bottom-0 right-1 text-[10px] font-medium text-[#CBD5E1] tabular-nums">
                100%
              </span>
            </div>

            <div className="w-full space-y-1.5 pt-2.5 border-t border-white/10 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">En cancha (14d):</span>
                <span className="font-bold text-white tabular-nums whitespace-nowrap">
                  {telemetry.hours14dLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">Descanso fuera:</span>
                <span className="font-bold text-white tabular-nums whitespace-nowrap">
                  {telemetry.offCourtRestLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">Partidos (7d):</span>
                <span className="font-bold text-white tabular-nums whitespace-nowrap">
                  {telemetry.matches7d}
                  {telemetry.exhibitionMatches7d > 0
                    ? ` (${telemetry.exhibitionMatches7d} exh.)`
                    : ''}{' '}
                  · Pico {peakLoad7d}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">Último partido:</span>
                <span className="font-bold text-white tabular-nums whitespace-nowrap">
                  {telemetry.lastMatchDate
                    ? `${formatReadableDateEs(telemetry.lastMatchDate, false)}${
                        telemetry.lastMatchIsExhibition ? ' (Exh.)' : ''
                      }`
                    : 'Sin registros'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">Viaje / Gira:</span>
                <span className="font-bold text-white whitespace-nowrap truncate">
                  {telemetry.tourShift.detailLabel}
                </span>
              </div>
            </div>
          </div>

          {/* B) CENTER COLUMN (52%): 7-DAY CHRONOLOGICAL TIMELINE + CUMULATIVE CURVE */}
          <div
            ref={timelineContainerRef}
            className="bg-[#070D19] border border-white/10 rounded-lg p-3 flex flex-col justify-between min-w-0"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') {
                clearTimelineCloseTimer();
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') {
                clearTimelineCloseTimer();
                timelineCloseTimerRef.current = window.setTimeout(() => {
                  setSelectedTimelineDate(null);
                }, 120);
              }
            }}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[13.5px] font-bold text-white leading-tight">
                  Línea Cronológica de 7 Días con Curva de Carga Acumulada
                </h4>
                <span className="text-[12px] font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap">
                  {telemetry.windowRangeLabel}
                </span>
              </div>

              {/* 7-Day Column Headers */}
              <div className="grid grid-cols-7 gap-1 mt-2">
                {telemetry.timelineDays.map((slot) => (
                  <div key={`hdr-${slot.date}`} className="text-center min-w-0">
                    <div
                      className={`text-[12px] font-semibold leading-tight ${
                        slot.isToday ? 'text-[#00F5B8]' : 'text-[#E2E8F0]'
                      }`}
                    >
                      {slot.isToday ? 'Hoy' : slot.dayLabel}
                    </div>
                    <div className="text-[11px] text-[#CBD5E1] tabular-nums">
                      {formatShortDayDate(slot.date)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Upper SVG Cumulative Stress Curve + Subtle Reference Lines + Crisp HTML Nodes */}
              <div className="relative h-[92px] w-full mt-1.5 rounded-lg bg-[#0B1120]/50 border border-white/[0.06] overflow-hidden">
                <div className="pointer-events-none absolute inset-x-0 top-[25%] border-t border-dashed border-white/[0.07]" />
                <div className="pointer-events-none absolute inset-x-0 top-[50%] border-t border-dashed border-white/[0.07]" />
                <div className="pointer-events-none absolute inset-x-0 top-[75%] border-t border-dashed border-white/[0.07]" />

                {telemetry.matches7d === 0 && (
                  <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center px-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1120]/90 border border-[#00F5B8]/35 px-3 py-1 text-[12px] font-semibold text-[#E2E8F0] shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-[#00F5B8]" aria-hidden="true" />
                      {peakLoad7d === 0
                        ? activeTelemetryScope === 'OFFICIAL'
                          ? 'Sin partidos oficiales en los últimos 7 días · Carga acumulada 0%'
                          : activeTelemetryScope === 'EXHIBITION'
                          ? 'Sin partidos de exhibición en los últimos 7 días · Carga acumulada 0%'
                          : 'Sin partidos oficiales ni de exhibición en los últimos 7 días · Carga acumulada 0%'
                        : activeTelemetryScope === 'OFFICIAL'
                        ? 'Sin partidos oficiales en los últimos 7 días · Descenso de carga previa'
                        : activeTelemetryScope === 'EXHIBITION'
                        ? 'Sin exhibiciones en los últimos 7 días · Descenso de carga previa'
                        : 'Sin partidos en los últimos 7 días · Descenso de carga previa'}
                    </span>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${curveSvgW} ${curveSvgH}`}
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id={gradIdCurve}
                      gradientUnits="userSpaceOnUse"
                      x1="0"
                      y1="0"
                      x2={curveSvgW}
                      y2="0"
                    >
                      {telemetry.timelineDays.map((slot, i) => (
                        <stop
                          key={`gstop-${slot.date}`}
                          offset={`${(i / Math.max(1, telemetry.timelineDays.length - 1)) * 100}%`}
                          stopColor={getLoadNodeColor(slot.cumulativeLoad)}
                        />
                      ))}
                    </linearGradient>
                    <linearGradient
                      id={gradIdArea}
                      gradientUnits="userSpaceOnUse"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2={curveSvgH}
                    >
                      <stop
                        offset="0%"
                        stopColor={getLoadNodeColor(peakLoad7d)}
                        stopOpacity={peakLoad7d === 0 ? '0.10' : '0.24'}
                      />
                      <stop offset="100%" stopColor="#00F5B8" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path d={curveAreaPath} fill={`url(#${gradIdArea})`} />
                  <path
                    d={curveStrokePath}
                    fill="none"
                    stroke={`url(#${gradIdCurve})`}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Non-distorted circular nodes aligned to exact column centers */}
                {curvePoints.map(({ y, slot }, i) => {
                  const nodeColor = getLoadNodeColor(slot.cumulativeLoad);
                  return (
                    <div
                      key={`cnode-${slot.date}`}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                      style={{
                        left: `${((i + 0.5) / 7) * 100}%`,
                        top: `${(y / curveSvgH) * 100}%`,
                      }}
                      title={`${slot.dayLabel} (${slot.date}): Carga acumulada ${slot.cumulativeLoad}%`}
                    >
                      <span
                        className="block w-2.5 h-2.5 rounded-full border border-[#070D19]"
                        style={{
                          backgroundColor: nodeColor,
                          boxShadow: `0 0 8px ${nodeColor}`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Lower 7-Day Horizontal Node Track & Daily Cards */}
              <div className="relative grid grid-cols-7 gap-1.5 mt-3">
                <div
                  className="pointer-events-none absolute top-[7px] inset-x-[7%] h-[2px] bg-white/15"
                  aria-hidden="true"
                />
                {telemetry.timelineDays.map((slot) => {
                  const isSlotSelected = !slot.isRest && selectedTimelineDate === slot.date;
                  return (
                    <button
                      key={`slot-${slot.date}`}
                      type="button"
                      disabled={slot.isRest}
                      aria-pressed={slot.isRest ? undefined : isSlotSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (slot.isRest) return;
                        setSelectedTimelineDate((prev) =>
                          prev === slot.date ? null : slot.date
                        );
                      }}
                      className={`relative flex flex-col items-center text-center min-w-0 px-0.5 py-1 rounded-md transition-colors ${
                        slot.isRest
                          ? 'cursor-default'
                          : isSlotSelected
                          ? 'bg-[#00F5B8]/12 ring-1 ring-[#00F5B8]/55 cursor-pointer'
                          : 'hover:bg-white/[0.05] cursor-pointer'
                      }`}
                      title={
                        slot.isRest
                          ? `${slot.date} · Descanso (24h sin partido)`
                          : `${slot.date} · ${slot.hasExhibition ? '[Exhibición] ' : ''}${
                              slot.tournamentName ?? ''
                            } vs ${slot.opponentName}${
                              slot.scoreSummary ? ` (${slot.scoreSummary})` : ''
                            } · ${slot.durationLabel} · ${slot.secondaryLabel} · ${
                              slot.setsPlayed
                            } sets`
                      }
                    >
                      <span
                        className={`relative z-10 w-4 h-4 rounded-full mb-2 ${getDayDotClasses(slot)}`}
                        aria-hidden="true"
                      />
                      {slot.isRest ? (
                        <div className="min-w-0 w-full space-y-0.5">
                          <div className="text-[12px] font-semibold text-[#00F5B8] truncate">
                            Descanso
                          </div>
                          <div className="text-[11px] text-[#CBD5E1] leading-tight">
                            24h sin partido
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0 w-full space-y-0.5">
                          {slot.hasExhibition && (
                            <div className="flex justify-center mb-0.5">
                              <span className="inline-flex items-center px-1.5 py-[1px] rounded text-[9.5px] font-extrabold tracking-wider uppercase bg-[#A855F7]/20 border border-[#A855F7]/55 text-[#E9D5FF] leading-none">
                                EXH
                              </span>
                            </div>
                          )}
                          <div className="text-[10.5px] font-bold text-white leading-tight whitespace-nowrap tracking-tight">
                            vs {slot.opponentShort}
                          </div>
                          <div className="text-[11px] font-semibold text-[#E2E8F0] tabular-nums leading-tight">
                            {slot.durationLabel}
                          </div>
                          <div className="text-[11px] text-[#CBD5E1] tabular-nums leading-tight truncate">
                            {slot.secondaryLabel}
                          </div>
                          <div className="text-[11px] text-[#CBD5E1] tabular-nums leading-tight">
                            {slot.setsPlayed} sets
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected 7-day timeline match detail */}
              {selectedTimelineDate && (() => {
                const picked = telemetry.timelineDays.find(
                  (d) => d.date === selectedTimelineDate && !d.isRest
                );
                if (!picked) return null;
                return (
                  <div className="mt-2 rounded-lg border border-[#00F5B8]/45 bg-[#060C18]/95 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {picked.hasExhibition && (
                        <span className="px-1.5 py-[1px] rounded text-[9.5px] font-extrabold uppercase bg-[#A855F7]/20 border border-[#A855F7]/55 text-[#E9D5FF]">
                          Exh
                        </span>
                      )}
                      <span className="font-mono font-semibold text-[#00F5B8] tabular-nums">
                        {formatReadableDateEs(picked.date, true)}
                      </span>
                      <span className="text-white font-bold">vs {picked.opponentName}</span>
                      {picked.scoreSummary && (
                        <span className="font-mono font-extrabold text-white bg-white/[0.08] border border-white/15 px-1.5 py-0.5 rounded tabular-nums">
                          {picked.scoreSummary}
                        </span>
                      )}
                      <span className="text-[#94A3B8]">
                        {picked.tournamentName} · {picked.durationLabel} · {picked.setsPlayed} sets
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTimelineDate(null);
                      }}
                      aria-label="Cerrar detalle del día"
                      className="p-0.5 rounded hover:bg-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* Bottom Totals Bar */}
            <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div
                className={`inline-flex items-center gap-2 text-[12.5px] font-semibold px-3 py-1.5 rounded-lg ${alertBoxCls}`}
              >
                <AlertCircle className={`w-4 h-4 shrink-0 ${alertIconColor}`} aria-hidden="true" />
                <span>{telemetry.alert.text}</span>
              </div>
              <span className="text-[13px] font-bold text-white tabular-nums whitespace-nowrap">
                {telemetry.totalSummaryLabel}
              </span>
            </div>
          </div>

          {/* C) RIGHT COLUMN (27%): SET DECAY & DUAL CTA */}
          <div className="bg-[#070D19] border border-white/10 rounded-lg p-3 flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <h4 className="text-[12.5px] font-extrabold text-white uppercase tracking-tight whitespace-nowrap">
                  Set Decay (Por Set)
                </h4>
                <InfoTooltip
                  title={UI_CONCEPT_GLOSSARY.setDecay.title}
                  description={UI_CONCEPT_GLOSSARY.setDecay.description}
                  formulaOrRule={UI_CONCEPT_GLOSSARY.setDecay.formulaOrRule}
                  marketsOrInsight={UI_CONCEPT_GLOSSARY.setDecay.marketsOrInsight}
                  iconClassName="w-3.5 h-3.5"
                />
              </div>

              <div className="space-y-1.5">
                {/* Set 1 / Baseline (2-set matches) */}
                <div className="rounded-md bg-[#00F5B8]/[0.08] border border-[#00F5B8]/40 px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#00F5B8]">Set 1</span>
                    <span className="text-[11px] font-semibold text-[#CBD5E1] tabular-nums">
                      n={telemetry.setDecay.baseline.sampleSize} · Base 2s
                    </span>
                  </div>
                  <div className="text-[12px] font-semibold text-white tabular-nums mt-0.5 leading-snug whitespace-nowrap">
                    {telemetry.setDecay.baseline.sufficient
                      ? `${telemetry.setDecay.baseline.relativePct}% · ${telemetry.setDecay.baseline.acesPerSet} Aces/s · ${telemetry.setDecay.baseline.firstServePct}% 1°S`
                      : 'Muestra insuficiente'}
                  </div>
                </div>

                {/* Set 2 / Global average */}
                <div className="rounded-md bg-[#FF8A00]/[0.08] border border-[#FF8A00]/45 px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#FF8A00]">Set 2</span>
                    <span className="text-[11px] font-semibold text-[#CBD5E1] tabular-nums">
                      n={telemetry.setDecay.overall.sampleSize} · Prom.
                    </span>
                  </div>
                  <div className="text-[12px] font-semibold text-white tabular-nums mt-0.5 leading-snug whitespace-nowrap">
                    {telemetry.setDecay.overall.sufficient
                      ? `${telemetry.setDecay.overall.relativePct}% · ${telemetry.setDecay.overall.acesPerSet} Aces/s · ${telemetry.setDecay.overall.firstServePct}% 1°S`
                      : 'Muestra insuficiente'}
                  </div>
                </div>

                {/* Set 3 / 3+ set matches (strict <3 guard) */}
                <div className="rounded-md bg-[#FF4D4D]/[0.09] border border-[#FF4D4D]/45 px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#FF4D4D]">Set 3</span>
                    <span className="text-[11px] font-semibold text-[#CBD5E1] tabular-nums">
                      n={telemetry.setDecay.threeSet.sampleSize} · 3+ sets
                    </span>
                  </div>
                  <div className="text-[12px] font-semibold text-white tabular-nums mt-0.5 leading-snug whitespace-nowrap">
                    {telemetry.setDecay.threeSet.sufficient ? (
                      <>
                        {telemetry.setDecay.threeSet.relativePct}% ·{' '}
                        {telemetry.setDecay.threeSet.acesPerSet} Aces/s{' '}
                        <span className="text-[#FF8A8A]">
                          ({telemetry.setDecay.threeSet.deltaVsBasePct}%)
                        </span>
                      </>
                    ) : (
                      'Muestra insuficiente (<3)'
                    )}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#CBD5E1] leading-snug mt-2">
                {telemetry.setDecay.transparencyNote}
              </p>
            </div>

            {/* Bottom Dual CTAs (compact, crisp) */}
            <div className="flex flex-col gap-1.5 mt-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPropsForPlayer(row.player.playerId);
                }}
                className="w-full h-[36px] px-3 rounded-lg font-bold text-[13px] text-white flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#008BFF] to-[#00E5B0] hover:brightness-110 transition shadow-[0_0_14px_rgba(0,139,255,0.35)] whitespace-nowrap"
              >
                <span>Abrir en PlayerProps</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCompareOpen(true);
                }}
                disabled={otherPlayers.length === 0}
                className="w-full h-[36px] px-3 rounded-lg font-semibold text-[13px] text-white bg-[#0B1120] border border-white/25 hover:border-[#008BFF] disabled:opacity-40 transition whitespace-nowrap"
              >
                Comparar vs...
              </button>
            </div>
          </div>
        </div>

      </section>

      {/* Inline High-Legibility Comparison Dialog */}
      {compareOpen && activeRival && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Comparar ${row.player.officialName} vs ${activeRival.player.officialName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060912]/80 backdrop-blur-sm p-4"
          onClick={(e) => {
            e.stopPropagation();
            setCompareOpen(false);
          }}
        >
          <div
            className="w-full max-w-xl bg-[#0B1120] border border-white/20 rounded-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-[18px] font-bold text-white tracking-tight">
                Comparativa Directa · {metricDef.shortLabel}
              </h4>
              <button
                type="button"
                aria-label="Cerrar comparativa"
                onClick={() => setCompareOpen(false)}
                className="w-9 h-9 rounded-lg border border-white/20 flex items-center justify-center text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-bold text-[#00F5B8]">
                {row.player.officialName}
              </span>
              <label className="flex items-center gap-2 text-[13px] font-medium text-[#CBD5E1]">
                <span>vs</span>
                <select
                  aria-label="Seleccionar rival para comparar"
                  value={activeRival.player.playerId}
                  onChange={(e) => setSelectedRivalId(e.target.value)}
                  className="bg-[#111C31] border border-white/25 rounded-lg px-2.5 py-1.5 text-[14px] font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#008BFF]"
                >
                  {otherPlayers.map((p) => (
                    <option key={p.player.playerId} value={p.player.playerId}>
                      {p.player.officialName} (#{p.player.latestRank})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="divide-y divide-white/10 border border-white/15 rounded-xl overflow-hidden">
              {[
                {
                  label: metricDef.label,
                  a: row.activeMetricValue ?? 0,
                  b: activeRival.activeMetricValue ?? 0,
                  fmt: (v: number) => formatRankingMetricValue(v, metricDef.format, filters.mode),
                  lowerBetter: metricDef.sortDir === 'asc',
                },
                {
                  label: 'Hold %',
                  a: row.dna.holdRatePct,
                  b: activeRival.dna.holdRatePct,
                  fmt: (v: number) => `${v.toFixed(1)}%`,
                  lowerBetter: false,
                },
                {
                  label: 'Break %',
                  a: row.dna.breakRatePct,
                  b: activeRival.dna.breakRatePct,
                  fmt: (v: number) => `${v.toFixed(1)}%`,
                  lowerBetter: false,
                },
                {
                  label: 'Potencia Saque',
                  a: row.dna.servePower,
                  b: activeRival.dna.servePower,
                  fmt: (v: number) => `${v}`,
                  lowerBetter: false,
                },
                {
                  label: 'Consistencia',
                  a: row.dna.consistency,
                  b: activeRival.dna.consistency,
                  fmt: (v: number) => `${v}`,
                  lowerBetter: false,
                },
                {
                  label: 'Recuperación',
                  a: row.physicalLoad.recoveryIndex,
                  b: activeRival.physicalLoad.recoveryIndex,
                  fmt: (v: number) => `${Math.round(v)}%`,
                  lowerBetter: false,
                },
                {
                  label: 'Fatiga 14d',
                  a: row.physicalLoad.fat14dHours,
                  b: activeRival.physicalLoad.fat14dHours,
                  fmt: (v: number) => `${v.toFixed(1)}h`,
                  lowerBetter: true,
                },
              ].map((item) => {
                const aWins = item.lowerBetter ? item.a < item.b : item.a > item.b;
                const bWins = item.lowerBetter ? item.b < item.a : item.b > item.a;
                return (
                  <div
                    key={item.label}
                    className="grid grid-cols-[1fr_1.4fr_1fr] items-center px-4 py-2.5 bg-[#0E1629]/80"
                  >
                    <span
                      className={`text-[15px] font-extrabold tabular-nums ${
                        aWins ? 'text-[#00F5B8]' : 'text-white'
                      }`}
                    >
                      {item.fmt(item.a)}
                    </span>
                    <span className="text-[13px] font-semibold text-[#CBD5E1] text-center">
                      {item.label}
                    </span>
                    <span
                      className={`text-[15px] font-extrabold tabular-nums text-right ${
                        bWins ? 'text-[#00F5B8]' : 'text-white'
                      }`}
                    >
                      {item.fmt(item.b)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="h-[40px] px-4 rounded-xl border border-white/25 text-[14px] font-semibold text-white hover:bg-white/10 transition"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareOpen(false);
                  onOpenPropsForPlayer(row.player.playerId);
                }}
                className="h-[40px] px-4 rounded-xl text-[14px] font-bold text-white bg-gradient-to-r from-[#008BFF] to-[#00E5B0] hover:brightness-110 transition flex items-center gap-1.5"
              >
                <span>Abrir en PlayerProps</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
