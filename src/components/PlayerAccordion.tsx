import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Gauge,
  HeartPulse,
  Lightbulb,
  Radio,
  Target,
  X,
  Zap,
} from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { computeTopIndexAccordionAnalytics } from '../engine/topIndexAccordionAnalytics';
import { formatRankingMetricValue } from '../engine/metricsCatalog';

interface PlayerAccordionProps {
  row: ComputedPlayerRow;
  metricDef: MetricDefinition;
  filters: FilterState;
  top100Avg?: number | null;
  compareCandidates?: ComputedPlayerRow[];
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

function getArchetypeShortLabel(styleTag: string): string {
  const firstPart = styleTag.split('/')[0]?.trim() ?? styleTag;
  if (firstPart.toLowerCase().includes('big server')) return 'Big Server';
  return firstPart;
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

function computeWorkloadDetails(row: ComputedPlayerRow) {
  const matches = row.allMatches;
  if (matches.length === 0) {
    return {
      matches14d: 1,
      threeSetMatches7d: Math.max(0, Math.round(row.physicalLoad.setsLast7d / 3)),
    };
  }
  const latestTs = Math.max(...matches.map((m) => m.timestamp));
  const ms14d = 14 * 24 * 60 * 60 * 1000;
  const ms7d = 7 * 24 * 60 * 60 * 1000;

  const recent14 = matches.filter((m) => latestTs - m.timestamp <= ms14d);
  const recent7 = matches.filter((m) => latestTs - m.timestamp <= ms7d);
  const threeSetMatches7d = recent7.filter((m) => (m.setsPlayed ?? 0) >= 3).length;

  return {
    matches14d: Math.max(recent14.length, 1),
    threeSetMatches7d,
  };
}

function getMetricValueLabel(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

export const PlayerAccordion: React.FC<PlayerAccordionProps> = ({
  row,
  metricDef,
  filters,
  top100Avg,
  compareCandidates = [],
  onPeriodChange,
  onOpenPropsForPlayer,
}) => {
  const [compareOpen, setCompareOpen] = useState(false);
  const otherPlayers = useMemo(
    () => compareCandidates.filter((c) => c.player.playerId !== row.player.playerId),
    [compareCandidates, row.player.playerId]
  );
  const [selectedRivalId, setSelectedRivalId] = useState<string>('');
  const activeRival =
    otherPlayers.find((p) => p.player.playerId === selectedRivalId) ?? otherPlayers[0] ?? null;

  const analytics = computeTopIndexAccordionAnalytics(row, metricDef, filters);
  const isScrollableChart = analytics.bars.length > 12;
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
  const archetypeShort = getArchetypeShortLabel(row.dna.styleTag);

  const takeawayCopy =
    holdPct >= 80
      ? `Difícil de quebrar (${holdPct.toFixed(1)}% Hold), ideal para Aces y Over de games.`
      : breakPct >= 28
      ? `Peligroso al resto (${breakPct.toFixed(1)}% Break), favorece quiebres y hándicap.`
      : `Perfil equilibrado (${holdPct.toFixed(1)}% Hold · ${breakPct.toFixed(1)}% Break), ideal para props combinados.`;

  // Physical load status mapping (high-contrast WCAG AAA solid pills)
  const rawAlert = row.physicalLoad.marathonAlert;
  const isCriticalOrHigh = rawAlert === 'Critico' || rawAlert === 'Elevado';
  const statusPill =
    rawAlert === 'Critico'
      ? { label: 'Desgaste Alto', cls: 'bg-[#DC2626] text-white' }
      : rawAlert === 'Elevado'
      ? { label: 'Carga Elevada', cls: 'bg-[#EA580C] text-white' }
      : rawAlert === 'Moderado'
      ? { label: 'Moderada', cls: 'bg-[#CA8A04] text-white' }
      : { label: 'Óptimo', cls: 'bg-[#059669] text-white' };

  const { matches14d, threeSetMatches7d } = computeWorkloadDetails(row);
  const restDays = row.physicalLoad.daysSinceLastMatch;
  const restLabel =
    restDays <= 0 ? 'Hoy' : restDays === 1 ? 'Hace 1 día' : `Hace ${restDays} días`;

  const recoveryPct = Math.round(row.physicalLoad.recoveryIndex);
  const recoveryBarPct = Math.min(100, Math.max(8, recoveryPct));
  const recoveryTextColor =
    recoveryPct < 45
      ? 'text-[#FF4D4D]'
      : recoveryPct < 65
      ? 'text-[#FF8A00]'
      : 'text-[#00F5B8]';
  const recoveryBarBg =
    recoveryPct < 45
      ? 'bg-gradient-to-r from-[#DC2626] to-[#FF4D4D]'
      : recoveryPct < 65
      ? 'bg-gradient-to-r from-[#EA580C] to-[#FACC15]'
      : 'bg-gradient-to-r from-[#008BFF] to-[#00F5B8]';

  const alertCopy =
    threeSetMatches7d > 0
      ? `Riesgo físico: ${threeSetMatches7d} ${
          threeSetMatches7d === 1 ? 'partido' : 'partidos'
        } a 3+ sets en 7 días. Posible caída en 2°/3° set.`
      : row.physicalLoad.longestRecentMatchMinutes >= 150
      ? `Riesgo físico: partido maratónico de ${row.physicalLoad.longestRecentMatchMinutes} min. Impacto estimado ${row.physicalLoad.fatigueImpactOnServePct}% en saque.`
      : `Riesgo físico: ${row.physicalLoad.fat14dHours.toFixed(1)}h acumuladas en ${matches14d} partidos. Posible fatiga en sets largos.`;

  const thresholdLinePct = Math.min(90, Math.max(12, (analytics.threshold / analytics.maxAxis) * 100));

  return (
    <div className="relative space-y-4">
      {/* ============================================================
          ROW 1 (FULL WIDTH): DYNAMIC FILTERED BAR CHART
         ============================================================ */}
      <div className="bg-[#0B1120] border border-white/10 rounded-xl p-4 flex flex-col justify-between min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Title + Hit Rate */}
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <h3 className="text-[15px] font-bold text-white leading-tight">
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
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md transition whitespace-nowrap ${
                          active
                            ? 'bg-[#00F5B8] text-[#060912]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <span className="text-[12px] text-slate-300">({analytics.windowSubtitle})</span>
              {isScrollableChart && (
                <span className="text-[11px] font-semibold text-[#00F5B8] whitespace-nowrap">
                  Deslizá → ({analytics.bars.length})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-2xl font-extrabold text-[#00F5B8] font-mono tabular-nums leading-none">
                {analytics.hitRatePct.toFixed(1)}%
              </span>
              <span className="text-[13px] text-slate-200 font-mono tabular-nums">
                {analytics.hits} / {analytics.bars.length} · Over {analytics.threshold.toFixed(1)}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[12px] font-semibold whitespace-nowrap ${probBadgeClasses}`}
              >
                {analytics.probabilityLabel}
              </span>
            </div>
          </div>

          {/* Right: 4 KPI Chips */}
          <div className="flex flex-wrap gap-2">
            <span className="bg-[#0D1526] border border-white/15 rounded-lg px-2.5 py-1 text-[12px] text-slate-300 whitespace-nowrap">
              Prom:{' '}
              <strong className="font-mono tabular-nums text-white">
                {formatRankingMetricValue(analytics.avg10, metricDef.format)}
              </strong>
            </span>
            <span className="bg-[#0D1526] border border-white/15 rounded-lg px-2.5 py-1 text-[12px] text-slate-300 whitespace-nowrap">
              Aciertos:{' '}
              <strong className="font-mono tabular-nums text-[#00F5B8]">
                {analytics.hits}
              </strong>
            </span>
            <span className="bg-[#0D1526] border border-white/15 rounded-lg px-2.5 py-1 text-[12px] text-slate-300 whitespace-nowrap">
              Fallos:{' '}
              <strong className="font-mono tabular-nums text-[#FF4D4D]">
                {analytics.misses}
              </strong>
            </span>
            <span className="bg-[#0D1526] border border-white/15 rounded-lg px-2.5 py-1 text-[12px] text-slate-300 whitespace-nowrap">
              Media Top 100:{' '}
              <strong className="font-mono tabular-nums text-white">
                {formatRankingMetricValue(effectiveTop100Avg, metricDef.format)}
              </strong>
            </span>
          </div>
        </div>

        {/* Dynamic Bar Chart (filtered matches + 1 projection bar) */}
        <div className="mt-1 pt-2">
          <div className="relative flex gap-1.5 items-stretch">
            {/* Y-axis ticks + pinned threshold pill */}
            <div
              className={`w-8 shrink-0 relative ${
                isScrollableChart ? 'pb-[26px]' : 'pb-5'
              } pt-4 select-none`}
            >
              <div className="h-full flex flex-col justify-between text-right text-[10px] font-mono tabular-nums text-slate-500">
                <span>{analytics.maxAxis}</span>
                <span>{analytics.midAxis}</span>
                <span>0</span>
              </div>
              <div
                className="absolute right-[-6px] z-30 pointer-events-none"
                style={{
                  bottom: `calc(${isScrollableChart ? '1.625rem' : '1.25rem'} + ${
                    (thresholdLinePct / 100) * 135
                  }px)`,
                }}
              >
                <span className="block translate-y-1/2 bg-[#062E26] border border-[#00F5B8] text-[#00F5B8] text-[9px] font-bold font-mono tabular-nums px-1 py-0.5 rounded shadow-sm whitespace-nowrap">
                  &gt;{analytics.threshold.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Plot area (scrollable horizontally for > 12 matches so bars stay crisp) */}
            <div
              className={`flex-1 w-0 min-w-0 relative ${
                isScrollableChart ? 'overflow-x-auto scroll-smooth pb-1.5' : ''
              }`}
              aria-label={`Gráfico de ${analytics.bars.length} partidos`}
            >
              <div className={isScrollableChart ? 'inline-block min-w-full' : 'w-full'}>
                <div className="relative h-[155px] flex items-end gap-1 pt-5 border-b border-white/10">
                  {/* Horizontal gridlines */}
                  <div className="absolute inset-x-0 top-5 border-t border-white/[0.06] pointer-events-none" />
                  <div
                    className="absolute inset-x-0 border-t border-white/[0.06] pointer-events-none"
                    style={{ bottom: '50%' }}
                  />

                  {/* Dashed Mint Threshold Line across full plot width */}
                  <div
                    className="absolute inset-x-0 z-20 border-t border-dashed border-[#00F5B8]/85 pointer-events-none"
                    style={{ bottom: `${thresholdLinePct}%` }}
                  />

                  {/* Filtered Historical Bars */}
                  {analytics.bars.map((bar, idx) => {
                    const barHeightPct = Math.max(
                      8,
                      Math.min(100, (Math.abs(bar.value) / analytics.maxAxis) * 100)
                    );
                    return (
                      <div
                        key={`${bar.matchId}-${idx}`}
                        className={`${
                          isScrollableChart ? 'min-w-[28px] w-[34px] shrink-0' : 'flex-1 min-w-0'
                        } h-full flex flex-col items-center justify-end relative group`}
                        title={`${bar.date} vs ${bar.opponentName} (${bar.surface}): ${bar.value}`}
                      >
                        <span className="relative z-30 text-[10px] font-bold font-mono tabular-nums text-white bg-[#0B1120]/85 px-0.5 rounded leading-tight mb-0.5">
                          {getMetricValueLabel(bar.value, metricDef)}
                        </span>
                        <div
                          className="relative z-10 w-full max-w-[30px] rounded-t-[4px] transition-all duration-200 group-hover:brightness-110"
                          style={{
                            height: `${barHeightPct}%`,
                            background: bar.isHit
                              ? 'linear-gradient(180deg, #CBFF00 0%, #00F5B8 50%, #008BFF 100%)'
                              : 'linear-gradient(180deg, #FF8A00 0%, #FF3B30 100%)',
                          }}
                        />
                      </div>
                    );
                  })}

                  {/* Projection Bar */}
                  <div
                    className={`${
                      isScrollableChart ? 'w-[38px] shrink-0' : 'flex-1 min-w-0'
                    } h-full flex flex-col items-center justify-end relative`}
                    title={`Proyección ponderada (U5×0.6 + Base×0.4): ${analytics.projectionValue}`}
                  >
                    <div className="relative z-30 flex flex-col items-center mb-0.5 leading-tight bg-[#0B1120]/90 px-0.5 rounded">
                      <span className="text-[8px] font-bold text-[#00F5B8] tracking-wider uppercase">
                        PROY.
                      </span>
                      <span className="text-[10px] font-bold font-mono tabular-nums text-[#00F5B8]">
                        {analytics.projectionValue.toFixed(1)}
                      </span>
                    </div>
                    <div
                      className="relative z-10 w-full max-w-[30px] rounded-t-[4px]"
                      style={{
                        height: `${Math.max(
                          10,
                          Math.min(100, (Math.abs(analytics.projectionValue) / analytics.maxAxis) * 100)
                        )}%`,
                        backgroundColor: 'rgba(0, 245, 184, 0.12)',
                        border: '2px dashed #00F5B8',
                        borderBottom: 'none',
                      }}
                    />
                  </div>
                </div>

                {/* X-axis opponent surnames + Proy. */}
                <div className="flex gap-1 mt-1.5">
                  {analytics.bars.map((bar, idx) => (
                    <div
                      key={`lbl-${bar.matchId}-${idx}`}
                      className={`${
                        isScrollableChart ? 'min-w-[28px] w-[34px] shrink-0' : 'flex-1 min-w-0'
                      } text-center text-[8.5px] text-slate-400 truncate`}
                      title={`${bar.date} · ${bar.opponentName}`}
                    >
                      {bar.opponentShort}
                    </div>
                  ))}
                  <div
                    className={`${
                      isScrollableChart ? 'w-[38px] shrink-0' : 'flex-1 min-w-0'
                    } text-center text-[8.5px] text-[#00F5B8] font-semibold`}
                  >
                    Proy.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          ROW 2 (EXACT 58% / 42%): v2.6 HIGH-LEGIBILITY WCAG AAA PANELS
         ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-4 items-stretch">
        {/* LEFT (58%): ADN DEL JUGADOR */}
        <div
          className="bg-[#0B1120] border border-white/15 rounded-xl p-5 flex flex-col justify-between gap-4 min-w-0"
          data-panel="adn-jugador"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Activity className="w-5 h-5 text-[#00F5B8] shrink-0" aria-hidden="true" />
              <h3 className="text-[18px] font-bold text-white tracking-tight leading-tight">
                ADN del Jugador
              </h3>
            </div>
            <span
              className="bg-[#008BFF] text-white text-[13px] font-bold px-3 py-1 rounded-full whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(0,139,255,0.4)]"
              title={row.dna.styleTag}
            >
              {archetypeShort}
            </span>
          </div>

          {/* 2-Column Strength / Weakness Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1 items-start min-w-0">
            {/* Column 1: PUNTOS FUERTES */}
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-wide uppercase text-[#00F5B8]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Puntos Fuertes</span>
              </div>
              <div className="space-y-2.5">
                {strongTraits.map((trait, sIdx) => {
                  const style = getTraitStyle(trait.value, false, sIdx);
                  const Icon = trait.icon;
                  return (
                    <div
                      key={trait.id}
                      className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl min-w-0 ${style.container}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${style.icon}`} aria-hidden="true" />
                        <span className="text-[15px] font-semibold text-white leading-snug whitespace-nowrap">
                          {trait.label}
                        </span>
                      </div>
                      <span
                        className={`text-[15px] font-extrabold px-2.5 py-0.5 rounded-lg tabular-nums leading-tight shrink-0 ${style.badge}`}
                      >
                        {trait.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column 2: PUNTOS DÉBILES */}
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-wide uppercase text-[#FF8A00]">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Puntos Débiles</span>
              </div>
              <div className="space-y-2.5">
                {weakTraits.map((trait) => {
                  const style = getTraitStyle(trait.value, true, 0);
                  const Icon = trait.icon;
                  return (
                    <div
                      key={trait.id}
                      className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl min-w-0 ${style.container}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${style.icon}`} aria-hidden="true" />
                        <span className="text-[15px] font-semibold text-white leading-snug whitespace-nowrap">
                          {trait.label}
                        </span>
                      </div>
                      <span
                        className={`text-[15px] font-extrabold px-2.5 py-0.5 rounded-lg tabular-nums leading-tight shrink-0 ${style.badge}`}
                      >
                        {trait.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Takeaway Box */}
          <div className="bg-[#0F172A]/85 border border-white/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
            <Lightbulb className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <p className="text-[14px] font-medium text-[#F1F5F9] leading-relaxed">
              {takeawayCopy}
            </p>
          </div>
        </div>

        {/* RIGHT (42%): CARGA FÍSICA (14d) */}
        <div
          className="bg-[#0B1120] border border-white/15 rounded-xl p-5 flex flex-col justify-between gap-4 min-w-0"
          data-panel="carga-fisica"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <HeartPulse className="w-5 h-5 text-[#FF4D4D] shrink-0" aria-hidden="true" />
              <h3 className="text-[18px] font-bold text-white tracking-tight leading-tight whitespace-nowrap">
                Carga Física (14d)
              </h3>
            </div>
            <span
              className={`text-[13px] font-bold px-3 py-1 rounded-full whitespace-nowrap shrink-0 ${statusPill.cls}`}
            >
              {statusPill.label}
            </span>
          </div>

          {/* Telemetry Rows */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-[#CBD5E1]">En cancha</span>
              <span className="text-[16px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {row.physicalLoad.fat14dHours.toFixed(1)}h · {matches14d} part.
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-[#CBD5E1]">Descanso</span>
              <span className="text-[16px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {restLabel}
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[14px] font-medium text-[#CBD5E1]">Recuperación</span>
                <span
                  className={`text-[16px] font-extrabold tabular-nums whitespace-nowrap ${recoveryTextColor}`}
                >
                  {recoveryPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${recoveryBarBg}`}
                  style={{ width: `${recoveryBarPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* High-Contrast Alert / Status Callout Box */}
          <div
            className={`rounded-xl p-3 flex items-start gap-2.5 ${
              isCriticalOrHigh
                ? 'bg-[#DC2626]/15 border border-[#EF4444]/50 text-[#FEE2E2]'
                : 'bg-[#00F5B8]/12 border border-[#00F5B8]/40 text-[#E2E8F0]'
            }`}
          >
            <AlertCircle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isCriticalOrHigh ? 'text-[#FF6B6B]' : 'text-[#00F5B8]'
              }`}
              aria-hidden="true"
            />
            <p className="text-[13.5px] font-semibold leading-snug">
              {isCriticalOrHigh ? alertCopy : row.sequence.summary}
            </p>
          </div>

          {/* Accessible 40px Action Buttons */}
          <div className="flex items-center gap-3 pt-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPropsForPlayer(row.player.playerId);
              }}
              className="flex-1 h-[40px] px-4 rounded-xl font-bold text-[14px] text-white flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#008BFF] to-[#00E5B0] hover:brightness-110 transition shadow-[0_0_16px_rgba(0,139,255,0.35)] whitespace-nowrap"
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
              className="h-[40px] px-4 rounded-xl font-semibold text-[14px] text-white border border-white/25 bg-white/[0.04] hover:bg-white/10 disabled:opacity-40 transition whitespace-nowrap shrink-0"
            >
              Comparar vs...
            </button>
          </div>
        </div>
      </div>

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
