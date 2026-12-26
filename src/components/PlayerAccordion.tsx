import React from 'react';
import { Activity, AlertTriangle, BarChart3, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import type { ComputedPlayerRow, MetricDefinition } from '../types/rapid';
import { extractMatchMetricValue } from '../engine/analyticsEngine';
import { formatRankingMetricValue } from '../engine/metricsCatalog';

interface PlayerAccordionProps {
  row: ComputedPlayerRow;
  metricDef: MetricDefinition;
  onOpenPropsForPlayer: (playerId: string) => void;
}

export const PlayerAccordion: React.FC<PlayerAccordionProps> = ({
  row,
  metricDef,
  onOpenPropsForPlayer,
}) => {
  // Up to 10 most recent matches ordered oldest -> newest for bar chart
  const chartMatches = [...row.filteredMatches].slice(0, 10).reverse();
  const chartValues = chartMatches.map((m) => ({
    match: m,
    value: extractMatchMetricValue(m, metricDef.key) ?? 0,
  }));

  const maxChartVal = Math.max(
    row.baselineAvgForMetric * 1.15,
    ...chartValues.map((c) => Math.abs(c.value)),
    1
  );

  // Quick accordion projection from PDF Section 5.4: avg5 * 0.6 + avgAll * 0.4
  const avg5 = row.u5AvgForMetric;
  const avgAll = row.baselineAvgForMetric;
  const quickProjection = avg5 * 0.6 + avgAll * 0.4;
  const hitRatePct =
    row.rachaU5.length > 0 ? Math.round((row.hitsCount / row.rachaU5.length) * 100) : 0;
  const probLabel =
    hitRatePct >= 70
      ? 'Alta probabilidad'
      : hitRatePct >= 50
      ? 'Media probabilidad'
      : 'Cautela';
  const probColor =
    hitRatePct >= 70
      ? 'bg-[#00F5B8]/15 text-[#00F5B8] border-[#00F5B8]/30'
      : hitRatePct >= 50
      ? 'bg-[#008BFF]/15 text-[#38BDF8] border-[#008BFF]/30'
      : 'bg-[#FF4D2E]/15 text-[#FF4D2E] border-[#FF4D2E]/30';

  const dnaBars = [
    { label: 'Potencia Saque', value: row.dna.servePower, color: '#00F5B8' },
    { label: 'Calidad 2º Saque', value: row.dna.secondServeQuality, color: '#008BFF' },
    { label: 'Fuerza al Resto', value: row.dna.returnStrength, color: '#CBFF00' },
    { label: 'Presión / Clutch', value: row.dna.pressurePerformance, color: '#FF6800' },
    { label: 'Consistencia', value: row.dna.consistency, color: '#38BDF8' },
  ];

  const alertColors: Record<string, string> = {
    Normal: 'text-[#00F5B8] bg-[#00F5B8]/10 border-[#00F5B8]/25',
    Moderado: 'text-[#CBFF00] bg-[#CBFF00]/10 border-[#CBFF00]/25',
    Elevado: 'text-[#FFB84D] bg-[#FFB84D]/10 border-[#FFB84D]/25',
    Critico: 'text-[#FF4D2E] bg-[#FF4D2E]/10 border-[#FF4D2E]/25',
  };

  return (
    <div className="bg-[#090E1A]/95 border-t border-white/[0.08] p-4 lg:p-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 1. Last 10 Matches Bar Chart vs Average */}
        <div className="xl:col-span-5 rounded-xl bg-[#0E1729] border border-white/[0.08] p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <BarChart3 className="w-3.5 h-3.5 text-[#00F5B8]" />
                <span>Últimos {chartValues.length} partidos · {metricDef.label}</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Línea de referencia: media base{' '}
                <span className="font-mono tabular-nums text-white">
                  {avgAll.toFixed(1)}
                </span>{' '}
                · Consistencia{' '}
                <span className="font-mono tabular-nums text-[#00F5B8]">
                  {row.windowSummary.consistency}/100
                </span>
              </p>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${probColor}`}
            >
              {probLabel}
            </span>
          </div>

          <div className="relative h-28 flex items-end gap-1.5 pt-4 pb-1 border-b border-white/[0.08]">
            {/* Horizontal mean reference line */}
            <div
              className="absolute inset-x-0 border-t border-dashed border-[#CBFF00]/60 pointer-events-none"
              style={{
                bottom: `${Math.min(92, Math.max(8, (Math.abs(avgAll) / maxChartVal) * 85))}%`,
              }}
            />
            {chartValues.map((item, i) => {
              const hit =
                metricDef.sortDir === 'asc'
                  ? item.value <= avgAll
                  : item.value >= avgAll;
              const hPct = Math.max(10, Math.min(100, (Math.abs(item.value) / maxChartVal) * 90));
              return (
                <div
                  key={`${item.match.matchId}-${i}`}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                  title={`${item.match.date} vs ${item.match.opponentName} (${item.match.baseSurface}): ${item.value.toFixed(1)}`}
                >
                  <span className="relative z-10 text-[9px] font-mono tabular-nums text-[#CBD5E1] bg-[#0E1729]/90 px-1 rounded mb-1 group-hover:text-white">
                    {item.value.toFixed(0)}
                  </span>
                  <div
                    className={`w-full max-w-[26px] rounded-t transition-all duration-200 ${
                      hit
                        ? 'bg-[#00F5B8]/80 group-hover:bg-[#00F5B8]'
                        : 'bg-[#FF4D2E]/75 group-hover:bg-[#FF4D2E]'
                    }`}
                    style={{ height: `${hPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-2 mt-3 text-[11px]">
            <div>
              <div className="text-[#94A3B8]">Piso (P15)</div>
              <div className="font-mono tabular-nums font-semibold text-white">
                {row.windowSummary.floor.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Mediana</div>
              <div className="font-mono tabular-nums font-semibold text-white">
                {row.windowSummary.median.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Techo (P85)</div>
              <div className="font-mono tabular-nums font-semibold text-white">
                {row.windowSummary.ceiling.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Proy. Rápida</div>
              <div className="font-mono tabular-nums font-semibold text-[#CBFF00]">
                {formatRankingMetricValue(quickProjection, metricDef.format)}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Player DNA Profile (PDF Section 3.1) */}
        <div className="xl:col-span-4 rounded-xl bg-[#0E1729] border border-white/[0.08] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-[#008BFF]" />
                <span>ADN del Jugador</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#008BFF]/15 border border-[#008BFF]/30 text-[10px] font-semibold text-[#38BDF8] truncate max-w-[180px]">
                {row.dna.styleTag}
              </span>
            </div>

            <div className="space-y-2">
              {dnaBars.map((bar) => (
                <div key={bar.label}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#CBD5E1]">{bar.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-white">
                      {bar.value}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${bar.value}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
            <span className="text-[#94A3B8]">
              Hold <strong className="font-mono text-white">{row.dna.holdRatePct}%</strong> · Break{' '}
              <strong className="font-mono text-white">{row.dna.breakRatePct}%</strong>
            </span>
            <span className="font-mono tabular-nums text-[#94A3B8]">
              {row.dna.acesPerServiceGame.toFixed(2)} aces/gm
            </span>
          </div>
        </div>

        {/* 3. Physical Load, Sequence & Action */}
        <div className="xl:col-span-3 rounded-xl bg-[#0E1729] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Activity className="w-3.5 h-3.5 text-[#FF6800]" />
                <span>Carga Física (14d)</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                  alertColors[row.physicalLoad.marathonAlert] ?? alertColors.Normal
                }`}
              >
                {row.physicalLoad.marathonAlert}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-[#090E1A] border border-white/[0.05]">
                <div className="text-[10px] text-[#94A3B8]">Fatiga 14d</div>
                <div className="font-mono tabular-nums font-bold text-white text-sm">
                  {row.physicalLoad.fat14dHours.toFixed(1)}h
                </div>
              </div>
              <div className="p-2 rounded-lg bg-[#090E1A] border border-white/[0.05]">
                <div className="text-[10px] text-[#94A3B8]">Recuperación</div>
                <div className="font-mono tabular-nums font-bold text-[#00F5B8] text-sm">
                  {row.physicalLoad.recoveryIndex}%
                </div>
              </div>
            </div>

            <div className="mt-2.5 p-2.5 rounded-lg bg-[#090E1A] border border-white/[0.05]">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#CBFF00]">
                <TrendingUp className="w-3 h-3" />
                <span>{row.sequence.regime.replace('_', ' ')}</span>
              </div>
              <p className="mt-1 text-[11px] text-[#94A3B8] leading-snug">
                {row.sequence.summary}
              </p>
            </div>

            {row.player.hasInjuryFlag && row.player.injuryNote && (
              <div className="mt-2 flex items-start gap-1.5 text-[11px] text-[#FFB84D]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{row.player.injuryNote}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPropsForPlayer(row.player.playerId);
            }}
            className="w-full h-9 rounded-lg bg-[#00F5B8] hover:bg-[#00F5B8]/90 text-[#060912] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Target className="w-3.5 h-3.5" />
            <span>Simular líneas en PlayerProps</span>
          </button>
        </div>
      </div>

      {/* Recent 5 Matches Micro-Log */}
      <div className="mt-3 rounded-xl bg-[#0E1729] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-[#94A3B8] text-[11px] bg-[#090E1A]/50">
                <th className="py-2 px-3 text-left font-medium">Fecha</th>
                <th className="py-2 px-3 text-left font-medium">Torneo</th>
                <th className="py-2 px-3 text-left font-medium">Sup.</th>
                <th className="py-2 px-3 text-left font-medium">Rival</th>
                <th className="py-2 px-3 text-left font-medium">Marcador</th>
                <th className="py-2 px-3 text-right font-medium">{metricDef.shortLabel}</th>
                <th className="py-2 px-3 text-center font-medium">vs Media</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {[...row.rachaU5].reverse().map((m) => (
                <tr key={m.matchId} className="hover:bg-white/[0.03]">
                  <td className="py-1.5 px-3 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                    {m.date}
                  </td>
                  <td className="py-1.5 px-3 text-white whitespace-nowrap">{m.tournamentName}</td>
                  <td className="py-1.5 px-3 text-[#CBD5E1] whitespace-nowrap">{m.surface}</td>
                  <td className="py-1.5 px-3 text-white whitespace-nowrap">
                    {m.opponentName}{' '}
                    <span className="font-mono text-[#64748B]">#{m.opponentRank ?? '—'}</span>
                  </td>
                  <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                    <span className={m.won ? 'text-[#00F5B8]' : 'text-[#FF4D2E]'}>
                      {m.won ? 'G' : 'P'}
                    </span>{' '}
                    <span className="text-[#CBD5E1]">{m.score}</span>
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-white">
                    {m.value.toFixed(1)}
                  </td>
                  <td className="py-1.5 px-3 text-center">
                    <span
                      className={`inline-flex w-5 h-5 rounded items-center justify-center text-[11px] font-bold border ${
                        m.hit
                          ? 'bg-[#00F5B8]/15 text-[#00F5B8] border-[#00F5B8]/30'
                          : 'bg-[#FF4D2E]/15 text-[#FF4D2E] border-[#FF4D2E]/30'
                      }`}
                    >
                      {m.hit ? '✓' : '✗'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
