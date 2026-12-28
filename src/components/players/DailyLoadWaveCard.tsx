import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { LoadWindowMatchSummary } from './competitiveLoadData';
import { matchPassesLedgerFilter, type LoadLedgerFilter } from './loadDashboardData';
import { buildDailyLoadWaveModel, type CrestAnnotation } from './dailyLoadWaveData';

export interface DailyLoadWaveCardProps {
  windowDays: 14 | 30;
  windowMatches: LoadWindowMatchSummary[];
  selectedMatchId: string | null;
  ledgerFilter: LoadLedgerFilter;
  onSelectMatch: (matchId: string | null) => void;
}

function getBandSubLabel(text: string): { title: string; range: string } {
  const match = text.match(/^(.*?)\s*\(([^)]+)\)$/);
  if (!match) return { title: text, range: '' };
  return { title: match[1], range: `(${match[2]})` };
}

function getCrestPillTransform(align: CrestAnnotation['align']): string {
  if (align === 'left') return 'translateX(-8px)';
  if (align === 'right') return 'translateX(calc(-100% + 8px))';
  return 'translateX(-50%)';
}

export const DailyLoadWaveCard: React.FC<DailyLoadWaveCardProps> = ({
  windowDays,
  windowMatches,
  selectedMatchId,
  ledgerFilter,
  onSelectMatch,
}) => {
  const [hoveredMatchId, setHoveredMatchId] = useState<string | null>(null);

  const model = useMemo(
    () => buildDailyLoadWaveModel(windowMatches, windowDays),
    [windowMatches, windowDays]
  );

  const isFiltered = ledgerFilter !== 'all';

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

  // Compute exact top clearance needed above the 310px plot so stepped-up pills sit cleanly below the header
  const minPillTopPx = model.crests.reduce((mn, c) => Math.min(mn, c.pillAnchorYPx - 24), 0);
  const topClearancePx = minPillTopPx < 0 ? Math.min(58, Math.abs(minPillTopPx) + 8) : 10;

  return (
    <section
      aria-label={`Carga diaria y picos TB ${windowDays} días`}
      data-testid="dashboard-card-calendar"
      className="rounded-2xl bg-[#0B1220]/95 border border-[#1E293B] p-5 h-full min-h-[420px] shadow-[0_14px_38px_rgba(2,6,23,0.5)] text-[#F8FAFC] flex flex-col justify-between relative"
    >
      {/* Header: 2 clean rows so Limpiar ×, format pill, and legend never collide with the title */}
      <div className="mb-3 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-[13.5px] font-extrabold uppercase tracking-wider text-[#F8FAFC] leading-tight whitespace-nowrap">
            03 · Carga Diaria y Picos TB ({windowDays}D)
          </h4>

          <div className="flex items-center gap-2 shrink-0">
            {selectedMatchId && (
              <button
                type="button"
                data-testid="wave-clear-selection"
                onClick={() => onSelectMatch(null)}
                className="rounded-full bg-sky-500/20 border border-sky-400/55 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>Limpiar</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}

            <span
              data-testid="wave-format-pill"
              className="rounded-full bg-[#111B2E] border border-[#334155] px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-300 tabular-nums whitespace-nowrap"
            >
              {model.scale.formatLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11.5px] text-slate-300 leading-snug">
            Peso horario del partido y recuperación real entre encuentros
          </p>

          <div className="text-[10.5px] text-slate-300 flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="text-[#FB923C] font-bold" aria-hidden="true">▲</span>
              <span>Sube = Partido</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="text-[#34D399] font-bold" aria-hidden="true">▼</span>
              <span>Baja = Descanso</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block w-2 h-2 rounded-full bg-[#F97316] shadow-[0_0_6px_rgba(249,115,22,0.8)]"
                aria-hidden="true"
              />
              <span>TB</span>
            </span>
          </div>
        </div>
      </div>

      {model.crests.length === 0 ? (
        <div className="h-[310px] w-full rounded-xl border border-[#1E293B] bg-[#080F1E]/75 flex items-center justify-center text-xs text-slate-300">
          No hay partidos disputados en la ventana de {windowDays}D.
        </div>
      ) : (
        <div className="w-full flex flex-col flex-1 justify-center">
          {/* Chart Area — spacious 310px vertical height matching VIEWBOX_HEIGHT */}
          <div
            style={{ marginTop: `${topClearancePx}px`, height: `${model.viewBoxHeight}px` }}
            className="w-full relative flex"
          >
            {/* Full-width 3 High-Impact Dark Translucent Bands */}
            <div
              className="absolute inset-0 rounded-xl overflow-hidden border border-[#1E293B] pointer-events-none flex flex-col"
              aria-hidden="true"
            >
              <div
                style={{ height: `${model.scale.bandHeightsPct.high}%` }}
                className="w-full bg-gradient-to-r from-[#F97316]/18 via-[#F97316]/10 to-[#F97316]/16 border-b border-[#F97316]/35"
              />
              <div
                style={{ height: `${model.scale.bandHeightsPct.mid}%` }}
                className="w-full bg-gradient-to-r from-[#0EA5E9]/14 via-[#0EA5E9]/07 to-[#0EA5E9]/12 border-b border-[#0EA5E9]/30"
              />
              <div
                style={{ height: `${model.scale.bandHeightsPct.low}%` }}
                className="w-full bg-gradient-to-r from-[#10B981]/14 via-[#10B981]/07 to-[#10B981]/12"
              />
            </div>

            {/* Left Band Label Column */}
            <div
              className="w-[96px] sm:w-[108px] shrink-0 h-full relative z-10 flex flex-col pointer-events-none select-none pl-2.5 pr-1.5"
              aria-hidden="true"
            >
              <div
                style={{ height: `${model.scale.bandHeightsPct.high}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[10.5px] font-bold text-[#FB923C] whitespace-nowrap">
                  {highBand.title}
                </span>
                <span className="text-[10px] font-medium text-[#FDBA74]/85 tabular-nums whitespace-nowrap">
                  {highBand.range}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.mid}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[10.5px] font-bold text-[#38BDF8] whitespace-nowrap">
                  {midBand.title}
                </span>
                <span className="text-[10px] font-medium text-[#7DD3FC]/85 tabular-nums whitespace-nowrap">
                  {midBand.range}
                </span>
              </div>
              <div
                style={{ height: `${model.scale.bandHeightsPct.low}%` }}
                className="flex flex-col justify-center leading-tight"
              >
                <span className="text-[10.5px] font-bold text-[#34D399] whitespace-nowrap">
                  {lowBand.title}
                </span>
                <span className="text-[10px] font-medium text-[#6EE7B7]/85 tabular-nums whitespace-nowrap">
                  {lowBand.range}
                </span>
              </div>
            </div>

            {/* Plot Column: SVG Wave + Crisp HTML Overlays */}
            <div className="flex-1 h-full relative">
              {/* SVG Wave Curve, Soft Glow Area Fills & Vertical Dashed Guides */}
              <svg
                viewBox={`0 0 ${model.viewBoxWidth} ${model.viewBoxHeight}`}
                preserveAspectRatio="none"
                className="w-full h-full block overflow-visible"
                aria-hidden="true"
              >
                {/* Translucent area fill beneath each segment */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-fill`}
                    d={seg.areaPath}
                    fill={seg.color}
                    fillOpacity={seg.direction === 'up' ? 0.22 : 0.14}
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
                      stroke={isSelected ? '#38BDF8' : crest.hasTiebreak ? '#F97316' : '#475569'}
                      strokeDasharray="4 4"
                      strokeWidth={isSelected ? 1.8 : 1.1}
                      opacity={isDimmed ? 0.25 : isSelected ? 0.95 : 0.65}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Wide soft glow halo under the main bicolor stroke */}
                {model.segments.map((seg) => (
                  <path
                    key={`${seg.id}-glow`}
                    d={seg.strokePath}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={8}
                    strokeOpacity={0.18}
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

              {/* Valley Rest Pills (high-contrast dark badges) */}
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
                    className={`absolute z-10 pointer-events-none px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap tabular-nums leading-tight ${
                      valley.isLowRest
                        ? 'bg-[#2E1409]/95 border-[#F97316]/65 text-[#FDBA74] shadow-[0_4px_14px_rgba(249,115,22,0.28)]'
                        : 'bg-[#052E24]/95 border-[#10B981]/55 text-[#6EE7B7] shadow-[0_4px_12px_rgba(16,185,129,0.24)]'
                    }`}
                  >
                    {valley.label}
                  </div>
                );
              })}

              {/* Small Emerald Dots on Baseline for Rest Days Between Matches */}
              {model.axisDays
                .filter((d) => d.isRestDot)
                .map((d) => (
                  <span
                    key={`dot-${d.dayNumber}`}
                    style={{ left: `${d.xPct}%` }}
                    className="absolute bottom-[-4px] -translate-x-1/2 w-[8px] h-[8px] rounded-full bg-[#34D399] border border-[#0B1220] shadow-[0_0_6px_rgba(52,211,153,0.75)] pointer-events-none z-10"
                    aria-hidden="true"
                  />
                ))}

              {/* Crest Nodes + TB Glow Halo + Floating Micro-badge */}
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
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[26px] h-[26px] rounded-full bg-[#F97316]/28 ring-1 ring-[#F97316]/55 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

                    <button
                      type="button"
                      data-testid={`wave-node-${crest.match.matchId}`}
                      aria-label={`${crest.dayLabel} vs ${crest.match.opponentName}, ${crest.match.gamesPlayed} games, ${crest.durationHours.toFixed(1)} horas${crest.hasTiebreak ? `, ${crest.match.tiebreaksPlayed} tiebreak` : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleSelect(crest.match.matchId)}
                      onMouseEnter={() => setHoveredMatchId(crest.match.matchId)}
                      onMouseLeave={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      onFocus={() => setHoveredMatchId(crest.match.matchId)}
                      onBlur={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      className={`relative block rounded-full border-2 cursor-pointer transition-transform duration-150 hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                        crest.hasTiebreak
                          ? 'w-[14px] h-[14px] bg-[#F97316] border-white shadow-[0_0_12px_rgba(249,115,22,0.9)]'
                          : 'w-[13px] h-[13px] bg-[#F8FAFC] border-[#0B1220] ring-2 ring-[#38BDF8]/80 shadow-[0_0_10px_rgba(56,189,248,0.65)]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#0B1220] scale-125'
                          : ''
                      }`}
                    />

                    {crest.hasTiebreak && (
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 bg-gradient-to-r from-[#F97316] to-[#EA580C] text-white text-[9.5px] font-extrabold px-2 py-0.5 rounded-full shadow-[0_0_12px_rgba(249,115,22,0.6)] leading-none whitespace-nowrap tabular-nums pointer-events-none ${
                          badgeOnLeft ? 'right-[18px]' : 'left-[18px]'
                        }`}
                      >
                        +{crest.match.tiebreaksPlayed} TB
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Floating Crest Pills (dark glass, Y-aware anti-collision + node exclusion zones) */}
              {model.crests.map((crest) => {
                const isSelected = selectedMatchId === crest.match.matchId;
                const passesFilter = matchPassesLedgerFilter(crest.match, ledgerFilter);
                const isDimmed = isFiltered && !passesFilter;
                const topPx = crest.pillAnchorYPx;
                const showStem = crest.pillLiftPx > 26;

                return (
                  <React.Fragment key={`pill-wrap-${crest.match.matchId}`}>
                    {showStem && (
                      <span
                        style={{
                          left: `${crest.xPct}%`,
                          top: `${topPx}px`,
                          height: `${Math.max(0, crest.pillLiftPx - 8)}px`,
                        }}
                        className={`absolute -translate-x-1/2 w-px border-l border-dotted pointer-events-none z-10 ${
                          isSelected
                            ? 'border-[#38BDF8]'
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
                        top: `${topPx}px`,
                        transform: `${getCrestPillTransform(crest.align)} translateY(-100%)`,
                      }}
                      onClick={() => toggleSelect(crest.match.matchId)}
                      onMouseEnter={() => setHoveredMatchId(crest.match.matchId)}
                      onMouseLeave={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      onFocus={() => setHoveredMatchId(crest.match.matchId)}
                      onBlur={() => setHoveredMatchId((prev) => (prev === crest.match.matchId ? null : prev))}
                      className={`absolute z-20 px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold leading-tight whitespace-nowrap tabular-nums cursor-pointer transition-all duration-150 ${
                        crest.isHighWeight
                          ? 'bg-[#2A160B]/95 border-[#F97316]/75 text-[#FED7AA] shadow-[0_6px_18px_rgba(249,115,22,0.28)]'
                          : 'bg-[#111B2E]/95 border-[#334155] text-[#F8FAFC] shadow-[0_6px_18px_rgba(2,6,23,0.65)]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#38BDF8] border-[#38BDF8] bg-[#0C2540] z-40'
                          : 'hover:border-sky-400/70 hover:z-40'
                      } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
                    >
                      {crest.pillText}
                    </button>
                  </React.Fragment>
                );
              })}

              {/* Rich Hover Tooltip */}
              {hoveredCrest && (() => {
                const m = hoveredCrest.match;
                const openLeft = hoveredCrest.xPct > 55;
                const openBelow = hoveredCrest.yPct < 45;
                return (
                  <div
                    role="tooltip"
                    data-testid="wave-tooltip"
                    style={{
                      left: `${hoveredCrest.xPct}%`,
                      top: `${hoveredCrest.yPct}%`,
                      transform: `translate(${openLeft ? 'calc(-100% - 16px)' : '16px'}, ${
                        openBelow ? '14px' : 'calc(-100% - 14px)'
                      })`,
                    }}
                    className="absolute z-50 w-[244px] rounded-xl bg-[#080F1E]/98 border border-sky-400/40 text-white shadow-[0_20px_48px_rgba(2,6,23,0.92)] backdrop-blur-md p-3 text-[11px] pointer-events-none"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="min-w-0">
                        <div className="font-bold text-white leading-tight truncate">
                          {m.tournamentName}
                        </div>
                        <div className="text-[10px] text-slate-300 leading-tight mt-0.5">
                          {hoveredCrest.dayLabel} ({m.date}) · {m.surface} · {m.round}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {m.isExhibition && (
                          <span className="px-1 py-0.5 rounded bg-purple-500/30 border border-purple-400/55 text-[8.5px] font-bold uppercase text-purple-200 leading-none">
                            EXH
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-none ${
                            m.won
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : 'bg-rose-500/25 text-rose-300'
                          }`}
                        >
                          {m.won ? 'G' : 'P'}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-slate-700/80 pt-1.5 mt-1.5 space-y-1 tabular-nums">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-300 truncate">vs {m.opponentName}</span>
                        <span className="font-mono text-[10.5px] font-semibold text-white whitespace-nowrap">
                          {m.score}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[10px] pt-1">
                        <div className="rounded-md bg-[#111B2E] border border-[#1E293B] px-1.5 py-1 text-center">
                          <div className="text-slate-400 leading-none">Sets</div>
                          <div className="font-bold text-white mt-0.5">{m.setsPlayed}</div>
                        </div>
                        <div className="rounded-md bg-[#111B2E] border border-[#1E293B] px-1.5 py-1 text-center">
                          <div className="text-slate-400 leading-none">Games</div>
                          <div className="font-bold text-white mt-0.5">{m.gamesPlayed}</div>
                        </div>
                        <div className="rounded-md bg-[#111B2E] border border-[#1E293B] px-1.5 py-1 text-center">
                          <div className="text-slate-400 leading-none">TB</div>
                          <div className={`font-bold mt-0.5 ${m.tiebreaksPlayed > 0 ? 'text-[#FB923C]' : 'text-slate-300'}`}>
                            {m.tiebreaksPlayed}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] pt-0.5">
                        <span className="text-slate-300">
                          Duración:{' '}
                          <strong className="text-white">
                            {hoveredCrest.durationHours.toFixed(1)}h ({m.durationMinutes}m)
                          </strong>
                        </span>
                        <span className="text-slate-300 whitespace-nowrap">
                          Desc.:{' '}
                          <strong
                            className={
                              m.restHoursBefore !== null && m.restHoursBefore < 36
                                ? 'text-[#FB923C]'
                                : 'text-[#34D399]'
                            }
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
          <div className="flex mt-2.5">
            <div className="w-[96px] sm:w-[108px] shrink-0" aria-hidden="true" />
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
                      className={`absolute top-0 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums whitespace-nowrap inline-flex items-center gap-0.5 cursor-pointer transition-all border ${
                        isAnySelected
                          ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] border-sky-300/75 text-white shadow-[0_0_12px_rgba(14,165,233,0.5)] z-20'
                          : 'bg-[#1E293B] border-[#334155] text-white hover:bg-[#334155] z-10'
                      } ${isFiltered && !passesSome ? 'opacity-30' : 'opacity-100'}`}
                    >
                      <span>{day.label}</span>
                      {day.hasTiebreak && (
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full bg-[#F97316] shadow-[0_0_4px_rgba(249,115,22,0.8)]"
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
                    className="absolute top-0.5 -translate-x-1/2 text-[10px] font-medium text-slate-400 tabular-nums whitespace-nowrap select-none"
                  >
                    {day.showLabel ? day.label : '·'}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* High-Impact Compact Summary Strip */}
      <div className="mt-4 pt-3 border-t border-[#1E293B] grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
        <div className="rounded-xl bg-[#080F1E]/85 border border-[#1E293B] px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Partidos
          </div>
          <div className="text-sm font-extrabold text-white mt-0.5">{kpis.count}</div>
        </div>
        <div className="rounded-xl bg-[#080F1E]/85 border border-[#1E293B] px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Pico Máx.
          </div>
          <div className="text-sm font-extrabold text-[#38BDF8] mt-0.5">
            {kpis.peakLabel}
            {kpis.peakSub && (
              <span className="text-[10.5px] font-semibold text-slate-400 ml-1">
                {kpis.peakSub}
              </span>
            )}
          </div>
        </div>
        <div className="rounded-xl bg-[#080F1E]/85 border border-[#1E293B] px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            En Cancha
          </div>
          <div className="text-sm font-extrabold text-white mt-0.5">{kpis.totalHoursText}</div>
        </div>
        <div className="rounded-xl bg-[#080F1E]/85 border border-[#1E293B] px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Tiebreaks
          </div>
          <div
            className={`text-sm font-extrabold mt-0.5 ${
              kpis.totalTb > 0 ? 'text-[#FB923C]' : 'text-slate-300'
            }`}
          >
            {kpis.totalTb} TB
          </div>
        </div>
        <div className="rounded-xl bg-[#080F1E]/85 border border-[#1E293B] px-3 py-2 col-span-2 sm:col-span-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Desc. Prom.
          </div>
          <div
            className={`text-sm font-extrabold mt-0.5 ${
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
    </section>
  );
};
