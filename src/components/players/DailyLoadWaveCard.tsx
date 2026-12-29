import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { LoadFormatFilter, LoadWindowMatchSummary } from './competitiveLoadData';
import { matchPassesLedgerFilter, type LoadLedgerFilter } from './loadDashboardData';
import { buildDailyLoadWaveModel, type CrestAnnotation } from './dailyLoadWaveData';

export interface DailyLoadWaveCardProps {
  windowDays: 14 | 30;
  windowMatches: LoadWindowMatchSummary[];
  formatFilter?: LoadFormatFilter;
  selectedMatchId: string | null;
  ledgerFilter: LoadLedgerFilter;
  onSelectMatch: (matchId: string | null) => void;
  /** When true, omits outer card chrome/header/footer to fill L4 Tab 1 cleanly. */
  embedded?: boolean;
}

function getBandSubLabel(text: string): { title: string; range: string } {
  const match = text.match(/^(.*?)\s*\(([^)]+)\)$/);
  if (!match) return { title: text, range: '' };
  return { title: match[1], range: `(${match[2]})` };
}

function getHoverZoneMeta(crest: CrestAnnotation): {
  label: string;
  textClass: string;
  barColor: string;
  borderClass: string;
} {
  if (crest.isCriticalWeight) {
    return {
      label: 'Peso Crítico',
      textClass: 'text-[#FCA5A5]',
      barColor: 'linear-gradient(90deg, #EF4444 0%, #B91C1C 100%)',
      borderClass: 'border-[#EF4444]/65',
    };
  }
  if (crest.isHighWeight) {
    return {
      label: 'Peso Alto',
      textClass: 'text-[#FDBA74]',
      barColor: 'linear-gradient(90deg, #F97316 0%, #EA580C 100%)',
      borderClass: 'border-[#F97316]/60',
    };
  }
  const isBo5 = Boolean(crest.isBo5);
  const midMin = isBo5 ? 2.0 : 1.3;
  if (crest.effectiveHours >= midMin) {
    return {
      label: 'Peso Medio',
      textClass: 'text-[#7DD3FC]',
      barColor: 'linear-gradient(90deg, #0EA5E9 0%, #0284C7 100%)',
      borderClass: 'border-[#0EA5E9]/55',
    };
  }
  return {
    label: 'Liviano',
    textClass: 'text-[#6EE7B7]',
    barColor: 'linear-gradient(90deg, #10B981 0%, #059669 100%)',
    borderClass: 'border-[#10B981]/55',
  };
}

function getCrestPillTransform(align: CrestAnnotation['align']): string {
  if (align === 'left') return 'translateX(-8px)';
  if (align === 'right') return 'translateX(calc(-100% + 8px))';
  return 'translateX(-50%)';
}

