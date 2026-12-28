import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Info,
  X,
} from 'lucide-react';
import type {
  CompetitiveLoadData,
  IccLevel,
  LoadWindowKey,
} from './competitiveLoadData';
import {
  buildCalendarSlots,
  computeIccDecimal,
  computeLedgerFilterCounts,
  computeLedgerTotals,
  getCompactPlayerName,
  matchPassesLedgerFilter,
  type LoadLedgerFilter,
} from './loadDashboardData';
import { DailyLoadWaveCard } from './DailyLoadWaveCard';

export interface CompetitiveLoadDashboardProps {
  playerName: string;
  data: CompetitiveLoadData;
  windowKey: LoadWindowKey;
  onChangeWindow: (next: LoadWindowKey) => void;
  onClose: () => void;
}

const ICC_RING_COLOR: Record<IccLevel, { stroke: string; glow: string; badge: string }> = {
  BAJA: {
    stroke: '#10B981',
    glow: 'drop-shadow-[0_0_8px_rgba(16,185,129,0.55)]',
    badge: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400',
  },
  MEDIA: {
    stroke: '#0EA5E9',
    glow: 'drop-shadow-[0_0_8px_rgba(14,165,233,0.55)]',
    badge: 'bg-sky-500/15 border-sky-500/40 text-sky-400',
  },
  ALTA: {
    stroke: '#F97316',
    glow: 'drop-shadow-[0_0_8px_rgba(249,115,22,0.6)]',
    badge: 'bg-orange-500/15 border-orange-500/40 text-orange-400',
  },
};

function getRestPillClasses(hours: number | null): string {
  if (hours === null) return 'bg-slate-800/70 border-slate-700/70 text-slate-400';
  if (hours < 36) return 'bg-[#F97316]/15 border-[#F97316]/45 text-[#FB923C]';
  if (hours <= 60) return 'bg-[#10B981]/15 border-[#10B981]/45 text-[#34D399]';
  return 'bg-slate-700/45 border-slate-600/60 text-slate-300';
}

