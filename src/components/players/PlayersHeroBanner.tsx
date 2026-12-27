import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import type {
  MetricDefinition,
  PlayerIdentity,
  RankingStatsWindowKey,
} from '../../types/rapid';
import type { HeroKpiData } from '../../engine/playersModuleEngine';
import { formatSignedDeltaPct } from '../../engine/playersModuleEngine';
import { PlayerPortrait } from '../PlayerPortrait';
import { CountryFlag } from '../CountryFlag';
import { TourHoloBadge } from '../TourHoloBadge';

interface PlayersHeroBannerProps {
  player: PlayerIdentity;
  kpis: HeroKpiData;
  activeMetricDef: MetricDefinition;
  activeMetricRankPos: number;
  activeMetricDeltaPct: number;
  activeMetricIsPositive: boolean;
  period: RankingStatsWindowKey;
}

const SparklineSvg: React.FC<{
  values: number[];
  stroke: string;
  fillId: string;
}> = ({ values, stroke, fillId }) => {
  const safe = values.length >= 2 ? values : [50, 50];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(max - min, 1);
  const w = 128;
  const h = 30;
  const padX = 2;
  const padY = 4;

  const pts = safe.map((v, idx) => {
    const x = padX + (idx / (safe.length - 1)) * (w - padX * 2);
    const y = h - padY - ((v - min) / span) * (h - padY * 2);
    return { x, y };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-7 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="2.6" fill={stroke} stroke="#0B1324" strokeWidth="1.4" />
    </svg>
  );
};

// Exact CSS 125deg full-bleed diagonal hard-stop bands: Orange -> Lime -> Mint -> Celeste
const DIAGONAL_BANDS_BG =
  'linear-gradient(125deg, #FF6800 0% 24%, #CBFF00 24% 39%, #00F5B8 39% 54%, #00C8FF 54% 69%, transparent 69% 100%)';

export const PlayersHeroBanner: React.FC<PlayersHeroBannerProps> = ({
  player,
  kpis,
  activeMetricDef,
  activeMetricRankPos,
  activeMetricDeltaPct,
  activeMetricIsPositive,
  period,
}) => {
  const [courtWindow, setCourtWindow] = useState<'7D' | '14D' | '30D'>('30D');

  const courtHours =
    courtWindow === '7D'
      ? kpis.courtHours7d
      : courtWindow === '14D'
      ? kpis.courtHours14d
      : kpis.courtHours30d;
  const courtMatches =
    courtWindow === '7D'
      ? kpis.matches7d
      : courtWindow === '14D'
      ? kpis.matches14d
      : kpis.matches30d;

  const maxBarH = Math.max(...kpis.courtBars.map((b) => b.hours), 1);

  const periodBadgeLabel = period === 'SEASON' ? 'TEMP' : period === 'ALL' ? 'HIST' : period;
  // Full metric label, never abbreviated
  const metricBadgeTitle = `#${activeMetricRankPos} ${activeMetricDef.label.toUpperCase()} · ${periodBadgeLabel}`;
  const deltaClasses = activeMetricIsPositive
    ? 'bg-[#00C8FF] text-[#060912]'
    : 'bg-gradient-to-br from-[#621124] to-[#200712] text-[#FF7482] border border-[#FF7187] shadow-[0_0_12px_rgba(255,113,135,0.22)]';

  const statusMeta =
    kpis.injuryStatus === 'ÓPTIMO'
      ? {
          color: 'text-[#29D3FF] bg-[#00C8FF]/12 border-[#00C8FF]/35',
          icon: CheckCircle2,
        }
      : kpis.injuryStatus === 'PRECAUCIÓN'
      ? {
          color: 'text-[#F5B700] bg-[#F5B700]/12 border-[#F5B700]/35',
          icon: AlertTriangle,
        }
      : {
          color: 'text-[#FF4D4D] bg-[#FF4D4D]/12 border-[#FF4D4D]/40',
          icon: ShieldAlert,
        };
  const StatusIcon = statusMeta.icon;

  return (
    <section
      aria-label="Resumen del jugador"
      className="relative rounded-2xl overflow-hidden bg-[#0B1324] border border-white/10 lg:h-[152px]"
    >
      {/* Full-bleed 4-band diagonal split directly on banner surface (desktop) */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute inset-y-0 left-0 w-[235px] pointer-events-none z-0"
        style={{ background: DIAGONAL_BANDS_BG }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-stretch lg:h-full">
        {/* Mobile full-bleed top band + cutout */}
        <div
          className="lg:hidden relative h-[138px] w-full overflow-hidden flex items-end justify-center"
          style={{
            background:
              'linear-gradient(125deg, #FF6800 0% 25%, #CBFF00 25% 47%, #00F5B8 47% 69%, #00C8FF 69% 90%, #0B1324 90% 100%)',
          }}
        >
          <PlayerPortrait
            player={player}
            variant="podium"
            className="!left-1/2 !-translate-x-1/2 !h-full !w-auto max-w-[90%] object-contain object-bottom z-10"
          />
        </div>

        {/* Left half: Desktop cutout + Center-Left Identity & Badges */}
        <div className="flex items-stretch lg:w-[50%] min-w-0">
          {/* Desktop cutout aligned bottom-0 full height directly over full-bleed bands */}
          <div className="hidden lg:block relative shrink-0 w-[198px] h-full z-10 pointer-events-none">
            <PlayerPortrait
              player={player}
              variant="podium"
              className="!left-[8px] !translate-x-0 !bottom-0 !h-full !w-auto max-w-[172px] object-contain object-bottom"
            />
          </div>

          {/* Identity & Badges */}
          <div className="flex-1 min-w-0 px-4 py-3 lg:py-2 lg:pl-2.5 lg:pr-3.5 flex flex-col justify-center gap-1.5 z-10">
            {/* Inline block sized cleanly so TourHoloBadge aligns DIRECTLY ABOVE the Δ delta badge */}
            <div className="inline-flex flex-col items-stretch gap-1.5 max-w-full w-fit">
              <div className="flex items-end justify-between gap-3 min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight leading-none truncate pb-0.5">
                  {player.officialName}
                </h2>
                <TourHoloBadge
                  tour={player.tour}
                  size="lg"
                  className={
                    player.tour === 'ATP'
                      ? '!w-[78px] !h-[38px] shrink-0'
                      : '!w-[94px] !h-[36px] shrink-0'
                  }
                />
              </div>

              {/* Badges Row: Gold ATP #rank | Metric rank | Δ delta aligned straight under Tour logo */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                <span className="inline-flex items-center bg-[#F5B700] text-[#060912] font-extrabold text-xs px-2.5 py-1 rounded-md font-mono tabular-nums whitespace-nowrap shrink-0">
                  {player.tour} #{player.latestRank}
                </span>
                <span
                  className="inline-flex items-center bg-[#121C2E] border border-[#F5B700]/40 text-[#F5B700] text-[10.5px] font-semibold px-2 py-1 rounded-md font-mono tabular-nums whitespace-nowrap truncate min-w-0"
                  title={metricBadgeTitle}
                >
                  {metricBadgeTitle}
                </span>
                <span
                  className={`inline-flex items-center justify-center gap-0.5 font-extrabold text-xs px-2.5 py-1 rounded-md font-mono tabular-nums whitespace-nowrap shrink-0 ml-auto ${deltaClasses}`}
                >
                  <span aria-hidden="true">Δ</span>
                  <span>{formatSignedDeltaPct(activeMetricDeltaPct)}</span>
                </span>
              </div>
            </div>

            {/* Country line: Flag + Country uppercase + Top Index (rating) — no ranking repeated */}
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300 font-medium whitespace-nowrap">
              <CountryFlag
                code={player.nationality}
                className="w-4 h-3 rounded-[2px] shrink-0 overflow-hidden inline-block"
              />
              <span className="uppercase tracking-wider text-slate-200 font-semibold">
                {player.countryName}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                Top Index ({kpis.topIndexRating})
              </span>
            </div>

            {/* Last / Next match single compact row */}
            <div className="text-[10.5px] text-slate-400 truncate leading-tight">
              <span>Últ: </span>
              <span className="text-slate-200">{kpis.lastMatchLabel}</span>
              <span aria-hidden="true" className="mx-1 text-white/25">|</span>
              <span>Próx: </span>
              <span className="text-slate-200">{kpis.nextMatchLabel}</span>
            </div>
          </div>
        </div>

        {/* Right half: 4 Compact KPI Telemetry Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 lg:w-[50%] lg:h-full lg:border-l border-t lg:border-t-0 border-white/[0.08] bg-[#080F1E]/75">
          {/* KPI 1: Win Rate */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="text-[10px] text-slate-400 truncate leading-tight">
              Temp. 2026 · Win Rate
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[17px] font-extrabold text-white font-mono tabular-nums leading-none">
                  {kpis.winRatePct.toFixed(1)}%
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold font-mono tabular-nums shrink-0 ${
                    kpis.winRateDeltaPct >= 0 ? 'text-[#29D3FF]' : 'text-[#FF4D4D]'
                  }`}
                >
                  {kpis.winRateDeltaPct >= 0 ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  )}
                  {kpis.winRateDeltaPct >= 0 ? '+' : ''}
                  {kpis.winRateDeltaPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums leading-tight">
                {kpis.wins}W - {kpis.losses}L
              </div>
            </div>
            <SparklineSvg values={kpis.winSparkline} stroke="#00C8FF" fillId="hero-wr-spark" />
          </div>

          {/* KPI 2: Partidos */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between text-[10px] text-slate-400 leading-tight">
              <span className="truncate">Partidos</span>
              <Activity className="w-3 h-3 text-[#00C8FF] shrink-0" />
            </div>
            <div>
              <div className="text-[17px] font-extrabold text-white font-mono tabular-nums leading-none">
                {kpis.totalMatches}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums leading-tight">
                {kpis.recordedMatches} en muestra
              </div>
            </div>
            <SparklineSvg values={kpis.matchSparkline} stroke="#00C8FF" fillId="hero-matches-spark" />
          </div>

          {/* KPI 3: Tiempo en cancha */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="text-[10px] text-slate-400 truncate leading-tight">
              Tiempo en cancha
            </div>
            <div>
              <div className="text-[17px] font-extrabold text-white font-mono tabular-nums leading-none">
                {courtHours.toFixed(1)} h
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums whitespace-nowrap leading-tight">
                {courtMatches} part. · {courtWindow.toLowerCase()}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-end gap-[2px] h-5" aria-hidden="true">
                {kpis.courtBars.map((b, i) => {
                  const pct = Math.max(20, Math.round((b.hours / maxBarH) * 100));
                  return (
                    <div
                      key={b.label + i}
                      className={`flex-1 rounded-t-xs ${
                        i >= kpis.courtBars.length - 3 ? 'bg-[#00C8FF]' : 'bg-[#1A2B45]'
                      }`}
                      style={{ height: `${pct}%` }}
                      title={`${b.hours.toFixed(1)}h`}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['7D', '14D', '30D'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setCourtWindow(w)}
                    className={`h-4 rounded text-[9px] font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                      courtWindow === w
                        ? 'bg-[#00C8FF] text-[#060912]'
                        : 'bg-white/[0.05] text-slate-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* KPI 4: Lesiones o Abandonos */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="text-[10px] text-slate-400 truncate leading-tight">
              Lesiones o Abandonos
            </div>
            <div>
              <div className="text-[15px] font-extrabold text-white font-mono tabular-nums leading-none whitespace-nowrap">
                {kpis.retirementsOwn} propios
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums leading-tight truncate">
                {kpis.retirementsTotal} total hist.
              </div>
            </div>
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold tracking-wider ${statusMeta.color}`}
              >
                <StatusIcon className="w-2.5 h-2.5 shrink-0" />
                {kpis.injuryStatus}
              </span>
              <p className="text-[9.5px] text-slate-400 leading-tight truncate" title={kpis.injurySummary}>
                {kpis.injurySummary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
