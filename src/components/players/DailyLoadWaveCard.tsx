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
      ? Math.min(56, Math.abs(minPillTopPx) + 12)
      : 14
    : minPillTopPx < 0
    ? Math.min(62, Math.abs(minPillTopPx) + 10)
    : 16;

  // Key vertical gridline days for broadcast telemetry oscilloscope feel
  const gridDays = useMemo(
    () => model.axisDays.filter((d) => d.dayNumber === 1 || d.dayNumber === windowDays || d.dayNumber % (windowDays === 14 ? 2 : 5) === 0),
    [model.axisDays, windowDays]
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
            className={`w-full relative flex ${embedded ? 'flex-1 min-h-[210px]' : ''}`}
          >
            {/* Full-width 4 Translucent Calibrated ICC Intensity Zones */}
            <div
              className="absolute inset-0 rounded-xl overflow-hidden border border-[#1E293B] bg-[#060C18] pointer-events-none flex flex-col"
              aria-hidden="true"
            >
              {/* 4. Crítico */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.critical}%`,
                  backgroundColor: 'rgba(249,115,22,0.06)',
                }}
                className="w-full relative border-b border-dashed border-[#1E293B]"
              />
              {/* 3. Peso Alto */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.high}%`,
                  backgroundColor: 'rgba(249,115,22,0.035)',
                }}
                className="w-full border-b border-dashed border-[#1E293B]"
              />
              {/* 2. Peso Medio */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.mid}%`,
                  backgroundColor: 'rgba(14,165,233,0.035)',
                }}
                className="w-full border-b border-dashed border-[#1E293B]"
              />
              {/* 1. Liviano */}
              <div
                style={{
                  height: `${model.scale.bandHeightsPct.low}%`,
                  backgroundColor: 'rgba(16,185,129,0.04)',
                }}
                className="w-full"
              />
            </div>

            {/* Left Band Label Column — High-contrast 11.5px labels */}
            <div
              className="w-[104px] sm:w-[116px] shrink-0 h-full relative z-10 flex flex-col pointer-events-none select-none pl-2.5 pr-1.5"
              aria-hidden="true"
            >
              <div
                style={{ height: `${model.scale.bandHeightsPct.critical}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[11.5px] font-bold text-[#F87171] whitespace-nowrap">
                  Crítico
                </span>
                <span className="text-[11px] font-semibold text-[#FCA5A5] tabular-nums whitespace-nowrap">
                  {criticalBand.range.replace(/[()]/g, '')}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.high}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[11.5px] font-bold text-[#FB923C] whitespace-nowrap">
                  {highBand.title}
                </span>
                <span className="text-[11px] font-semibold text-[#FDBA74] tabular-nums whitespace-nowrap">
                  {highBand.range.replace(/[()]/g, '')}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.mid}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[11.5px] font-bold text-[#38BDF8] whitespace-nowrap">
                  {midBand.title}
                </span>
                <span className="text-[11px] font-semibold text-[#7DD3FC] tabular-nums whitespace-nowrap">
                  {midBand.range.replace(/[()]/g, '')}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.low}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[11.5px] font-bold text-[#34D399] whitespace-nowrap">
                  {lowBand.title}
                </span>
                <span className="text-[11px] font-semibold text-[#6EE7B7] tabular-nums whitespace-nowrap">
                  {lowBand.range.replace(/[()]/g, '')}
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
                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="icc-wave-down-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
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

                {/* Vertical dashed guide lines from each crest down to its exact X-axis day */}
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
                      stroke={isSelected ? '#38BDF8' : '#64748B'}
                      strokeDasharray="3 3"
                      strokeWidth={isSelected ? 1.5 : 1}
                      opacity={isDimmed ? 0.25 : isSelected ? 0.95 : 0.85}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Crisp bicolor luminous wave stroke (strokeWidth 3) */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-stroke`}
                    d={seg.strokePath}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    style={{
                      filter:
                        seg.direction === 'up'
                          ? 'drop-shadow(0 0 8px rgba(249,115,22,0.75))'
                          : 'drop-shadow(0 0 8px rgba(16,185,129,0.7))',
                    }}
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
                    className={`absolute z-10 pointer-events-none rounded-full px-2.5 py-1 border text-[11px] font-bold whitespace-nowrap tabular-nums leading-tight ${
                      valley.isLowRest
                        ? 'bg-[#F97316]/18 border-[#F97316]/60 text-[#FB923C]'
                        : 'bg-[#10B981]/15 border-[#10B981]/50 text-[#34D399]'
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
                    {crest.hasTiebreak && (
                      <span
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[24px] h-[24px] rounded-full bg-[#F97316]/22 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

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
                      className={`relative block border-2 cursor-pointer transition-transform duration-150 hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-full ${
                        crest.hasTiebreak
                          ? 'w-[12px] h-[12px] bg-[#F97316] border-[#F8FAFC] shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                          : 'w-[11px] h-[11px] bg-[#F8FAFC] border-[#0B1220] ring-2 ring-[#38BDF8]/80 shadow-[0_0_8px_rgba(56,189,248,0.55)]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#0B1220] scale-125'
                          : ''
                      }`}
                    />

                    {crest.hasTiebreak && (
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 bg-[#F97316] text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full leading-none whitespace-nowrap tabular-nums pointer-events-none ${
                          badgeOnLeft ? 'right-[16px]' : 'left-[16px]'
                        }`}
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
                const showStem = crest.pillLiftPx > 8;

                return (
                  <React.Fragment key={`pill-wrap-${crest.match.matchId}`}>
                    {showStem && (
                      <span
                        style={{
                          left: `${crest.xPct}%`,
                          top: `calc(${crest.yPct}% - ${crest.pillLiftPx}px)`,
                          height: `${Math.max(0, crest.pillLiftPx - 6)}px`,
                        }}
                        className={`absolute -translate-x-1/2 w-px border-l border-dashed pointer-events-none z-10 ${
                          isSelected
                            ? 'border-[#38BDF8]'
                            : 'border-[#64748B]'
                        } ${isDimmed ? 'opacity-30' : 'opacity-90'}`}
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
                      className={`absolute z-20 bg-[#0F172A] border rounded-full px-3 py-1 text-[11.5px] font-bold text-white shadow-lg whitespace-nowrap tabular-nums cursor-pointer transition-all duration-150 ${
                        isSelected
                          ? 'border-[#0EA5E9] ring-1 ring-[#0EA5E9]/60 z-40'
                          : 'border-[#475569] hover:border-[#0EA5E9] hover:z-40'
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
          </div>

          {/* Chronological X Axis (D1..D14 / D30) */}
          <div className={`flex ${embedded ? 'mt-1.5 shrink-0' : 'mt-2.5'}`}>
            <div className="w-[104px] sm:w-[116px] shrink-0" aria-hidden="true" />
            <div className="flex-1 relative h-6">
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
                      className={`absolute top-0 flex flex-col items-center gap-0.5 text-[11.5px] font-extrabold tabular-nums whitespace-nowrap cursor-pointer transition-colors ${
                        isAnySelected ? 'text-[#38BDF8] z-20' : 'text-white hover:text-[#38BDF8] z-10'
                      } ${isFiltered && !passesSome ? 'opacity-30' : 'opacity-100'}`}
                    >
                      <span>{day.label}</span>
                      {day.hasTiebreak && (
                        <span
                          className="inline-block w-[4px] h-[4px] rounded-full bg-[#F97316]"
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
                    className="absolute top-0 -translate-x-1/2 text-[11.5px] font-semibold text-[#94A3B8] tabular-nums whitespace-nowrap select-none"
                  >
                    {day.showLabel ? day.label : '·'}
                  </span>
                );
              })}
            </div>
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