export const CompetitiveLoadDashboard: React.FC<CompetitiveLoadDashboardProps> = ({
  playerName,
  data,
  windowKey,
  onChangeWindow,
  onClose,
}) => {
  const [ledgerFilter, setLedgerFilter] = useState<LoadLedgerFilter>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [isFormulaInfoOpen, setIsFormulaInfoOpen] = useState(false);
  const formulaInfoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedMatchId(null);
    setLedgerFilter('all');
  }, [playerName, windowKey]);

  useEffect(() => {
    if (!isFormulaInfoOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (formulaInfoRef.current && !formulaInfoRef.current.contains(e.target as Node)) {
        setIsFormulaInfoOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFormulaInfoOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isFormulaInfoOpen]);

  const windowDays = windowKey === '14D' ? 14 : 30;
  const iccDecimal = useMemo(() => computeIccDecimal(data), [data]);
  const { dayByMatchId } = useMemo(
    () => buildCalendarSlots(data.windowMatches, windowDays),
    [data.windowMatches, windowDays]
  );
  const filterCounts = useMemo(
    () => computeLedgerFilterCounts(data.windowMatches),
    [data.windowMatches]
  );

  const filteredRows = useMemo(() => {
    return data.windowMatches.filter((m) => matchPassesLedgerFilter(m, ledgerFilter));
  }, [data.windowMatches, ledgerFilter]);

  const isFiltered = ledgerFilter !== 'all';
  const summaryTotals = useMemo(
    () =>
      computeLedgerTotals(filteredRows, {
        courtHours: data.courtHours,
        avgRestHours: data.hasRestSample ? data.avgRestHours : null,
        isUnfiltered: !isFiltered,
      }),
    [filteredRows, data.courtHours, data.avgRestHours, data.hasRestSample, isFiltered]
  );

  const ringMeta = ICC_RING_COLOR[data.iccLevel];
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.min(100, Math.max(0, data.icc)) / 100);

  const gamesPerMatch = data.matchesCount > 0 ? data.gamesPlayed / data.matchesCount : 0;
  const restMultiplier = 48 / Math.max(data.avgRestHours || 48, 18);
  const tbEqGames = data.tiebreaksPlayed * 3;
  const volumePct = Math.min(100, Math.max(4, Math.round((gamesPerMatch / 34) * 100)));
  const tbPct = Math.min(100, Math.max(data.tiebreaksPlayed > 0 ? 10 : 0, Math.round((data.tiebreaksPlayed / 6) * 100)));
  const restBarPct = Math.min(100, Math.max(8, Math.round((Math.min(data.avgRestHours, 96) / 96) * 100)));
  const restIsLow = data.hasRestSample && data.avgRestHours < 36;

  const filterChips: Array<{ id: LoadLedgerFilter; label: string; count: number }> = [
    { id: 'all', label: 'Todos', count: filterCounts.all },
    { id: 'tb', label: 'Con TB', count: filterCounts.tb },
    { id: 'g25', label: '+25g', count: filterCounts.g25 },
    { id: 'rest36', label: 'Desc. <36h', count: filterCounts.rest36 },
  ];

  return (
    <div
      data-testid="competitive-load-dashboard"
      className="lg:col-span-12 flex flex-col min-w-0"
    >
      {/* Header Bar */}
      <div className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-lg bg-[#111B2E] border border-[#1E293B] text-xs font-semibold text-slate-200 hover:border-sky-400/60 hover:text-white transition-all duration-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <div className="min-w-0">
            <h3 className="text-sm sm:text-[15px] font-extrabold tracking-tight text-[#F8FAFC] uppercase leading-tight">
              DASHBOARD DE CARGA COMPETITIVA (ICC)
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 leading-tight truncate">
              Volumen de juego, fricción, recuperación y comparativa con su estrato {data.tour}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            data-testid="dashboard-stratum-pill"
            className="inline-flex items-center h-8 px-3 rounded-full bg-[#111B2E] border border-[#1E293B] text-xs font-semibold text-slate-100 tabular-nums whitespace-nowrap"
          >
            {playerName} · #{data.playerRank} {data.tour} · Estrato: {data.stratum}
          </span>

          <div
            role="group"
            aria-label="Ventana del Dashboard ICC"
            className="inline-flex items-center gap-0.5 rounded-lg bg-[#080F1E] border border-[#1E293B] p-[3px]"
          >
            {(['14D', '30D'] as const).map((w) => {
              const isActive = windowKey === w;
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChangeWindow(w)}
                  className={`h-7 px-3 rounded-md text-xs font-semibold tabular-nums whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-[0_0_14px_rgba(14,165,233,0.45)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Grid: Left (5/12) + Right (7/12) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4">
        {/* LEFT COLUMN: Card 01 + Card 02 */}
        <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
          {/* Card 01 — Desglose del Cálculo ICC */}
          <section
            aria-label="Desglose del cálculo ICC"
            className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl p-4 flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-[13px] font-bold uppercase tracking-wider text-white leading-tight">
                  01 · Desglose del Cálculo ICC ({data.matchesCount} part.)
                </h4>
                <p className="text-[11.5px] text-slate-300 mt-0.5">
                  Índice de Carga Competitiva · {windowKey} (oficiales + exhibiciones)
                </p>
              </div>

              <div ref={formulaInfoRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Explicación de la fórmula ICC"
                  aria-expanded={isFormulaInfoOpen}
                  onClick={() => setIsFormulaInfoOpen((prev) => !prev)}
                  className={`w-7 h-7 rounded-full border inline-flex items-center justify-center transition-all cursor-pointer ring-4 ${
                    isFormulaInfoOpen
                      ? 'bg-sky-500/25 border-sky-400 text-white ring-sky-500/25'
                      : 'bg-[#111B2E] border-sky-400/50 text-sky-300 ring-sky-500/10 hover:border-sky-300 hover:text-white'
                  }`}
                >
                  <Info className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
                </button>

                {isFormulaInfoOpen && (
                  <div
                    role="dialog"
                    aria-label="Explicación de la fórmula del ICC"
                    className="absolute right-0 top-full mt-2 w-[288px] rounded-xl bg-[#0B1220]/98 border border-slate-700/90 shadow-[0_16px_40px_rgba(2,6,23,0.9)] backdrop-blur-md p-3 text-left z-50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold text-[#F8FAFC]">Fórmula del ICC</span>
                      <button
                        type="button"
                        aria-label="Cerrar explicación"
                        onClick={() => setIsFormulaInfoOpen(false)}
                        className="w-5 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug mb-1.5">
                      Cada tiebreak suma <strong className="text-white">+3 games eq.</strong> por su alta exigencia física y mental.
                    </p>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      El descanso mide las <strong className="text-white">horas reales sin jugar</strong> (fin del partido previo → inicio del siguiente). El valor <strong className="text-white">48h</strong> es neutro (1.00x); menos horas elevan la fatiga.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Ring + Live Formula Box */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-3 sm:flex-col sm:gap-1.5 shrink-0">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke="#1E293B"
                      strokeWidth="6"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke={ringMeta.stroke}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className={`transition-all duration-500 ${ringMeta.glow}`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                    <span className="text-lg font-extrabold text-[#F8FAFC] tabular-nums">
                      {data.icc}
                    </span>
                    <span className="text-[10px] text-slate-200 font-semibold tabular-nums mt-0.5">/ 100</span>
                  </div>
                </div>
                <span
                  className={`text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border leading-none ${ringMeta.badge}`}
                >
                  {data.iccLevel}
                </span>
              </div>

              <div className="flex-1 min-w-0 bg-[#162032]/85 border border-slate-600/60 rounded-xl px-2.5 py-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300 mb-1">
                  Fórmula ICC ({windowKey}):
                </div>
                <div className="font-mono text-[10.5px] tracking-tight text-white leading-relaxed tabular-nums whitespace-nowrap overflow-x-auto">
                  <span>
                    ICC = [({data.gamesPlayed}+3×{data.tiebreaksPlayed})/{data.matchesCount}]×(48/{data.avgRestHours})×2.2
                  </span>{' '}
                  <span className="whitespace-nowrap">
                    = <strong className="text-sky-300">{iccDecimal}</strong>
                  </span>
                </div>
                <div className="text-[10px] font-mono text-slate-300 mt-1">
                  [(Games + 3×TB) / Part.] × (48 / DescProm) × 2.2
                </div>
              </div>
            </div>

            {/* 3 Neon Progress Bars */}
            <div className="space-y-2.5">
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[12.5px] mb-1">
                  <span className="text-slate-100 font-medium">Volumen</span>
                  <span className="font-bold text-[#38BDF8] tabular-nums">
                    {gamesPerMatch.toFixed(1)} g/part.
                  </span>
                </div>
                <div className="h-2 bg-[#162032] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8] shadow-[0_0_8px_rgba(14,165,233,0.4)] transition-all duration-300"
                    style={{ width: `${volumePct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 text-[12.5px] mb-1">
                  <span className="text-slate-100 font-medium">
                    Fricción TB{' '}
                    <span className="text-slate-300 text-[11px]">(+{tbEqGames}g eq.)</span>
                  </span>
                  <span className="font-bold text-[#FB923C] tabular-nums">
                    {data.tiebreaksPlayed} TB
                  </span>
                </div>
                <div className="h-2 bg-[#162032] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#FB923C] shadow-[0_0_8px_rgba(249,115,22,0.4)] transition-all duration-300"
                    style={{ width: `${tbPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 text-[12.5px] mb-1">
                  <span className="text-slate-100 font-medium">
                    Descanso sin jugar{' '}
                    <span className="text-slate-300 text-[11px]">
                      ({restMultiplier.toFixed(2)}x)
                    </span>
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      restIsLow ? 'text-[#FB923C]' : 'text-[#34D399]'
                    }`}
                  >
                    {data.avgRestHours}h
                  </span>
                </div>
                <div className="h-2 bg-[#162032] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      restIsLow
                        ? 'bg-gradient-to-r from-[#F97316] to-[#FB923C] shadow-[0_0_8px_rgba(249,115,22,0.4)]'
                        : 'bg-gradient-to-r from-[#10B981] to-[#34D399] shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                    }`}
                    style={{ width: `${restBarPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Footer Summary */}
            <div className="pt-2.5 border-t border-[#1E293B] text-[11.5px] font-medium text-slate-200 tabular-nums leading-tight">
              {data.matchesCount} part. · {data.setsPlayed} sets · {data.gamesPlayed} games ·{' '}
              {data.tiebreaksPlayed} TB · {data.courtHours.toFixed(1)}h juego · {data.offCourtHours.toFixed(1)}h sin jugar
            </div>
          </section>

          {/* Card 02 — Registro Cronológico (replaces vs. Promedio Top 10) */}
          <section
            aria-label="Registro cronológico de partidos"
            data-testid="dashboard-card-ledger"
            className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl overflow-hidden flex flex-col flex-1"
          >
            <div className="px-3.5 py-3 border-b border-[#1E293B] flex flex-col gap-2">
              <h4 className="text-[12.5px] font-bold uppercase tracking-wider text-white leading-tight">
                02 · Registro Cronológico ({data.matchesCount} partidos)
              </h4>

              <div
                role="group"
                aria-label="Filtrar registro cronológico"
                className="flex flex-wrap items-center gap-1.5"
              >
                {filterChips.map((chip) => {
                  const isActive = ledgerFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={isActive}
                      data-testid={`ledger-filter-${chip.id}`}
                      onClick={() => setLedgerFilter(chip.id)}
                      className={`h-6 px-2.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] border-sky-300/70 text-white shadow-[0_0_10px_rgba(14,165,233,0.35)]'
                          : 'bg-[#111B2E] border-[#1E293B] text-slate-200 hover:border-sky-400/55 hover:text-white'
                      }`}
                    >
                      {chip.label} ({chip.count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-300">
                No hay partidos que coincidan con el filtro seleccionado.
              </div>
            ) : (
              <div data-testid="ledger-table-scroll" className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#080F1E] text-[9.5px] font-bold uppercase tracking-wide text-slate-300 border-b border-[#1E293B]">
                      <th className="py-2 pl-3 pr-1.5 whitespace-nowrap">Fecha</th>
                      <th className="py-2 px-1.5 whitespace-nowrap">Rival</th>
                      <th className="py-2 px-1 whitespace-nowrap">Score</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">S</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">G</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">TB</th>
                      <th className="py-2 px-1 text-right whitespace-nowrap">Dur.</th>
                      <th className="py-2 pl-1 pr-3 text-right whitespace-nowrap">Desc.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/65 tabular-nums">
                    {filteredRows.map((m) => {
                      const isHighlighted = selectedMatchId === m.matchId;
                      const dayNum = dayByMatchId[m.matchId];
                      return (
                        <tr
                          key={m.matchId}
                          data-testid={`ledger-row-${m.matchId}`}
                          onClick={() =>
                            setSelectedMatchId((prev) => (prev === m.matchId ? null : m.matchId))
                          }
                          className={`transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-sky-500/18 ring-1 ring-inset ring-sky-400/50'
                              : 'hover:bg-[#111B2E]/80'
                          }`}
                        >
                          <td className="py-2 pl-3 pr-1.5 whitespace-nowrap">
                            <span className="font-bold text-white mr-1">D{dayNum}</span>
                            <span className="text-[10px] text-slate-400">{m.date.slice(5)}</span>
                          </td>
                          <td className="py-2 px-1.5 whitespace-nowrap">
                            <span
                              className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${
                                m.won ? 'bg-emerald-400' : 'bg-rose-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              title={m.opponentName}
                              className="text-white font-medium inline-block max-w-[92px] truncate align-middle"
                            >
                              {getCompactPlayerName(m.opponentName)}
                            </span>
                            {m.isExhibition && (
                              <span
                                title="Partido de exhibición incluido en la carga física acumulada"
                                className="ml-1 inline-flex items-center px-1 py-[1px] rounded bg-purple-500/25 border border-purple-400/55 text-purple-200 font-bold text-[8.5px] uppercase leading-none align-middle"
                              >
                                EXH
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-1 text-slate-200 font-mono text-[10px] whitespace-nowrap">
                            {m.score}
                          </td>
                          <td className="py-2 px-1 text-center text-slate-100 whitespace-nowrap">
                            {m.setsPlayed}
                          </td>
                          <td className="py-2 px-1 text-center font-bold text-white whitespace-nowrap">
                            {m.gamesPlayed}
                          </td>
                          <td className="py-2 px-1 text-center whitespace-nowrap">
                            {m.tiebreaksPlayed > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F97316]/25 border border-[#F97316]/50 text-orange-300 font-bold text-[9.5px] leading-none">
                                {m.tiebreaksPlayed} TB
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-1 text-right text-slate-100 whitespace-nowrap">
                            {(m.durationMinutes / 60).toFixed(1)}h
                          </td>
                          <td className="py-2 pl-1 pr-3 text-right whitespace-nowrap">
                            {m.restHoursBefore !== null ? (
                              <span
                                title="Horas reales sin jugar desde el final del partido anterior"
                                className={`inline-flex items-center px-1.5 py-0.5 rounded-full border text-[10px] font-bold leading-none ${getRestPillClasses(
                                  m.restHoursBefore
                                )}`}
                              >
                                {m.restHoursBefore}h
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-300 font-medium">
                                Inicio
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr
                      data-testid="ledger-total-row"
                      className="bg-[#080F1E] border-t border-slate-700/80 text-[#F8FAFC] font-bold tabular-nums text-[11px]"
                    >
                      <td colSpan={3} className="py-2 pl-3 pr-1.5 whitespace-nowrap">
                        {isFiltered
                          ? `SUBTOTAL (${summaryTotals.count})`
                          : `TOTAL (${summaryTotals.count})`}
                      </td>
                      <td className="py-2 px-1 text-center whitespace-nowrap">
                        {summaryTotals.sets}
                      </td>
                      <td className="py-2 px-1 text-center whitespace-nowrap">
                        {summaryTotals.games}
                      </td>
                      <td className="py-2 px-1 text-center text-[#FB923C] whitespace-nowrap">
                        {summaryTotals.tiebreaks}
                      </td>
                      <td className="py-2 px-1 text-right whitespace-nowrap">
                        {summaryTotals.totalHoursText}
                      </td>
                      <td className="py-2 pl-1 pr-3 text-right whitespace-nowrap">
                        {summaryTotals.avgRestHours !== null
                          ? `${summaryTotals.avgRestHours}h prom.`
                          : '—'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Spacious Full-Height Card 03 (Carga Diaria y Picos TB) */}
        <div className="lg:col-span-7 flex flex-col min-w-0">
          <DailyLoadWaveCard
            windowDays={windowDays}
            windowMatches={data.windowMatches}
            selectedMatchId={selectedMatchId}
            ledgerFilter={ledgerFilter}
            onSelectMatch={setSelectedMatchId}
          />
        </div>
      </div>
    </div>
  );
};
