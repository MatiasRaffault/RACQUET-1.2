import React from 'react';
import type {
  MetricDefinition,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerRecord,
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
import { CompetitiveLoadCard } from './CompetitiveLoadCard';
import type { CompetitiveLoadData, LoadWindowKey } from './competitiveLoadData';
import { WinRateCard } from './WinRateCard';

interface PlayersHeroBannerProps {
  player: PlayerIdentity;
  matches: PlayerMatchPerspective[];
  playerStatsBySurface?: PlayerRecord['playerStatsBySurface'];
  isL12Aggregate?: boolean;
  l12SampleMatches?: number | null;
  kpis: HeroKpiData;
  activeMetricDef: MetricDefinition;
  activeMetricRankPos: number;
  activeMetricDelta: number;
  activeMetricSampleAvg: number;
  activeMetricBaselineAvg: number;
  activeMetricMatchesInWindow: number;
  period: RankingStatsWindowKey;
  competitiveLoadByWindow: Record<LoadWindowKey, CompetitiveLoadData>;
  loadWindow: LoadWindowKey;
  onChangeLoadWindow: (next: LoadWindowKey) => void;
  isLoadDashboardActive?: boolean;
  onOpenLoadDashboard?: () => void;
  medicalOwnCount?: number;
  medicalDaysSinceLastInjury?: number;
  medicalIsCurrentlyOut?: boolean;
  medicalStatus?: 'ÓPTIMO' | 'PRECAUCIÓN' | 'ALTO RIESGO';
  medicalRiskScore?: number;
  isMedicalTabActive?: boolean;
  onToggleMedicalTab?: () => void;
}

// Exact CSS 125deg full-bleed diagonal hard-stop bands: Orange -> Lime -> Mint -> Celeste
// Pixel stops guarantee identical stripe angles and let the celeste band exit cleanly at the top edge
const DIAGONAL_BANDS_BG =
  'linear-gradient(125deg, #FF6800 0px 73px, #CBFF00 73px 119px, #00F5B8 119px 165px, #00C8FF 165px 211px, transparent 211px)';

export const PlayersHeroBanner: React.FC<PlayersHeroBannerProps> = ({
  player,
  matches,
  playerStatsBySurface,
  isL12Aggregate = false,
  l12SampleMatches = null,
  kpis,
  activeMetricDef,
  activeMetricRankPos,
  activeMetricDelta,
  activeMetricSampleAvg,
  activeMetricBaselineAvg,
  activeMetricMatchesInWindow,
  period,
  competitiveLoadByWindow,
  loadWindow,
  onChangeLoadWindow,
  isLoadDashboardActive = false,
  onOpenLoadDashboard,
}) => {
  const activeLoadData = competitiveLoadByWindow[loadWindow];

  return (
    <section
      aria-label="Resumen del jugador"
      className="relative z-[35] mt-4 lg:mt-6 rounded-2xl bg-[#0B1324] border border-white/10 lg:min-h-[190px]"
    >
      {/* Clipped background layer so rounded corners stay crisp while the portrait head pops out */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-0"
      >
        <div
          className="hidden lg:block absolute inset-y-0 left-0 w-[340px]"
          style={{ background: DIAGONAL_BANDS_BG }}
        />
      </div>

      {/* Desktop 2D portrait layer: open at top so only the head pops out, flush-clipped on bottom & left with exact rounded-2xl curve */}
      <div className="hidden lg:block pointer-events-none absolute inset-0 z-20 [clip-path:inset(-120px_0px_0px_0px_round_0_0_0_15px)]">
        <div className="relative w-[224px] h-full">
          <PlayerPortrait
            player={player}
            variant="podium"
            className="!-left-[18px] !translate-x-0 !-bottom-[12px] !h-[120%] !w-auto !max-w-none object-contain object-bottom"
          />
        </div>
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-stretch lg:h-full">
        {/* Mobile full-bleed top band + 2D pop-out cutout (open at top only, clipped flush on bottom & sides) */}
        <div className="lg:hidden relative h-[138px] w-full flex items-end justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-t-2xl overflow-hidden"
            style={{
              background:
                'linear-gradient(125deg, #FF6800 0% 25%, #CBFF00 25% 47%, #00F5B8 47% 69%, #00C8FF 69% 90%, #0B1324 90% 100%)',
            }}
          />
          <div className="pointer-events-none absolute inset-0 z-20 [clip-path:inset(-100px_0px_0px_0px)]">
            <PlayerPortrait
              player={player}
              variant="podium"
              className="!left-1/2 !-translate-x-1/2 !-bottom-[12px] !h-[120%] !w-auto !max-w-none object-contain object-bottom"
            />
          </div>
        </div>

        {/* Left half: Desktop portrait spacer + Center-Left Identity & Badges */}
        <div className="flex items-stretch lg:max-[1359px]:w-[37%] min-[1360px]:w-[37%] min-w-0 overflow-hidden">
          <div className="hidden lg:block shrink-0 lg:max-[1359px]:w-[156px] min-[1360px]:w-[182px] h-full pointer-events-none" aria-hidden="true" />

          {/* Identity, Last/Next match & Badges below */}
          <div className="flex-1 min-w-0 px-3 py-3 lg:py-2 lg:max-[1359px]:pl-1.5 lg:max-[1359px]:pr-2 min-[1360px]:pl-2 min-[1360px]:pr-3 flex flex-col justify-center gap-2 z-10">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <h2 className="flex items-center gap-1.5 text-[16.5px] min-[1360px]:text-[19px] font-bold text-white tracking-tight leading-none min-w-0 pb-0.5">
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
                    ? '!w-[48px] !h-[24px] min-[1360px]:!w-[56px] min-[1360px]:!h-[28px] shrink-0'
                    : '!w-[58px] !h-[22px] min-[1360px]:!w-[68px] min-[1360px]:!h-[26px] shrink-0'
                }
              />
            </div>

            {/* Last / Next match single compact row (now above badges) */}
            <div className="text-[13.5px] text-slate-200 truncate leading-tight">
              <span>Últ: </span>
              <span className="text-white font-semibold">{kpis.lastMatchLabel}</span>
              <span aria-hidden="true" className="mx-1.5 text-white/35">|</span>
              <span>Próx: </span>
              <span className="text-white font-semibold">{kpis.nextMatchLabel}</span>
            </div>

            {/* Badges Row below Últ / Próx: Gold ATP #rank | PodiumPositionBadge | PodiumDeltaBadge */}
            <div className="flex flex-wrap items-center gap-1.5 xl:gap-2 pl-0.5 pt-0.5">
              <span
                className="podium-chip-rank podium-chip-rank--gold inline-flex items-center justify-center px-3 py-1.5 pointer-events-none select-none shrink-0"
                data-podium-badge="rank"
                title={`Ranking oficial ${player.tour}: ${player.latestRank >= 999 ? 'Sin ranking' : `#${player.latestRank}`}`}
                aria-label={`Ranking oficial ${player.tour} ${player.latestRank >= 999 ? 'sin ranking' : `número ${player.latestRank}`}`}
              >
                <span
                  className="whitespace-nowrap tabular-nums text-[13px] font-black tracking-[0.01em]"
                  style={{ transform: 'skewX(11deg)' }}
                >
                  {player.tour} {player.latestRank >= 999 ? 'S/R' : `#${player.latestRank}`}
                </span>
              </span>
              <PodiumPositionBadge
                position={activeMetricRankPos}
                metricDef={activeMetricDef}
              />
              <div className="shrink-0">
                {isL12Aggregate ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 bg-[#00F5B8]/12 border border-[#00F5B8]/45 text-[11.5px] font-extrabold text-[#00F5B8] tabular-nums whitespace-nowrap"
                    title="Estadística real de los últimos 12 meses (TennisStats)"
                  >
                    <span>L12</span>
                    {l12SampleMatches != null && l12SampleMatches > 0 && (
                      <span className="text-[#94A3B8] font-bold">· n={l12SampleMatches}</span>
                    )}
                  </span>
                ) : (
                  <PodiumDeltaBadge
                    delta={activeMetricDelta}
                    sampleAvg={activeMetricSampleAvg}
                    baselineAvg={activeMetricBaselineAvg}
                    metricDef={activeMetricDef}
                    period={period}
                    matchesInWindow={activeMetricMatchesInWindow}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right half: Wide Carga vs. ATP/WTA H2+ + Win Rate Card */}
        <div className="grid grid-cols-1 md:max-[1023px]:grid-cols-[minmax(0,1fr)_272px] min-[1360px]:grid-cols-[minmax(0,1fr)_272px] min-[1520px]:grid-cols-[minmax(0,1fr)_296px] gap-2 p-2 min-[1360px]:p-2.5 lg:max-[1359px]:w-[63%] min-[1360px]:w-[63%] lg:h-full lg:border-l border-t lg:border-t-0 border-white/[0.08] bg-[#080F1E]/75 rounded-b-2xl lg:rounded-bl-none lg:rounded-r-2xl">
          {/* Carga Competitiva (H2+: Termómetro + % vs Tour + 4 Mini-Pills Anchas) */}
          <div className="min-w-0 min-h-[132px] lg:min-h-0 h-full">
            <CompetitiveLoadCard
              data={activeLoadData}
              windowKey={loadWindow}
              onChangeWindow={onChangeLoadWindow}
              onOpenDashboard={onOpenLoadDashboard}
              isDashboardActive={isLoadDashboardActive}
            />
          </div>

          {/* Win Rate (Obsidian Neon — indicador único reactivo a ventana y superficie) */}
          <div className="min-w-0 h-full">
            <WinRateCard
              matches={matches}
              playerStatsBySurface={playerStatsBySurface}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