export const DailyLoadWaveCard: React.FC<DailyLoadWaveCardProps> = ({
  windowDays,
  windowMatches,
  formatFilter = 'MIXTO',
  selectedMatchId,
  ledgerFilter,
  onSelectMatch,
  embedded = false,
}) => {
  const [hoveredMatchId, setHoveredMatchId] = useState<string | null>(null);

  const model = useMemo(
    () => buildDailyLoadWaveModel(windowMatches, windowDays, formatFilter),
    [windowMatches, windowDays, formatFilter]
  );

  const isFiltered = ledgerFilter !== 'all';

  const criticalBand = getBandSubLabel(model.scale.labels.critical);
  const highBand = getBandSubLabel(model.scale.labels.high);
  const midBand = getBandSubLabel(model.scale.labels.mid);
  const lowBand = getBandSubLabel(model.scale.labels.low);

  const hoveredCrest = useMemo(
    () =>
      hoveredMatchId
        ? model.crests.find((c) => c.match.matchId === hoveredMatchId) ?? null
        : null,
    [hoveredMatchId, model.crests]
  );

  const kpis = useMemo(() => {
    const count = windowMatches.length;
    const totalMinutes = windowMatches.reduce((acc, m) => acc + m.durationMinutes, 0);
    const totalTb = windowMatches.reduce((acc, m) => acc + m.tiebreaksPlayed, 0);
    const bo5Count = windowMatches.filter((m) => m.bestOf === 5).length;
    const peakCrest = model.crests.reduce<CrestAnnotation | null>(
      (best, c) => (!best || c.effectiveHours > best.effectiveHours ? c : best),
      null
    );
    const rests = windowMatches
      .map((m) => m.restHoursBefore)
      .filter((v): v is number => v !== null);
    const avgRest = rests.length > 0 ? Math.round(rests.reduce((a, b) => a + b, 0) / rests.length) : null;

    return {
      count,
      bo5Count,
      totalHoursText: `${(Math.round((totalMinutes / 60) * 10) / 10).toFixed(1)}h`,
      totalTb,
      peakLabel: peakCrest ? `${peakCrest.durationHours.toFixed(1)}h` : '—',
      peakSub: peakCrest ? peakCrest.dayLabel : '',
      avgRest,
    };
  }, [windowMatches, model.crests]);

  const toggleSelect = (matchId: string) => {
    onSelectMatch(selectedMatchId === matchId ? null : matchId);
  };

  // Compute top clearance above plot so elevated pills sit cleanly inside container
  const minPillTopPx = model.crests.reduce((mn, c) => Math.min(mn, c.pillAnchorYPx - 24), 0);
  const topClearancePx = embedded
    ? minPillTopPx < 0
      ? Math.min(34, Math.abs(minPillTopPx) + 4)
      : 6
    : minPillTopPx < 0
    ? Math.min(62, Math.abs(minPillTopPx) + 10)
    : 16;

  // Key vertical gridline days for broadcast telemetry oscilloscope feel
  const gridDays = useMemo(
    () => model.axisDays.filter((d) => d.dayNumber === 1 || d.dayNumber === windowDays || d.dayNumber % (windowDays === 14 ? 2 : 5) === 0),
    [model.axisDays, windowDays]
  );

  // Right-side numeric P_i threshold ticks aligned exactly with the 4 bands
  const rightTicks = useMemo(
    () => [
      { value: `${model.scale.yMax.toFixed(1)}h`, topPct: 0, color: 'text-[#FCA5A5]' },
      { value: `${model.scale.highMax.toFixed(1)}h`, topPct: model.scale.dividersYPct.criticalHigh, color: 'text-[#F87171]' },
      { value: `${model.scale.midMax.toFixed(1)}h`, topPct: model.scale.dividersYPct.highMid, color: 'text-[#FB923C]' },
      { value: `${model.scale.lowMax.toFixed(1)}h`, topPct: model.scale.dividersYPct.midLow, color: 'text-[#38BDF8]' },
      { value: '0h', topPct: 100, color: 'text-slate-500' },
    ],
    [model.scale]
  );

  return (
    <section
      aria-label={`Carga diaria y picos TB ${windowDays} días`}
      data-testid="dashboard-card-calendar"
      className={
        embedded
          ? 'relative w-full h-full flex-1 min-h-0 flex flex-col text-[#F8FAFC] overflow-visible'
          : 'relative rounded-2xl bg-[#080F1E] border border-[#1E293B] p-5 h-full min-h-[460px] text-[#F8FAFC] flex flex-col justify-between overflow-visible'
      }
    >
      {!embedded && (
        <>
          {/* Subtle top broadcast rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] rounded-t-2xl"
            style={{
              background:
                'linear-gradient(90deg, rgba(249,115,22,0.55) 0%, rgba(14,165,233,0.45) 50%, rgba(16,185,129,0.55) 100%)',
            }}
          />

          {/* Header */}
          <div className="mb-3 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-[13.5px] font-bold tracking-wide text-white leading-tight whitespace-nowrap">
                03. Carga diaria y picos TB ({windowDays}D)
              </h4>

              <div className="flex items-center gap-2 shrink-0">
                {selectedMatchId && (
                  <button
                    type="button"
                    data-testid="wave-clear-selection"
                    onClick={() => onSelectMatch(null)}
                    className="rounded-md bg-sky-500/20 border border-sky-400/55 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Limpiar</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}

                <span
                  data-testid="wave-format-pill"
                  className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                    model.scale.isMixedFormats
                      ? 'text-emerald-300'
                      : model.scale.hasBo5Matches
                      ? 'text-amber-300'
                      : 'text-sky-300'
                  }`}
                >
                  {model.scale.displayBadgeLabel ?? model.scale.formatLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-[11.5px] text-slate-400 leading-snug">
                Esfuerzo estimado por partido y recuperación entre encuentros
              </p>

              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-3 whitespace-nowrap shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="text-[#F97316] font-bold" aria-hidden="true">▲</span>
                  <span>Partido</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="text-[#10B981] font-bold" aria-hidden="true">▼</span>
                  <span>Descanso</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="text-[#F97316] font-bold" aria-hidden="true">●</span>
                  <span>TB</span>
                </span>
                {model.scale.isMixedFormats && (
                  <span className="inline-flex items-center gap-1">
                    <span className="text-amber-300 font-bold" aria-hidden="true">◆</span>
                    <span>BO5</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {model.crests.length === 0 ? (
        <div
          className={`w-full rounded-xl border border-[#1E293B] bg-[#060B14]/80 flex items-center justify-center text-xs text-slate-400 ${
            embedded ? 'flex-1 min-h-0' : 'h-[310px]'
          }`}
        >
          No hay partidos disputados en la ventana de {windowDays}D.
        </div>
      ) : (
        <div className={`w-full flex flex-col flex-1 min-h-0 ${embedded ? '' : 'justify-center'}`}>
          {/* Chart Area */}
          <div
            style={
              embedded
                ? { marginTop: `${topClearancePx}px` }
                : { marginTop: `${topClearancePx}px`, height: `${model.viewBoxHeight}px` }
            }
            className={`w-full relative flex ${embedded ? 'h-[312px] lg:h-full lg:min-h-[300px]' : ''}`}
          >
            {/* Full-width 4 Translucent Calibrated ICC Intensity Zones */}
            <div
              className="absolute inset-0 rounded-xl overflow-hidden border border-[#1E293B] bg-[#060C18] pointer-events-none flex flex-col"
              aria-hidden="true"
            >
              {/* 4. Peso Crítico */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.critical}%`,
                  background:
                    'linear-gradient(90deg, rgba(239,68,68,0.28) 0%, rgba(239,68,68,0.12) 42%, rgba(239,68,68,0.20) 100%)',
                }}
                className="w-full relative border-b border-dashed border-[#EF4444]/60"
              >
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#EF4444]/95 via-[#EF4444]/50 to-[#EF4444]/85" />
              </div>
              {/* 3. Peso Alto */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.high}%`,
                  background:
                    'linear-gradient(90deg, rgba(249,115,22,0.20) 0%, rgba(249,115,22,0.08) 45%, rgba(249,115,22,0.15) 100%)',
                }}
                className="w-full border-b border-dashed border-[#F97316]/48"
              />
              {/* 2. Peso Medio */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.mid}%`,
                  background:
                    'linear-gradient(90deg, rgba(14,165,233,0.16) 0%, rgba(14,165,233,0.06) 45%, rgba(14,165,233,0.12) 100%)',
                }}
                className="w-full border-b border-dashed border-[#0EA5E9]/38"
              />
              {/* 1. Liviano */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.low}%`,
                  background:
                    'linear-gradient(90deg, rgba(16,185,129,0.15) 0%, rgba(16,185,129,0.05) 45%, rgba(16,185,129,0.11) 100%)',
                }}
                className="w-full"
              />
            </div>

            {/* Left Band Label Column — Crisp, high-contrast 4-weight scale */}
            <div
              className="w-[116px] sm:w-[130px] shrink-0 h-full relative z-10 flex flex-col pointer-events-none select-none pl-2.5 pr-2 border-r border-slate-700/45"
              aria-hidden="true"
            >
              <div
                style={{ height: `${model.scale.bandHeightsPct.critical}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-extrabold text-[#FCA5A5] tracking-tight whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] shadow-[0_0_6px_rgba(239,68,68,0.9)] shrink-0" />
                  <span>{criticalBand.title}</span>
                </span>
                <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold text-[#FECACA]/90 tabular-nums whitespace-nowrap pl-3">
                  {criticalBand.range}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.high}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-extrabold text-[#FDBA74] tracking-tight whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" />
                  <span>{highBand.title}</span>
                </span>
                <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold text-[#FED7AA]/90 tabular-nums whitespace-nowrap pl-3">
                  {highBand.range}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.mid}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-extrabold text-[#7DD3FC] tracking-tight whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0EA5E9] shrink-0" />
                  <span>{midBand.title}</span>
                </span>
                <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold text-[#BAE6FD]/90 tabular-nums whitespace-nowrap pl-3">
                  {midBand.range}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.low}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-extrabold text-[#6EE7B7] tracking-tight whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                  <span>{lowBand.title}</span>
                </span>
                <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold text-[#A7F3D0]/90 tabular-nums whitespace-nowrap pl-3">
                  {lowBand.range}
                </span>
              </div>
            </div>

            {/* Plot Column: SVG Wave + Crisp Overlays */}
            <div className="flex-1 h-full relative">
              {/* SVG Wave Curve, Vertical Gradient Area Fills, Guides & Transition Lines */}
              <svg
                viewBox={`0 0 ${model.viewBoxWidth} ${model.viewBoxHeight}`}
                preserveAspectRatio="none"
                className="w-full h-full block overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="icc-wave-up-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FB923C" stopOpacity="0.34" />
                    <stop offset="70%" stopColor="#F97316" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#F97316" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="icc-wave-down-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#34D399" stopOpacity="0.24" />
                    <stop offset="75%" stopColor="#10B981" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Vertical telemetry gridlines on key day ticks */}
                {gridDays.map((d) => {
                  const x = (d.xPct / 100) * model.viewBoxWidth;
                  return (
                    <line
                      key={`vgrid-${d.dayNumber}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={model.viewBoxHeight}
                      stroke="rgba(148,163,184,0.10)"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Vertical BO3 ↔ BO5 format transition guides in Mixto mode */}
                {model.formatTransitions.map((tr) => {
                  const x = (tr.xPct / 100) * model.viewBoxWidth;
                  return (
                    <line
                      key={tr.id}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={model.viewBoxHeight}
                      stroke={tr.toFormat === 5 ? '#F59E0B' : '#38BDF8'}
                      strokeDasharray="6 5"
                      strokeWidth={1.4}
                      opacity={0.55}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Smooth vertical gradient area fill beneath each segment */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-fill`}
                    d={seg.areaPath}
                    fill={seg.direction === 'up' ? 'url(#icc-wave-up-grad)' : 'url(#icc-wave-down-grad)'}
                  />
                ))}

                {/* Vertical dashed guide lines from each crest down to its X-axis day */}
                {model.crests.map((crest) => {
                  const x = (crest.xPct / 100) * model.viewBoxWidth;
                  const y = (crest.yPct / 100) * model.viewBoxHeight;
                  const passesFilter = matchPassesLedgerFilter(crest.match, ledgerFilter);
                  const isDimmed = isFiltered && !passesFilter;
                  const isSelected = selectedMatchId === crest.match.matchId;
                  return (
                    <line
                      key={`guide-${crest.match.matchId}`}
                      x1={x}
                      y1={y}
                      x2={x}
                      y2={model.viewBoxHeight}
                      stroke={
                        isSelected
                          ? '#38BDF8'
                          : crest.isBo5
                          ? '#F59E0B'
                          : crest.hasTiebreak
                          ? '#F97316'
                          : '#475569'
                      }
                      strokeDasharray="3 4"
                      strokeWidth={isSelected ? 1.8 : 1.1}
                      opacity={isDimmed ? 0.22 : isSelected ? 0.95 : 0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Wide soft neon glow halo under the main bicolor stroke */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-glow`}
                    d={seg.strokePath}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={11}
                    strokeOpacity={0.26}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}

                {/* Crisp high-impact bicolor smooth wave stroke */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-stroke`}
                    d={seg.strokePath}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}

                {/* Subtle bottom baseline rule */}
                <line
                  x1={0}
                  y1={model.viewBoxHeight - 0.5}
                  x2={model.viewBoxWidth}
                  y2={model.viewBoxHeight - 0.5}
                  stroke="#334155"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {/* Format Transition Markers (Mixto mode when switching BO3 ↔ BO5) */}
              {model.formatTransitions.map((tr) => (
                <div
                  key={`tr-label-${tr.id}`}
                  style={{ left: `${tr.xPct}%` }}
                  className={`absolute top-2 -translate-x-1/2 z-10 pointer-events-none px-1.5 py-0.5 rounded text-[9.5px] font-bold font-mono whitespace-nowrap ${
                    tr.toFormat === 5
                      ? 'bg-[#291806]/95 border border-amber-400/55 text-amber-300'
                      : 'bg-[#081F35]/95 border border-sky-400/55 text-sky-300'
                  }`}
                >
                  {tr.label}
                </div>
              ))}

              {/* Valley Rest Markers */}
              {model.valleys.map((valley) => {
                const translateX =
                  valley.xPct > 80
                    ? 'translateX(-88%)'
                    : valley.xPct < 15
                    ? 'translateX(-12%)'
                    : 'translateX(-50%)';
                const bottomPx = 14 + valley.staggerTier * 26;
                return (
                  <div
                    key={valley.id}
                    style={{
                      left: `${valley.xPct}%`,
                      bottom: `${bottomPx}px`,
                      transform: translateX,
                    }}
                    className={`absolute z-10 pointer-events-none px-2 py-0.5 rounded border text-[10.5px] font-bold whitespace-nowrap tabular-nums leading-tight ${
                      valley.isLowRest
                        ? 'bg-[#2E1409]/95 border-[#F97316]/65 text-[#FDBA74] shadow-[0_4px_14px_rgba(249,115,22,0.28)]'
                        : 'bg-[#052E24]/95 border-[#10B981]/50 text-[#6EE7B7] shadow-[0_4px_12px_rgba(16,185,129,0.2)]'
                    }`}
                  >
                    {valley.label}
                  </div>
                );
              })}

              {/* Emerald Dots on Baseline for Rest Days Between Matches */}
              {model.axisDays
                .filter((d) => d.isRestDot)
                .map((d) => (
                  <span
                    key={`dot-${d.dayNumber}`}
                    style={{ left: `${d.xPct}%` }}
                    className="absolute bottom-[-3.5px] -translate-x-1/2 w-[7px] h-[7px] rounded-full bg-[#34D399] border border-[#080F1E] shadow-[0_0_6px_rgba(52,211,153,0.75)] pointer-events-none z-10"
                    aria-hidden="true"
                  />
                ))}

              {/* Crest Nodes + TB Glow Halo + BO5 Diamond Accent */}
              {model.crests.map((crest) => {
                const isSelected = selectedMatchId === crest.match.matchId;
                const passesFilter = matchPassesLedgerFilter(crest.match, ledgerFilter);
                const isDimmed = isFiltered && !passesFilter;
                const badgeOnLeft = crest.xPct > 82;

                return (
                  <div
                    key={`node-${crest.match.matchId}`}
                    style={{
                      left: `${crest.xPct}%`,
                      top: `${crest.yPct}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-opacity duration-150 ${
                      isDimmed ? 'opacity-30' : 'opacity-100'
                    }`}
                  >
                    {crest.isCriticalWeight ? (
                      <span
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[32px] h-[32px] rounded-full bg-[#EF4444]/30 ring-2 ring-[#EF4444]/70 pointer-events-none"
                        aria-hidden="true"
                      />
                    ) : crest.hasTiebreak ? (
                      <span
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[28px] h-[28px] rounded-full bg-[#F97316]/25 ring-1 ring-[#F97316]/55 pointer-events-none"
                        aria-hidden="true"
                      />
                    ) : null}

                    <button
                      type="button"
                      data-testid={`wave-node-${crest.match.matchId}`}
                      aria-label={`${crest.dayLabel} ${crest.isBo5 ? 'BO5' : 'BO3'} vs ${crest.match.opponentName}, ${crest.match.gamesPlayed} games, ${crest.durationHours.toFixed(1)} horas${crest.hasTiebreak ? `, ${crest.match.tiebreaksPlayed} tiebreak` : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleSelect(crest.match.matchId)}
                      onMouseEnter={() => setHoveredMatchId(crest.match.matchId)}
                      onMouseLeave={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      onFocus={() => setHoveredMatchId(crest.match.matchId)}
                      onBlur={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      className={`relative block border-2 cursor-pointer transition-transform duration-150 hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                        crest.isBo5 ? 'rounded-[3px] rotate-45' : 'rounded-full'
                      } ${
                        crest.isCriticalWeight
                          ? 'w-[15px] h-[15px] bg-[#EF4444] border-white shadow-[0_0_16px_rgba(239,68,68,0.95)]'
                          : crest.hasTiebreak
                          ? 'w-[14px] h-[14px] bg-[#F97316] border-white shadow-[0_0_14px_rgba(249,115,22,0.9)]'
                          : crest.isBo5
                          ? 'w-[13px] h-[13px] bg-amber-300 border-[#080F1E] ring-2 ring-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.75)]'
                          : 'w-[13px] h-[13px] bg-[#F8FAFC] border-[#080F1E] ring-2 ring-[#38BDF8]/85 shadow-[0_0_10px_rgba(56,189,248,0.65)]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#080F1E] scale-125'
                          : ''
                      }`}
                    />

                    {crest.hasTiebreak && (
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none whitespace-nowrap tabular-nums pointer-events-none ${
                          crest.isCriticalWeight
                            ? 'bg-gradient-to-r from-[#EF4444] to-[#B91C1C] shadow-[0_0_12px_rgba(239,68,68,0.65)]'
                            : 'bg-gradient-to-r from-[#F97316] to-[#EA580C] shadow-[0_0_12px_rgba(249,115,22,0.55)]'
                        } ${badgeOnLeft ? 'right-[20px]' : 'left-[20px]'}`}
                      >
                        +{crest.match.tiebreaksPlayed} TB
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Floating Crest Labels (percentage-anchored to node Y so they never drift at any height) */}
              {model.crests.map((crest) => {
                const isSelected = selectedMatchId === crest.match.matchId;
                const passesFilter = matchPassesLedgerFilter(crest.match, ledgerFilter);
                const isDimmed = isFiltered && !passesFilter;
                const showStem = crest.pillLiftPx > 26;

                return (
                  <React.Fragment key={`pill-wrap-${crest.match.matchId}`}>
                    {showStem && (
                      <span
                        style={{
                          left: `${crest.xPct}%`,
                          top: `calc(${crest.yPct}% - ${crest.pillLiftPx}px)`,
                          height: `${Math.max(0, crest.pillLiftPx - 8)}px`,
                        }}
                        className={`absolute -translate-x-1/2 w-px border-l border-dotted pointer-events-none z-10 ${
                          isSelected
                            ? 'border-[#38BDF8]'
                            : crest.isBo5
                            ? 'border-amber-400/75'
                            : crest.hasTiebreak
                            ? 'border-[#FB923C]/75'
                            : 'border-slate-500/80'
                        } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      data-testid={`wave-pill-${crest.match.matchId}`}
                      style={{
                        left: `${crest.xPct}%`,
                        top: `${crest.yPct}%`,
                        transform: `${getCrestPillTransform(crest.align)} translateY(calc(-100% - ${crest.pillLiftPx}px))`,
                      }}
                      onClick={() => toggleSelect(crest.match.matchId)}
                      onMouseEnter={() => setHoveredMatchId(crest.match.matchId)}
                      onMouseLeave={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      onFocus={() => setHoveredMatchId(crest.match.matchId)}
                      onBlur={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      className={`absolute z-20 px-2.5 py-[3px] rounded-md border text-[11.5px] font-bold font-mono leading-tight whitespace-nowrap tabular-nums cursor-pointer transition-all duration-150 ${
                        crest.isCriticalWeight
                          ? 'bg-[#360E14]/95 border-[#EF4444]/85 text-[#FECACA] shadow-[0_6px_18px_rgba(239,68,68,0.38)]'
                          : crest.isHighWeight
                          ? 'bg-[#2A160B]/95 border-[#F97316]/75 text-[#FED7AA] shadow-[0_6px_18px_rgba(249,115,22,0.28)]'
                          : crest.isBo5
                          ? 'bg-[#241A08]/95 border-amber-400/60 text-amber-200 shadow-[0_6px_18px_rgba(245,158,11,0.2)]'
                          : 'bg-[#111B2E]/95 border-slate-600/90 text-[#F8FAFC] shadow-[0_6px_18px_rgba(2,6,23,0.65)]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#38BDF8] border-[#38BDF8] bg-[#0C2540] z-40'
                          : 'hover:border-sky-400/80 hover:z-40'
                      } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
                    >
                      {crest.pillText}
                    </button>
                  </React.Fragment>
                );
              })}

              {/* High-Impact Readable Hover Match Card */}
              {hoveredCrest && (() => {
                const m = hoveredCrest.match;
                const zoneMeta = getHoverZoneMeta(hoveredCrest);
                const openLeft = hoveredCrest.xPct > 50;
                const openBelow = hoveredCrest.yPct < 52;
                const restIsLow = m.restHoursBefore !== null && m.restHoursBefore < 36;
                return (
                  <div
                    role="tooltip"
                    data-testid="wave-tooltip"
                    style={{
                      left: `${hoveredCrest.xPct}%`,
                      top: `${hoveredCrest.yPct}%`,
                      transform: `translate(${openLeft ? 'calc(-100% - 18px)' : '18px'}, ${
                        openBelow ? '16px' : 'calc(-100% - 16px)'
                      })`,
                    }}
                    className={`absolute z-50 w-[312px] rounded-xl bg-[#070D1A]/98 border ${zoneMeta.borderClass} text-white shadow-[0_24px_60px_rgba(2,6,23,0.96)] backdrop-blur-md overflow-hidden pointer-events-none`}
                  >
                    {/* Top semantic weight accent strip */}
                    <div
                      className="h-[3px] w-full"
                      style={{ background: zoneMeta.barColor }}
                      aria-hidden="true"
                    />

                    <div className="p-3.5 space-y-3">
                      {/* Header: Tournament + Format/Result */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-extrabold tracking-tight text-white leading-snug truncate">
                            {m.tournamentName}
                          </div>
                          <div className="text-[11.5px] font-medium text-slate-300 leading-tight mt-0.5 tabular-nums">
                            {hoveredCrest.dayLabel} · {m.date} · {m.surface} · {m.round}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] font-extrabold leading-none pt-0.5">
                          <span className={m.bestOf === 5 ? 'text-amber-300' : 'text-[#38BDF8]'}>
                            {m.bestOf === 5 ? 'BO5' : 'BO3'}
                          </span>
                          {m.isExhibition && (
                            <span className="text-purple-300">· EXH</span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              m.won
                                ? 'bg-emerald-500/20 text-[#6EE7B7]'
                                : 'bg-rose-500/20 text-[#FCA5A5]'
                            }`}
                          >
                            {m.won ? 'G' : 'P'}
                          </span>
                        </div>
                      </div>

                      {/* Matchup & Score line */}
                      <div className="flex items-center justify-between gap-2.5 border-t border-[#1E293B] pt-2.5">
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-slate-400 mr-1">vs</span>
                          <span className="text-[13.5px] font-bold text-white truncate">
                            {m.opponentName}
                          </span>
                        </div>
                        <span className="font-mono text-[13px] font-extrabold text-[#BAE6FD] whitespace-nowrap tabular-nums">
                          {m.score}
                        </span>
                      </div>

                      {/* Crisp 4-Column Stat Grid */}
                      <div className="grid grid-cols-4 divide-x divide-[#1E293B] rounded-lg bg-[#0D1628] border border-[#1E293B] py-2 text-center tabular-nums">
                        <div>
                          <div className="text-[10.5px] font-semibold text-slate-400 leading-none">
                            Sets
                          </div>
                          <div className="font-mono text-[16px] font-extrabold text-white mt-1 leading-none">
                            {m.setsPlayed}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] font-semibold text-slate-400 leading-none">
                            Games
                          </div>
                          <div className="font-mono text-[16px] font-extrabold text-white mt-1 leading-none">
                            {m.gamesPlayed}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] font-semibold text-slate-400 leading-none">
                            TB
                          </div>
                          <div
                            className={`font-mono text-[16px] font-extrabold mt-1 leading-none ${
                              m.tiebreaksPlayed > 0 ? 'text-[#FB923C]' : 'text-slate-400'
                            }`}
                          >
                            {m.tiebreaksPlayed}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] font-semibold text-slate-400 leading-none">
                            Dur.
                          </div>
                          <div className="font-mono text-[16px] font-extrabold text-white mt-1 leading-none">
                            {hoveredCrest.durationHours.toFixed(1)}h
                          </div>
                        </div>
                      </div>

                      {/* Bottom ICC Telemetry Row */}
                      <div className="flex items-center justify-between gap-2 text-[12px] pt-0.5 tabular-nums">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`font-extrabold whitespace-nowrap ${zoneMeta.textClass}`}>
                            {zoneMeta.label}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-300 font-medium whitespace-nowrap">
                            Carga{' '}
                            <strong className="font-mono font-extrabold text-[#38BDF8]">
                              {hoveredCrest.effectiveHours.toFixed(2)}h
                            </strong>
                          </span>
                        </div>
                        <span className="text-slate-300 font-medium whitespace-nowrap shrink-0">
                          Desc.{' '}
                          <strong
                            className={`font-mono font-extrabold ${
                              m.restHoursBefore === null
                                ? 'text-slate-300'
                                : restIsLow
                                ? 'text-[#FB923C]'
                                : 'text-[#34D399]'
                            }`}
                          >
                            {m.restHoursBefore !== null ? `${m.restHoursBefore}h` : 'Inicio'}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Right-side P_i Equivalent Hours Numeric Scale */}
            <div
              className="hidden sm:block w-[42px] shrink-0 h-full relative z-10 pointer-events-none select-none border-l border-slate-700/40"
              aria-hidden="true"
            >
              {rightTicks.map((tick) => (
                <span
                  key={tick.value}
                  style={{ top: `${tick.topPct}%` }}
                  className={`absolute left-1.5 font-mono text-[10.5px] font-bold tabular-nums whitespace-nowrap leading-none ${
                    tick.topPct === 0
                      ? 'translate-y-1.5'
                      : tick.topPct === 100
                      ? '-translate-y-3'
                      : '-translate-y-1/2'
                  } ${tick.color}`}
                >
                  {tick.value}
                </span>
              ))}
            </div>
          </div>

          {/* Chronological X Axis (D1..D14 / D30) */}
          <div className={`flex ${embedded ? 'mt-1.5' : 'mt-2.5'}`}>
            <div className="w-[116px] sm:w-[130px] shrink-0" aria-hidden="true" />
            <div className="flex-1 relative h-5">
              {model.axisDays.map((day) => {
                const isAnySelected =
                  selectedMatchId !== null && day.matchIds.includes(selectedMatchId);
                const passesSome =
                  !isFiltered ||
                  day.matchIds.some((id) => {
                    const m = windowMatches.find((item) => item.matchId === id);
                    return m ? matchPassesLedgerFilter(m, ledgerFilter) : false;
                  });

                if (day.hasMatch) {
                  const primaryMatchId = day.matchIds[0];
                  return (
                    <button
                      key={`axis-${day.dayNumber}`}
                      type="button"
                      style={{
                        left: `${day.xPct}%`,
                        transform: `translateX(calc(-50% + ${day.axisNudgeXPx}px))`,
                      }}
                      onClick={() => toggleSelect(primaryMatchId)}
                      className={`absolute top-0 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums whitespace-nowrap inline-flex items-center gap-0.5 cursor-pointer transition-all border ${
                        isAnySelected
                          ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] border-sky-300/75 text-white shadow-[0_0_12px_rgba(14,165,233,0.5)] z-20'
                          : 'bg-[#16223A] border-slate-700 text-white hover:bg-[#1E293B] z-10'
                      } ${isFiltered && !passesSome ? 'opacity-30' : 'opacity-100'}`}
                    >
                      <span>{day.label}</span>
                      {day.hasTiebreak && (
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full bg-[#F97316]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                }

                return (
                  <span
                    key={`axis-${day.dayNumber}`}
                    style={{ left: `${day.xPct}%` }}
                    className="absolute top-0.5 -translate-x-1/2 text-[10px] font-medium text-slate-500 tabular-nums whitespace-nowrap select-none"
                  >
                    {day.showLabel ? day.label : '·'}
                  </span>
                );
              })}
            </div>
            <div className="hidden sm:block w-[42px] shrink-0" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Summary Footer Strip (only rendered in standalone mode) */}
      {!embedded && (
        <div className="mt-4 pt-3 border-t border-[#1E293B] grid grid-cols-2 sm:grid-cols-5 divide-x divide-[#1E293B] tabular-nums">
          <div className="pr-3">
            <div className="text-[10.5px] font-medium text-slate-400">Partidos</div>
            <div className="text-base font-extrabold text-white mt-0.5">
              {kpis.count}
              {kpis.bo5Count > 0 && formatFilter === 'MIXTO' && (
                <span className="text-[10.5px] font-semibold text-amber-300 ml-1.5">
                  {kpis.bo5Count} B5
                </span>
              )}
            </div>
          </div>
          <div className="px-3">
            <div className="text-[10.5px] font-medium text-slate-400">Pico máx.</div>
            <div className="text-base font-extrabold text-[#38BDF8] mt-0.5">
              {kpis.peakLabel}
              {kpis.peakSub && (
                <span className="text-[11px] font-semibold text-slate-500 ml-1">
                  {kpis.peakSub}
                </span>
              )}
            </div>
          </div>
          <div className="px-3">
            <div className="text-[10.5px] font-medium text-slate-400">En cancha</div>
            <div className="text-base font-extrabold text-white mt-0.5">{kpis.totalHoursText}</div>
          </div>
          <div className="px-3">
            <div className="text-[10.5px] font-medium text-slate-400">Tiebreaks</div>
            <div
              className={`text-base font-extrabold mt-0.5 ${
                kpis.totalTb > 0 ? 'text-[#FB923C]' : 'text-slate-300'
              }`}
            >
              {kpis.totalTb} TB
            </div>
          </div>
          <div className="pl-3 col-span-2 sm:col-span-1 pt-2 sm:pt-0">
            <div className="text-[10.5px] font-medium text-slate-400">Desc. prom.</div>
            <div
              className={`text-base font-extrabold mt-0.5 ${
                kpis.avgRest !== null && kpis.avgRest < 36
                  ? 'text-[#FB923C]'
                  : kpis.avgRest !== null
                  ? 'text-[#34D399]'
                  : 'text-slate-300'
              }`}
            >
              {kpis.avgRest !== null ? `${kpis.avgRest}h` : '—'}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
