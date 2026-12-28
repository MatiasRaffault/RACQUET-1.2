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
import { PlayerPortrait } from '../PlayerPortrait';
import { CountryFlag } from '../CountryFlag';
import { TourHoloBadge } from '../TourHoloBadge';
import {
  PodiumDeltaBadge,
  PodiumPositionBadge,
} from '../PodiumFloatingBadges';

interface PlayersHeroBannerProps {
  player: PlayerIdentity;
  kpis: HeroKpiData;
  activeMetricDef: MetricDefinition;
  activeMetricRankPos: number;
  activeMetricDelta: number;
  activeMetricSampleAvg: number;
  activeMetricBaselineAvg: number;
  activeMetricMatchesInWindow: number;
  period: RankingStatsWindowKey;
  medicalOwnCount?: number;
  medicalDaysSinceLastInjury?: number;
  medicalIsCurrentlyOut?: boolean;
  medicalStatus?: 'ÓPTIMO' | 'PRECAUCIÓN' | 'ALTO RIESGO';
  isMedicalTabActive?: boolean;
  onToggleMedicalTab?: () => void;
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
  activeMetricDelta,
  activeMetricSampleAvg,
  activeMetricBaselineAvg,
  activeMetricMatchesInWindow,
  period,
  medicalOwnCount,
  medicalDaysSinceLastInjury,
  medicalIsCurrentlyOut = false,
  medicalStatus,
  isMedicalTabActive = false,
  onToggleMedicalTab,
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

  const effectiveStatus =
    medicalStatus ??
    (kpis.injuryStatus === 'ALERTA' ? 'ALTO RIESGO' : kpis.injuryStatus);
  const effectiveOwnCount = medicalOwnCount ?? kpis.retirementsOwn;
  const effectiveDaysFree = medicalDaysSinceLastInjury ?? 0;

