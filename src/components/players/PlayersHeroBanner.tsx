import React from 'react';
import { Activity } from 'lucide-react';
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
import { CompetitiveLoadCard } from './CompetitiveLoadCard';
import type { CompetitiveLoadData, LoadWindowKey } from './competitiveLoadData';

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
  medicalOwnCount,
  medicalDaysSinceLastInjury,
  medicalIsCurrentlyOut = false,
  medicalStatus,
  medicalRiskScore,
  isMedicalTabActive = false,
  onToggleMedicalTab,
}) => {
  const activeLoadData = competitiveLoadByWindow[loadWindow];

  const totalEvents = medicalOwnCount ?? kpis.retirementsOwn;
  const daysWithoutAbsence = medicalDaysSinceLastInjury ?? 0;
  const riskScore = Math.max(0, Math.min(100, Math.round(medicalRiskScore ?? 0)));

  const effectiveStatus =
    medicalStatus ??
    (kpis.injuryStatus === 'ALERTA' ? 'ALTO RIESGO' : kpis.injuryStatus);

  const isHighRisk = riskScore >= 55 || effectiveStatus === 'ALTO RIESGO';
  const isMediumRisk = !isHighRisk && (riskScore >= 30 || effectiveStatus === 'PRECAUCIÓN');

  const riskTheme = isHighRisk
    ? {
        label: 'ALTO' as const,
        badge: 'bg-red-500/15 border-red-500/40 text-red-400',
        bar: 'bg-gradient-to-r from-[#EF4444] to-[#FB7185] shadow-[0_0_10px_rgba(239,68,68,0.55)]',
        hoverGlow: 'hover:shadow-[0_0_14px_rgba(239,68,68,0.28)]',
        activeBorder: 'border-red-400/70 shadow-[0_0_16px_rgba(239,68,68,0.32)]',
      }
    : isMediumRisk
    ? {
        label: 'MEDIO' as const,
        badge: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
        bar: 'bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] shadow-[0_0_10px_rgba(245,158,11,0.45)]',
        hoverGlow: 'hover:shadow-[0_0_14px_rgba(245,158,11,0.25)]',
        activeBorder: 'border-amber-400/70 shadow-[0_0_16px_rgba(245,158,11,0.28)]',
      }
    : {
        label: 'BAJO' as const,
        badge: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400',
        bar: 'bg-gradient-to-r from-[#10B981] to-[#34D399] shadow-[0_0_10px_rgba(16,185,129,0.45)]',
        hoverGlow: 'hover:shadow-[0_0_14px_rgba(16,185,129,0.25)]',
        activeBorder: 'border-emerald-400/70 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
      };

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
        <div className="flex items-stretch lg:max-[1359px]:w-[37%] min-[1360px]:w-[40%] min-w-0 overflow-hidden">
          <div className="hidden lg:block shrink-0 lg:max-[1359px]:w-[156px] min-[1360px]:w-[182px] h-full pointer-events-none" aria-hidden="true" />

          {/* Identity, Last/Next match & Badges below */}
          <div className="flex-1 min-w-0 px-3 py-3 lg:py-2 lg:max-[1359px]:pl-1.5 lg:max-[1359px]:pr-2 min-[1360px]:pl-2 min-[1360px]:pr-3 flex flex-col justify-center gap-2 z-10">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <h2 className="flex items-center gap-1.5 text-[15px] min-[1360px]:text-[17.5px] font-bold text-white tracking-tight leading-none min-w-0 pb-0.5">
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
            <div className="text-[12.5px] text-slate-200 truncate leading-tight">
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

        {/* Right half: Wide Carga vs. ATP/WTA H2+ + Compact Historial Médico */}
        <div className="grid grid-cols-1 sm:max-[1359px]:grid-cols-[minmax(0,1fr)_170px] min-[1360px]:grid-cols-[minmax(0,1fr)_172px] gap-2 p-2 min-[1360px]:p-2.5 lg:max-[1359px]:w-[63%] min-[1360px]:w-[60%] lg:h-full lg:border-l border-t lg:border-t-0 border-white/[0.08] bg-[#080F1E]/75 rounded-b-2xl lg:rounded-bl-none lg:rounded-r-2xl">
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

          {/* Historial Médico Compacto (Barra de Riesgo + KPI Dual) */}
          <button
            type="button"
            onClick={onToggleMedicalTab}
            aria-pressed={isMedicalTabActive}
            aria-label={`Historial Médico ${riskTheme.label}, ${riskScore}%, ${totalEvents} episodios${
              totalEvents === 0
                ? ', sin bajas'
                : medicalIsCurrentlyOut
                ? ', en baja'
                : `, ${daysWithoutAbsence} días sin baja`
            }`}
            title={`Índice de Riesgo: ${riskScore}/100 (${riskTheme.label}) · Tocá para abrir Historial Médico`}
            className={`min-w-0 h-full rounded-xl bg-[#0A111F] border px-2 min-[1360px]:px-2.5 py-2.5 flex flex-col justify-between text-left transition-all duration-200 cursor-pointer group shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] hover:border-white/[0.20] hover:bg-[#0C1426] ${riskTheme.hoverGlow} focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
              isMedicalTabActive ? riskTheme.activeBorder : 'border-white/[0.09]'
            }`}
          >
            {/* Row 1: Header */}
            <div className="flex items-center justify-between gap-1 w-full min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-white tracking-tight whitespace-nowrap min-w-0 truncate">
                <Activity className="w-3 h-3 text-slate-100 shrink-0" aria-hidden="true" />
                <span className="truncate">Historial Médico</span>
              </span>
              <span
                className={`text-[11px] font-bold uppercase tracking-wide px-1 min-[1360px]:px-1.5 py-0.5 rounded-md border whitespace-nowrap shrink-0 leading-none ${riskTheme.badge}`}
              >
                {riskTheme.label}
              </span>
            </div>

            {/* Row 2: KPI Dual */}
            <div className="grid grid-cols-2 items-center my-2 relative divide-x divide-[#1E293B] w-full">
              <div className="pr-2 min-w-0">
                <div className="font-mono text-[18px] font-black text-white tabular-nums leading-none whitespace-nowrap">
                  {totalEvents} ev.
                </div>
                <div className="text-[12px] font-medium text-[#CBD5E1] mt-1.5 leading-tight whitespace-nowrap">
                  Episodios
                </div>
              </div>
              <div className="pl-2.5 min-w-0">
                {totalEvents === 0 ? (
                  <>
                    <div className="text-[14.5px] font-black text-emerald-300 leading-none whitespace-nowrap">
                      Sin bajas
                    </div>
                    <div className="text-[12px] font-medium text-[#CBD5E1] mt-1.5 leading-tight whitespace-nowrap">
                      Disponible
                    </div>
                  </>
                ) : medicalIsCurrentlyOut ? (
                  <>
                    <div className="font-mono text-[18px] font-black text-red-400 tabular-nums leading-none whitespace-nowrap">
                      0d
                    </div>
                    <div className="text-[12px] font-medium text-[#CBD5E1] mt-1.5 leading-tight whitespace-nowrap">
                      En baja
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-[18px] font-black text-white tabular-nums leading-none whitespace-nowrap">
                      {daysWithoutAbsence}d
                    </div>
                    <div className="text-[12px] font-medium text-[#CBD5E1] mt-1.5 leading-tight whitespace-nowrap">
                      Sin baja
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Row 3: Neon Progress Bar */}
            <div className="mt-1 w-full">
              <div className="h-[5px] w-full bg-[#162032] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${riskTheme.bar}`}
                  style={{ width: `${Math.min(Math.max(riskScore, 4), 100)}%` }}
                />
              </div>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
};
