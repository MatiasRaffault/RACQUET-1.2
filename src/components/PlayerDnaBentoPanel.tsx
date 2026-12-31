import React, { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ComputedPlayerRow,
  FilterState,
  MetricDefinition,
} from '../types/rapid';
import type { PlayerDnaAnalysis } from '../engine/playerDnaAnalysis';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { getPeriodShortTag } from './topIndexTheme';
import { CountryFlag } from './CountryFlag';
import type { IccLevel } from './players/competitiveLoadData';
import {
  buildCompetitiveKpis,
  buildCourtZones,
  buildLoadBarSummary,
  buildStrengthWeaknessPills,
  buildSummaryTabItems,
  buildSurfaceGaugeItems,
  computeHoldBreakShares,
  describeSemiGaugeArc,
} from './playerDnaBentoHelpers';

export type DnaBentoTabId = 'summary' | 'sw' | 'matchup';

export interface PlayerDnaBentoPanelProps {
  row: ComputedPlayerRow;
  analysis: PlayerDnaAnalysis;
  metricDef: MetricDefinition;
  period: FilterState['period'];
  surface: FilterState['surface'];
  activeMetricAvg: number;
  load14dHours: number;
  icc14d: number;
  icc14dLevel: IccLevel;
  /** Shows ICC / Carga Física 14d metrics (enabled in Players, hidden in Top Index). */
  showIcc?: boolean;
  /** Shows the compact top header bar with player identity and Close button (Top Index expanded view). */
  showHeader?: boolean;
  onClose?: () => void;
  /** Navigates to Players > ADN Jugador (or Players module). */
  onOpenInPlayers?: () => void;
  openInPlayersLabel?: string;
}

const TAB_DEFS: Array<{ id: DnaBentoTabId; label: string }> = [
  { id: 'summary', label: 'Resumen & Props' },
  { id: 'sw', label: 'Fortalezas & Debilidades' },
  { id: 'matchup', label: 'Matchup & Tendencia' },
];