  const statusMeta =
    effectiveStatus === 'ÓPTIMO'
      ? {
          color: 'text-[#00E676] bg-[#00E676]/12 border-[#00E676]/35',
          icon: CheckCircle2,
        }
      : effectiveStatus === 'PRECAUCIÓN'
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
      className="relative z-10 mt-6 lg:mt-8 rounded-2xl bg-[#0B1324] border border-white/10 lg:h-[152px]"
    >
      {/* Clipped background layer so rounded corners stay crisp while the portrait head pops out */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-0"
      >
        <div
          className="hidden lg:block absolute inset-y-0 left-0 w-[248px]"
          style={{ background: DIAGONAL_BANDS_BG }}
        />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-stretch lg:h-full">
        {/* Mobile full-bleed top band + 2D pop-out cutout */}
        <div className="lg:hidden relative h-[138px] w-full flex items-end justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-t-2xl overflow-hidden"
            style={{
              background:
                'linear-gradient(125deg, #FF6800 0% 25%, #CBFF00 25% 47%, #00F5B8 47% 69%, #00C8FF 69% 90%, #0B1324 90% 100%)',
            }}
          />
          <PlayerPortrait
            player={player}
            variant="podium"
            className="!left-1/2 !-translate-x-1/2 !bottom-0 !h-[122%] !w-auto max-w-[92%] object-contain object-bottom z-20"
          />
        </div>

        {/* Left half: Desktop 2D pop-out cutout + Center-Left Identity & Badges */}
        <div className="flex items-stretch lg:w-[50%] min-w-0">
          {/* Desktop cutout anchored bottom-0, popping cleanly above the top edge */}
          <div className="hidden lg:block relative shrink-0 w-[212px] h-full z-20 pointer-events-none">
            <PlayerPortrait
              player={player}
              variant="podium"
              className="!left-[4px] !translate-x-0 !bottom-0 !h-[124%] !w-auto max-w-[206px] object-contain object-bottom"
            />
          </div>

          {/* Identity, Last/Next match & Badges below */}
          <div className="flex-1 min-w-0 px-4 py-3 lg:py-2 lg:pl-2.5 lg:pr-3.5 flex flex-col justify-center gap-2 z-10">
            <div className="flex items-end justify-between gap-3 min-w-0">
              <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-white tracking-tight leading-none min-w-0 pb-0.5">
                <CountryFlag
                  code={player.nationality}
                  className="w-5 h-3.5 rounded-[2px] shrink-0 overflow-hidden inline-block shadow-sm"
                />
                <span className="truncate">{player.officialName}</span>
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

            {/* Last / Next match single compact row (now above badges) */}
            <div className="text-[11px] text-[#94A3B8] truncate leading-tight">
              <span>Últ: </span>
              <span className="text-slate-200">{kpis.lastMatchLabel}</span>
              <span aria-hidden="true" className="mx-1 text-white/25">|</span>
              <span>Próx: </span>
              <span className="text-slate-200">{kpis.nextMatchLabel}</span>
            </div>

            {/* Badges Row below Últ / Próx: Gold ATP #rank | PodiumPositionBadge | PodiumDeltaBadge */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pl-0.5 pt-0.5">
              <span
                className="podium-chip-rank podium-chip-rank--gold inline-flex items-center justify-center px-3 py-1.5 pointer-events-none select-none shrink-0"
                data-podium-badge="rank"
                title={`Ranking oficial ${player.tour}: #${player.latestRank}`}
                aria-label={`Ranking oficial ${player.tour} número ${player.latestRank}`}
              >
                <span
                  className="whitespace-nowrap tabular-nums text-[12.5px] font-black tracking-[0.01em]"
                  style={{ transform: 'skewX(11deg)' }}
                >
                  {player.tour} #{player.latestRank}
                </span>
              </span>
              <PodiumPositionBadge
                position={activeMetricRankPos}
                metricDef={activeMetricDef}
              />
              <div className="shrink-0">
                <PodiumDeltaBadge
                  delta={activeMetricDelta}
                  sampleAvg={activeMetricSampleAvg}
                  baselineAvg={activeMetricBaselineAvg}
                  metricDef={activeMetricDef}
                  period={period}
                  matchesInWindow={activeMetricMatchesInWindow}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right half: 4 Compact KPI Telemetry Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 lg:w-[50%] lg:h-full lg:border-l border-t lg:border-t-0 border-white/[0.08] bg-[#080F1E]/75 rounded-b-2xl lg:rounded-bl-none lg:rounded-r-2xl">
          {/* KPI 1: Win Rate */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="text-[11px] text-[#94A3B8] truncate leading-tight">
              Temp. 2026 · Win Rate
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[18px] font-bold text-white font-mono tabular-nums leading-none">
                  {kpis.winRatePct.toFixed(1)}%
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold font-mono tabular-nums shrink-0 ${
                    kpis.winRateDeltaPct >= 0 ? 'text-[#00E676]' : 'text-[#FF4D4D]'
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
              <div className="mt-0.5 text-[10px] text-[#94A3B8] font-mono tabular-nums leading-tight">
                {kpis.wins}W - {kpis.losses}L
              </div>
            </div>
            <SparklineSvg
              values={kpis.winSparkline}
              stroke={kpis.winRateDeltaPct >= 0 ? '#00E676' : '#FF4D4D'}
              fillId="hero-wr-spark"
            />
          </div>

          {/* KPI 2: Partidos */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8] leading-tight">
              <span className="truncate">Partidos</span>
              <Activity className="w-3 h-3 text-[#00C8FF] shrink-0" />
            </div>
            <div>
              <div className="text-[18px] font-bold text-white font-mono tabular-nums leading-none">
                {kpis.totalMatches}
              </div>
              <div className="mt-0.5 text-[10px] text-[#94A3B8] font-mono tabular-nums leading-tight">
                {kpis.recordedMatches} en muestra
              </div>
            </div>
            <SparklineSvg values={kpis.matchSparkline} stroke="#00C8FF" fillId="hero-matches-spark" />
          </div>

          {/* KPI 3: Tiempo en cancha */}
          <div className="rounded-xl border border-white/10 bg-[#0B1324] px-2.5 py-2 flex flex-col justify-between min-w-0">
            <div className="text-[11px] text-[#94A3B8] truncate leading-tight">
              Tiempo en cancha
            </div>
            <div>
              <div className="text-[18px] font-bold text-white font-mono tabular-nums leading-none">
                {courtHours.toFixed(1)} h
              </div>
              <div className="mt-0.5 text-[10px] text-[#94A3B8] font-mono tabular-nums whitespace-nowrap leading-tight">
                {courtMatches} part. · {courtWindow.toLowerCase()}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-end gap-[2px] h-5" aria-hidden="true">
                {kpis.courtBars.map((b, i) => {
                  const pct = Math.max(20, Math.round((b.hours / maxBarH) * 100));
                  return (
                    <div
                      key={`${player.playerId}-${courtWindow}-${b.label}-${i}`}
                      className={`flex-1 rounded-t-xs player-bar-grow-up ${
                        i >= kpis.courtBars.length - 3 ? 'bg-[#00C8FF]' : 'bg-[#1A2B45]'
                      }`}
                      style={{
                        height: `${pct}%`,
                        animationDelay: `${i * 32}ms`,
                      }}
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
                    className={`h-4 rounded text-[10px] font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                      courtWindow === w
                        ? 'bg-[#00C8FF] text-[#060912]'
                        : 'bg-white/[0.05] text-[#94A3B8] hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* KPI 4: Lesiones o Abandonos (dual trigger for Historial Médico tab) */}
          <button
            type="button"
            onClick={onToggleMedicalTab}
            aria-pressed={isMedicalTabActive}
            className={`rounded-xl border px-2.5 py-2 flex flex-col justify-between min-w-0 text-left transition cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00C8FF] ${
              isMedicalTabActive
                ? 'border-[#00C8FF]/70 bg-[#0D1A2E] shadow-[0_0_16px_rgba(0,200,255,0.14)]'
                : 'border-white/10 bg-[#0B1324] hover:border-[#00C8FF]/50'
            }`}
          >
            <div className="text-[11px] text-[#94A3B8] truncate leading-tight w-full">
              Historial Médico
            </div>
            <div>
              <div className="text-[16px] font-bold text-white font-mono tabular-nums leading-none whitespace-nowrap">
                {effectiveOwnCount} {effectiveOwnCount === 1 ? 'evento' : 'eventos'}
              </div>
              <div
                className={`mt-0.5 text-[10px] font-mono font-semibold tabular-nums leading-tight truncate ${
                  medicalIsCurrentlyOut ? 'text-[#FF4D4D]' : 'text-[#00E676]'
                }`}
              >
                {medicalIsCurrentlyOut ? 'En recuperación' : `${effectiveDaysFree}d sin baja`}
              </div>
            </div>
            <div className="space-y-1 w-full">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold tracking-wider whitespace-nowrap ${statusMeta.color}`}
              >
                <StatusIcon className="w-2.5 h-2.5 shrink-0" />
                {effectiveStatus}
              </span>
              <div className="text-[10px] text-[#00C8FF] font-semibold leading-tight truncate">
                {isMedicalTabActive ? 'Cronología abierta' : 'Ver cronología →'}
              </div>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
};