export const PlayerDnaBentoPanel: React.FC<PlayerDnaBentoPanelProps> = ({
  row,
  analysis,
  metricDef,
  period,
  surface,
  activeMetricAvg,
  load14dHours,
  icc14d,
  icc14dLevel,
  showIcc = true,
  showHeader = false,
  onClose,
  onOpenInPlayers,
  openInPlayersLabel = 'Abrir en Players',
}) => {
  const [activeTab, setActiveTab] = useState<DnaBentoTabId>('summary');
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const svgUid = useId().replace(/:/g, '');

  const courtZones = useMemo(() => buildCourtZones(row.dna), [row.dna]);
  const zoneById = useMemo(
    () => ({
      return: courtZones[0],
      clutch: courtZones[1],
      serve: courtZones[2],
      consistency: courtZones[3],
    }),
    [courtZones]
  );

  const holdBreak = useMemo(
    () => computeHoldBreakShares(row.dna.holdRatePct, row.dna.breakRatePct),
    [row.dna.holdRatePct, row.dna.breakRatePct]
  );
  const surfaceGauges = useMemo(
    () => buildSurfaceGaugeItems(analysis.surfacePerf.entries),
    [analysis.surfacePerf.entries]
  );
  const summaryData = useMemo(() => buildSummaryTabItems(analysis), [analysis]);
  const swData = useMemo(() => buildStrengthWeaknessPills(analysis), [analysis]);
  const competitiveKpis = useMemo(
    () => buildCompetitiveKpis(analysis, metricDef),
    [analysis, metricDef]
  );
  const loadSummary = useMemo(
    () => buildLoadBarSummary(load14dHours, icc14d, icc14dLevel),
    [load14dHours, icc14d, icc14dLevel]
  );

  const recentU5Results = useMemo(() => {
    return [...row.allMatches]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .reverse();
  }, [row.allMatches]);
  const recentU5Wins = recentU5Results.filter((m) => m.won).length;

  const periodTag = getPeriodShortTag(period);
  const surfaceLabel =
    surface === 'All'
      ? 'Todas'
      : surface === 'Hard'
      ? 'Hard'
      : surface === 'Clay'
      ? 'Clay'
      : 'Grass';

  const avgFormatted = formatRankingMetricValue(activeMetricAvg, metricDef.format);
  const archetypeTitle = analysis.archetype.primary.shortLabel || analysis.archetype.primary.label;
  const archetypeSub =
    analysis.archetype.secondary[0]?.shortLabel ??
    (row.dna.servePower >= 82 ? 'Dominio al saque' : 'Perfil equilibrado');

  return (
    <section
      data-testid="player-dna-bento-panel"
      aria-label="ADN del Jugador y Lectura Táctica"
      className="relative overflow-hidden bg-[#0B1120] border border-[#1E293B] rounded-2xl p-4 flex flex-col gap-3.5 text-[#F8FAFC] w-full shadow-[0_18px_46px_rgba(0,0,0,0.55)]"
    >
      {/* Top hairline cyan/emerald ambient specular */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#00F5B8]/45 to-transparent"
      />

      {/* Optional Expanded View Header (Top Index Blueprint v2.7) */}
      {showHeader && (
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[9.5px] font-semibold tracking-[0.14em] uppercase text-slate-500">
              Top Index · Vista Expandida · Análisis Táctico
            </span>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <CountryFlag
                code={row.player.nationality}
                className="w-4 h-3 rounded-[2px] shrink-0"
              />
              <span className="text-[14.5px] font-bold text-white truncate">
                {row.player.officialName}
              </span>
              <span className="rounded-md bg-amber-500/12 border border-amber-400/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums whitespace-nowrap">
                {row.player.tour} #{row.player.latestRank}
              </span>
              <span className="hidden sm:inline text-slate-600">·</span>
              <span className="hidden sm:inline text-[11px] font-bold tracking-[0.1em] uppercase text-slate-300 whitespace-nowrap">
                Lectura Táctica & ADN
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-md bg-[#0F172A] border border-white/[0.09] px-2.5 py-1 text-[11px] font-medium text-slate-300 tabular-nums whitespace-nowrap">
              {periodTag} · {surfaceLabel} · {analysis.sampleQuality.validMatches} Partidos
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] hover:bg-white/[0.08] border border-white/[0.14] px-3 py-1 text-[11.5px] font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar Análisis</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 50 / 50 Bento Modular Grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (6/12): ADN DEL JUGADOR — Interactive Pure SVG Court Map */}
        <article className="lg:col-span-6 relative overflow-hidden h-full flex flex-col justify-between bg-[#0F172A]/85 border border-[#1E293B] rounded-2xl p-5 gap-3 min-w-0">
          {/* Subtle ambient glow behind court */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[250px] rounded-full bg-[#0EA5E9]/[0.07] blur-[70px]"
          />

          {/* Card Header */}
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-[18px] font-bold text-white leading-tight tracking-tight">
                ADN del Jugador
              </h3>
              <p className="mt-1 text-[9.5px] font-semibold tracking-[0.13em] uppercase text-slate-400">
                MAPA DE DOMINIO EN PISTA · ANÁLISIS TÁCTICO
              </p>
            </div>
            <div
              className="flex items-center gap-2 rounded-full bg-gradient-to-b from-[#0EA5E9]/20 to-[#1D4ED8]/20 border border-[#38BDF8]/35 px-3.5 py-1.5 shrink-0 shadow-[0_0_16px_rgba(14,165,233,0.16)]"
              title={analysis.archetype.primary.reason}
            >
              <Shield className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <div className="flex flex-col leading-tight">
                <span className="text-[11.5px] font-bold text-sky-100 whitespace-nowrap">
                  {archetypeTitle}
                </span>
                <span className="text-[9.5px] text-sky-200/70 whitespace-nowrap hidden sm:block">
                  {archetypeSub}
                </span>
              </div>
            </div>
          </div>

          {/* Centered Pure SVG Tennis Court (viewBox="0 0 420 290") */}
          <div className="relative z-10 flex-1 flex items-center justify-center min-h-[272px]">
            <svg
              viewBox="0 0 420 290"
              className="w-full max-w-[445px] h-auto select-none"
              role="img"
              aria-label={`Mapa táctico en pista para ${row.player.officialName}: Resto ${zoneById.return.score}, Clutch ${zoneById.clutch.score}, Saque ${zoneById.serve.score}, Consistencia ${zoneById.consistency.score}`}
            >
              <defs>
                {/* Zone glows */}
                <filter id={`glow-return-${svgUid}`} x="-45%" y="-45%" width="190%" height="190%">
                  <feGaussianBlur stdDeviation="5.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={`glow-clutch-${svgUid}`} x="-45%" y="-45%" width="190%" height="190%">
                  <feGaussianBlur stdDeviation="5.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={`glow-serve-${svgUid}`} x="-45%" y="-45%" width="190%" height="190%">
                  <feGaussianBlur stdDeviation="5.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={`glow-cons-${svgUid}`} x="-45%" y="-45%" width="190%" height="190%">
                  <feGaussianBlur stdDeviation="5.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                {/* Subtle court surface gradient */}
                <linearGradient id={`court-bg-${svgUid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E293B" stopOpacity="0.48" />
                  <stop offset="50%" stopColor="#0F172A" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#1E293B" stopOpacity="0.48" />
                </linearGradient>
                {/* Net mesh pattern */}
                <pattern id={`net-mesh-${svgUid}`} width="6" height="4" patternUnits="userSpaceOnUse">
                  <path d="M 6 0 L 0 0 0 4" fill="none" stroke="rgba(226,232,240,0.22)" strokeWidth="0.6" />
                </pattern>
              </defs>

              {/* Top & Bottom role labels */}
              <text
                x="210"
                y="17"
                textAnchor="middle"
                className="text-[9px] font-semibold tracking-[0.16em] fill-slate-500"
              >
                RECEPTOR
              </text>
              <text
                x="210"
                y="283"
                textAnchor="middle"
                className="text-[9px] font-semibold tracking-[0.16em] fill-slate-500"
              >
                SERVIDOR
              </text>

              {/* Outer doubles court boundary */}
              <rect
                x="130"
                y="27"
                width="160"
                height="236"
                rx="3"
                fill={`url(#court-bg-${svgUid})`}
                stroke="rgba(148,163,184,0.34)"
                strokeWidth="1.4"
              />
              {/* Singles inner sidelines */}
              <line x1="148" y1="27" x2="148" y2="263" stroke="rgba(148,163,184,0.26)" strokeWidth="1.1" />
              <line x1="272" y1="27" x2="272" y2="263" stroke="rgba(148,163,184,0.26)" strokeWidth="1.1" />
              {/* Service lines */}
              <line x1="148" y1="86" x2="272" y2="86" stroke="rgba(148,163,184,0.26)" strokeWidth="1.1" />
              <line x1="148" y1="204" x2="272" y2="204" stroke="rgba(148,163,184,0.26)" strokeWidth="1.1" />
              {/* Center service line */}
              <line x1="210" y1="86" x2="210" y2="204" stroke="rgba(148,163,184,0.26)" strokeWidth="1.1" />
              {/* Center baseline hash marks */}
              <line x1="210" y1="27" x2="210" y2="35" stroke="rgba(148,163,184,0.36)" strokeWidth="1.3" />
              <line x1="210" y1="255" x2="210" y2="263" stroke="rgba(148,163,184,0.36)" strokeWidth="1.3" />

              {/* ZONE 1: RESTO (#F59E0B) — Upper receiver zone */}
              <g
                onMouseEnter={() => setHoveredZoneId('return')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect
                  x="152"
                  y="33"
                  width="116"
                  height="47"
                  rx="6"
                  fill="#F59E0B"
                  fillOpacity={hoveredZoneId === 'return' ? 0.32 : 0.18}
                  stroke="#F59E0B"
                  strokeWidth="1.75"
                  filter={`url(#glow-return-${svgUid})`}
                />
              </g>

              {/* ZONE 2: CLUTCH (#38BDF8) — Central net / pressure zone */}
              <g
                onMouseEnter={() => setHoveredZoneId('clutch')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect
                  x="184"
                  y="112"
                  width="52"
                  height="46"
                  rx="6"
                  fill="#38BDF8"
                  fillOpacity={hoveredZoneId === 'clutch' ? 0.32 : 0.18}
                  stroke="#38BDF8"
                  strokeWidth="1.75"
                  filter={`url(#glow-clutch-${svgUid})`}
                />
              </g>

              {/* 3D-feel Central Net Mesh */}
              <rect
                x="119"
                y="138"
                width="182"
                height="11"
                fill={`url(#net-mesh-${svgUid})`}
                stroke="rgba(226,232,240,0.18)"
                strokeWidth="0.6"
              />
              <line
                x1="118"
                y1="138"
                x2="302"
                y2="138"
                stroke="rgba(241,245,249,0.58)"
                strokeWidth="1.6"
              />
              <line
                x1="118"
                y1="149"
                x2="302"
                y2="149"
                stroke="rgba(148,163,184,0.32)"
                strokeWidth="0.9"
              />
              <rect x="116" y="136" width="3.5" height="15" rx="1" fill="#94A3B8" />
              <rect x="300.5" y="136" width="3.5" height="15" rx="1" fill="#94A3B8" />

              {/* ZONE 3: SAQUE (#CBFF00) — Twin service boxes */}
              <g
                onMouseEnter={() => setHoveredZoneId('serve')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect
                  x="152"
                  y="154"
                  width="53"
                  height="45"
                  rx="6"
                  fill="#CBFF00"
                  fillOpacity={hoveredZoneId === 'serve' ? 0.32 : 0.18}
                  stroke="#CBFF00"
                  strokeWidth="1.75"
                  filter={`url(#glow-serve-${svgUid})`}
                />
                <rect
                  x="215"
                  y="154"
                  width="53"
                  height="45"
                  rx="6"
                  fill="#CBFF00"
                  fillOpacity={hoveredZoneId === 'serve' ? 0.32 : 0.18}
                  stroke="#CBFF00"
                  strokeWidth="1.75"
                  filter={`url(#glow-serve-${svgUid})`}
                />
              </g>

              {/* ZONE 4: CONSISTENCIA (#00F5B8) — Server baseline zone */}
              <g
                onMouseEnter={() => setHoveredZoneId('consistency')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect
                  x="152"
                  y="210"
                  width="116"
                  height="47"
                  rx="6"
                  fill="#00F5B8"
                  fillOpacity={hoveredZoneId === 'consistency' ? 0.32 : 0.18}
                  stroke="#00F5B8"
                  strokeWidth="1.75"
                  filter={`url(#glow-cons-${svgUid})`}
                />
              </g>

              {/* Connector Lines + Layered Anchor Dots */}
              {/* Resto -> left upper */}
              <polyline points="152,57 120,57 104,67" fill="none" stroke="#F59E0B" strokeWidth="1.4" strokeOpacity="0.9" />
              <circle cx="152" cy="57" r="5" fill="#F59E0B" fillOpacity="0.22" />
              <circle cx="152" cy="57" r="2.6" fill="#F59E0B" />

              {/* Clutch -> right upper */}
              <polyline points="236,125 292,125 304,114" fill="none" stroke="#38BDF8" strokeWidth="1.4" strokeOpacity="0.9" />
              <circle cx="236" cy="125" r="5" fill="#38BDF8" fillOpacity="0.22" />
              <circle cx="236" cy="125" r="2.6" fill="#38BDF8" />

              {/* Saque -> left lower */}
              <polyline points="152,177 120,177 104,187" fill="none" stroke="#CBFF00" strokeWidth="1.4" strokeOpacity="0.9" />
              <circle cx="152" cy="177" r="5" fill="#CBFF00" fillOpacity="0.22" />
              <circle cx="152" cy="177" r="2.6" fill="#CBFF00" />

              {/* Consistencia -> right lower */}
              <polyline points="268,233 292,233 302,223" fill="none" stroke="#00F5B8" strokeWidth="1.4" strokeOpacity="0.9" />
              <circle cx="268" cy="233" r="5" fill="#00F5B8" fillOpacity="0.22" />
              <circle cx="268" cy="233" r="2.6" fill="#00F5B8" />

              {/* Badge 1: RESTO (Left Upper) — crisp inline SVG star */}
              <g
                onMouseEnter={() => setHoveredZoneId('return')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect x="6" y="54" width="100" height="26" rx="6" fill="#0B1120" stroke="#F59E0B" strokeOpacity="0.4" strokeWidth="1" />
                <rect x="8" y="56" width="96" height="22" rx="4.5" fill="#F59E0B" />
                <path
                  d="M 21 62 L 22.4 65.5 L 26 67 L 22.4 68.5 L 21 72 L 19.6 68.5 L 16 67 L 19.6 65.5 Z"
                  fill="#0B1120"
                />
                <text
                  x="61"
                  y="71"
                  textAnchor="middle"
                  fill="#0B1120"
                  className="text-[11px] font-extrabold tabular-nums"
                >
                  Resto {zoneById.return.score}
                </text>
                <text
                  x="104"
                  y="93"
                  textAnchor="end"
                  fill="#94A3B8"
                  className="text-[8.5px] font-medium"
                >
                  {zoneById.return.subtitle}
                </text>
              </g>

              {/* Badge 2: CLUTCH (Right Upper) — crisp inline SVG diamond */}
              <g
                onMouseEnter={() => setHoveredZoneId('clutch')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect x="302" y="100" width="108" height="26" rx="6" fill="#0B1120" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1" />
                <rect x="304" y="102" width="104" height="22" rx="4.5" fill="#38BDF8" />
                <polygon points="317,108 322,113 317,118 312,113" fill="#0B1120" />
                <text
                  x="362"
                  y="117"
                  textAnchor="middle"
                  fill="#0B1120"
                  className="text-[11px] font-extrabold tabular-nums"
                >
                  Clutch {zoneById.clutch.score}
                </text>
                <text
                  x="306"
                  y="139"
                  textAnchor="start"
                  fill="#94A3B8"
                  className="text-[8.5px] font-medium"
                >
                  {zoneById.clutch.subtitle}
                </text>
              </g>

              {/* Badge 3: SAQUE (Left Lower) — crisp inline SVG bolt */}
              <g
                onMouseEnter={() => setHoveredZoneId('serve')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect x="6" y="174" width="100" height="26" rx="6" fill="#0B1120" stroke="#CBFF00" strokeOpacity="0.45" strokeWidth="1" />
                <rect x="8" y="176" width="96" height="22" rx="4.5" fill="#CBFF00" />
                <polygon points="22,181 16,188 20.5,188 19.5,193 25.5,186 21,186" fill="#0B1120" />
                <text
                  x="61"
                  y="191"
                  textAnchor="middle"
                  fill="#0B1120"
                  className="text-[11px] font-extrabold tabular-nums"
                >
                  Saque {zoneById.serve.score}
                </text>
                <text
                  x="104"
                  y="213"
                  textAnchor="end"
                  fill="#94A3B8"
                  className="text-[8.5px] font-medium"
                >
                  {zoneById.serve.subtitle}
                </text>
              </g>

              {/* Badge 4: CONSISTENCIA (Right Lower) — crisp inline SVG circle, full label */}
              <g
                onMouseEnter={() => setHoveredZoneId('consistency')}
                onMouseLeave={() => setHoveredZoneId(null)}
                className="cursor-pointer"
              >
                <rect x="292" y="210" width="124" height="26" rx="6" fill="#0B1120" stroke="#00F5B8" strokeOpacity="0.45" strokeWidth="1" />
                <rect x="294" y="212" width="120" height="22" rx="4.5" fill="#00F5B8" />
                <circle cx="305" cy="223" r="4" fill="#0B1120" />
                <text
                  x="360"
                  y="227"
                  textAnchor="middle"
                  fill="#0B1120"
                  className="text-[10px] font-extrabold tabular-nums"
                >
                  Consistencia {zoneById.consistency.score}
                </text>
                <text
                  x="296"
                  y="249"
                  textAnchor="start"
                  fill="#94A3B8"
                  className="text-[8.5px] font-medium"
                >
                  {zoneById.consistency.subtitle}
                </text>
              </g>
            </svg>
          </div>

          {/* Card Footer: Hold / Break / 1º Saque + Active Metric Avg + Dual Proportional Bar */}
          <div className="relative z-10 space-y-2 pt-2.5 border-t border-white/[0.06]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-slate-300">
                  Hold <strong className="text-white font-bold">{holdBreak.holdLabel}</strong>
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300">
                  Break <strong className="text-white font-bold">{holdBreak.breakLabel}</strong>
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300">
                  1º Saque{' '}
                  <strong className="text-white font-bold">
                    {row.dna.firstServeInPct.toFixed(1)}%
                  </strong>
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                {avgFormatted} {metricDef.shortLabel.toLowerCase()}
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-slate-800/90 overflow-hidden flex w-full border border-white/[0.05]">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${holdBreak.holdSharePct}%`,
                  background: 'linear-gradient(90deg, #0077FF 0%, #0EA5E9 100%)',
                  boxShadow: '0 0 10px rgba(0,139,255,0.45)',
                }}
                title={`Hold ${holdBreak.holdLabel}`}
              />
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${holdBreak.breakSharePct}%`,
                  background: 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 100%)',
                  boxShadow: '0 0 10px rgba(245,158,11,0.35)',
                }}
                title={`Break ${holdBreak.breakLabel}`}
              />
            </div>
          </div>
        </article>

        {/* RIGHT COLUMN (6/12): Stacked 2 Bento Cards */}
        <div className="lg:col-span-6 flex flex-col gap-4 min-w-0">
          {/* RIGHT TOP: Lectura del Jugador · Motor Atenas (EXACT Underline 3-Tab Bar from adn_1 & adn_2) */}
          <article className="bg-[#0F172A]/85 border border-[#1E293B] rounded-2xl p-4 flex flex-col min-w-0 flex-1">
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-bold text-white tracking-tight truncate">
                Lectura del Jugador · Motor Atenas
              </h3>
              <span className="rounded-md bg-[#00F5B8]/10 border border-[#00F5B8]/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#00F5B8] tabular-nums whitespace-nowrap shrink-0">
                n={analysis.sampleQuality.validMatches} · {periodTag}
              </span>
            </div>

            {/* Underline 3-Tab Bar (exact Blueprint v2.7 / v2.8 cloning) */}
            <div
              role="tablist"
              aria-label="Pestañas de Lectura del Jugador"
              className="grid grid-cols-3 border-b border-white/[0.1] mt-3"
            >
              {TAB_DEFS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`dna-bento-tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative py-2 px-1 text-[11px] sm:text-xs transition-colors cursor-pointer whitespace-nowrap truncate ${
                      isActive
                        ? 'text-[#00F5B8] font-bold'
                        : 'text-slate-400 hover:text-white font-medium'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-[#00F5B8] shadow-[0_0_10px_rgba(0,245,184,0.75)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Fixed min-height body (zero vertical jump across tabs) */}
            <div className="min-h-[248px] pt-3.5 flex flex-col justify-between gap-3">
              {activeTab === 'summary' && (
                <>
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#00F5B8]/12 border border-[#00F5B8]/30 px-3 py-1 text-[11px] font-semibold text-[#00F5B8]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Muestra: {analysis.sampleQuality.label} · {surfaceLabel}
                      </span>
                    </div>

                    <ul className="space-y-2.5 text-[12.5px] leading-relaxed text-slate-200">
                      {summaryData.bullets.map((line, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span
                            className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[#00F5B8] shrink-0 shadow-[0_0_6px_rgba(0,245,184,0.6)]"
                            aria-hidden="true"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                    {summaryData.chips.map((chip, idx) => (
                      <span
                        key={`${chip}-${idx}`}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                          idx === 0
                            ? 'bg-[#00F5B8]/10 border-[#00F5B8]/30 text-[#00F5B8]'
                            : idx === 1
                            ? 'bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#38BDF8]'
                            : 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#F59E0B]'
                        }`}
                      >
                        <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{chip}</span>
                      </span>
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'sw' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* FORTALEZAS */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-[#00F5B8] mb-1">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Fortalezas</span>
                      </div>
                      <div className="space-y-1.5">
                        {swData.strengths.length > 0 ? (
                          swData.strengths.map((item) => (
                            <div
                              key={item.id}
                              title={item.evidence}
                              className="bg-[#00F5B8]/10 border border-[#00F5B8]/30 text-emerald-50 rounded-lg px-2.5 py-1.5 text-[11.5px] leading-snug flex items-center gap-1.5"
                            >
                              <Plus className="w-3 h-3 text-[#00F5B8] shrink-0" aria-hidden="true" />
                              <span className="truncate">{item.text}</span>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-xs text-slate-400">
                            Sin fortalezas destacadas en esta muestra.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* VULNERABILIDADES */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-[#F59E0B] mb-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Vulnerabilidades</span>
                      </div>
                      <div className="space-y-1.5">
                        {swData.weaknesses.length > 0 ? (
                          swData.weaknesses.map((item) => (
                            <div
                              key={item.id}
                              title={item.evidence}
                              className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-amber-50 rounded-lg px-2.5 py-1.5 text-[11.5px] leading-snug flex items-center gap-1.5"
                            >
                              <AlertTriangle className="w-3 h-3 text-[#F59E0B] shrink-0" aria-hidden="true" />
                              <span className="truncate">{item.text}</span>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-xs text-slate-400">
                            Sin vulnerabilidades críticas detectadas.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* VEREDICTO TÁCTICO */}
                  <div className="rounded-lg bg-[#00F5B8]/[0.06] border border-[#00F5B8]/25 border-l-2 border-l-[#00F5B8] px-3 py-2 text-[11.5px] text-slate-200 leading-relaxed">
                    <strong className="text-[#00F5B8] font-bold uppercase tracking-[0.06em] mr-1.5">
                      Veredicto Táctico:
                    </strong>
                    <span className="line-clamp-2">{summaryData.verdict}</span>
                  </div>
                </>
              )}

              {activeTab === 'matchup' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    {competitiveKpis.map((kpi) => {
                      const arrowColor =
                        kpi.tone === 'emerald'
                          ? '#00F5B8'
                          : kpi.tone === 'amber'
                          ? '#F59E0B'
                          : '#38BDF8';
                      return (
                        <div
                          key={kpi.id}
                          className="rounded-xl bg-[#0B1120]/80 border border-white/[0.08] px-3.5 py-2.5 flex flex-col justify-between gap-1 min-w-0"
                        >
                          <span className="text-[11px] font-semibold text-slate-300 truncate">
                            {kpi.label}
                          </span>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[22px] font-extrabold text-white tabular-nums leading-none">
                              {kpi.value}
                            </span>
                            {kpi.deltaDirection === 'up' && (
                              <span className="text-[12px] leading-none" style={{ color: arrowColor }} aria-hidden="true">
                                ▲
                              </span>
                            )}
                            {kpi.deltaDirection === 'down' && (
                              <span className="text-[12px] leading-none text-[#F59E0B]" aria-hidden="true">
                                ▼
                              </span>
                            )}
                          </div>
                          <span className="text-[10.5px] text-slate-400 tabular-nums truncate">
                            {kpi.sublabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Full-width Racha U5 Strip matching adn_2 state 03 */}
                  <div className="rounded-xl bg-[#0B1120]/80 border border-white/[0.08] px-3.5 py-2.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Racha U5 (vs Media {row.player.tour})
                      </span>
                      <span className="text-[11px] font-bold text-[#00F5B8] tabular-nums">
                        {recentU5Wins}/{recentU5Results.length} victorias
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {recentU5Results.map((m) => (
                          <span
                            key={m.matchId}
                            title={`vs ${m.opponentName} (${m.score})`}
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold border ${
                              m.won
                                ? 'bg-[#00F5B8]/15 border-[#00F5B8]/45 text-[#00F5B8]'
                                : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
                            }`}
                          >
                            {m.won ? '✓' : '✕'}
                          </span>
                        ))}
                      </div>
                      {showIcc && (
                        <span className="text-[10.5px] text-slate-400 tabular-nums truncate">
                          Carga 14d {loadSummary.hours14d.toFixed(1)}h · {loadSummary.label}
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </article>

          {/* RIGHT BOTTOM: Telemetría & Superficie · Motor Atenas */}
          <article className="bg-[#0F172A]/85 border border-[#1E293B] rounded-2xl p-4 flex flex-col gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-white tracking-tight truncate">
                Telemetría & Superficie · Motor Atenas
              </h3>
              <span className="text-[10px] font-medium text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                Histórico por pista
              </span>
            </div>

            {/* 3 Layered Semi-Circular 180° SVG Mini-Gauges */}
            <div className="grid grid-cols-3 gap-2">
              {surfaceGauges.map((sg) => {
                const pct = sg.winRatePct ?? 0;
                const outerHalo = describeSemiGaugeArc(50, 50, 42, 100);
                const trackPath = describeSemiGaugeArc(50, 50, 34, 100);
                const valPath =
                  sg.winRatePct !== null && sg.winRatePct > 0
                    ? describeSemiGaugeArc(50, 50, 34, pct)
                    : '';
                return (
                  <div
                    key={sg.surface}
                    className="flex flex-col items-center justify-center min-w-0"
                  >
                    <svg viewBox="0 0 100 58" className="w-full max-w-[112px] h-auto overflow-visible">
                      <path
                        d={outerHalo}
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                      />
                      <path
                        d={trackPath}
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                      />
                      {valPath && (
                        <path
                          d={valPath}
                          fill="none"
                          stroke={sg.color}
                          strokeWidth="6.5"
                          strokeLinecap="round"
                          style={{
                            filter: `drop-shadow(0 0 6px ${sg.color}66)`,
                          }}
                        />
                      )}
                      <text
                        x="50"
                        y="32"
                        textAnchor="middle"
                        fill={sg.color}
                        className="text-[7.5px] font-extrabold uppercase tracking-[0.1em]"
                      >
                        {sg.label}
                      </text>
                      <text
                        x="50"
                        y="48"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        className="text-[14.5px] font-extrabold tabular-nums"
                      >
                        {sg.winRatePct !== null ? `${Math.round(sg.winRatePct)}%` : 'S/D'}
                      </text>
                    </svg>
                    <span className="mt-0.5 text-[10px] font-medium text-slate-400 tabular-nums whitespace-nowrap">
                      {sg.wins}V–{Math.max(0, sg.matches - sg.wins)}D · {sg.matches}p
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Footer: Optional 14d Physical Load / ICC Bar (Players only) + Solid Mint CTA */}
            {(showIcc || onOpenInPlayers) && (
              <div
                className={`pt-2.5 border-t border-white/[0.06] flex flex-wrap sm:flex-nowrap items-center gap-3 ${
                  showIcc ? 'justify-between' : 'justify-end'
                }`}
              >
                {showIcc && (
                  <div className="flex-1 min-w-[160px] space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span className="text-slate-300 font-medium whitespace-nowrap">
                        Carga Física 14d:{' '}
                        <strong className="text-white font-bold">
                          {loadSummary.hours14d.toFixed(1)}h
                        </strong>
                        <span className="mx-1.5 text-slate-600">·</span>
                        <span style={{ color: loadSummary.color }} className="font-bold">
                          ICC {loadSummary.icc} ({loadSummary.label})
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${loadSummary.fillPct}%`,
                          backgroundColor: loadSummary.color,
                          boxShadow: `0 0 8px ${loadSummary.color}66`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {onOpenInPlayers && (
                  <button
                    type="button"
                    onClick={onOpenInPlayers}
                    className="inline-flex items-center gap-1 bg-[#00F5B8] hover:bg-[#00e0a8] text-[#0B1120] font-bold text-xs px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(0,245,184,0.22)]"
                  >
                    <span>{openInPlayersLabel.replace(/\s*[→↗]$/, '')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
};
