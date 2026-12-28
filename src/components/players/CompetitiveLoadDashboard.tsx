import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Activity,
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
  buildDoubleBarComparisons,
  computeIccDecimal,
  computeLedgerFilterCounts,
  computeLedgerTotals,
  getCompactPlayerName,
  getLastName,
  matchPassesLedgerFilter,
  type CalendarMatchTile,
  type DoubleBarComparisonItem,
  type LoadLedgerFilter,
} from './loadDashboardData';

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

const BAR_TONE_STYLE: Record<DoubleBarComparisonItem['tone'], { bar: string; chip: string }> = {
  sky: {
    bar: 'bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8] shadow-[0_0_8px_rgba(14,165,233,0.35)]',
    chip: 'bg-[#0EA5E9]/15 border-[#0EA5E9]/40 text-[#38BDF8]',
  },
  emerald: {
    bar: 'bg-gradient-to-r from-[#10B981] to-[#34D399] shadow-[0_0_8px_rgba(16,185,129,0.35)]',
    chip: 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]',
  },
  coral: {
    bar: 'bg-gradient-to-r from-[#F97316] to-[#FB923C] shadow-[0_0_8px_rgba(249,115,22,0.38)]',
    chip: 'bg-[#F97316]/15 border-[#F97316]/40 text-[#FB923C]',
  },
};

function getRestPillClasses(hours: number | null): string {
  if (hours === null) return 'bg-slate-800/70 border-slate-700/70 text-slate-400';
  if (hours < 36) return 'bg-[#F97316]/15 border-[#F97316]/45 text-[#FB923C]';
  if (hours <= 60) return 'bg-[#10B981]/15 border-[#10B981]/45 text-[#34D399]';
  return 'bg-slate-700/45 border-slate-600/60 text-slate-300';
}

function getTileAccentClasses(tile: CalendarMatchTile, isSelected: boolean): string {
  if (isSelected) {
    return 'bg-sky-500/20 border-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.45)]';
  }
  if (tile.gamesTone === 'coral') {
    return 'bg-[#F97316]/10 border-[#F97316]/60 hover:bg-[#F97316]/18';
  }
  if (tile.gamesTone === 'sky') {
    return 'bg-[#0EA5E9]/10 border-[#0EA5E9]/55 hover:bg-[#0EA5E9]/18';
  }
  return 'bg-[#111B2E] border-blue-500/45 hover:bg-blue-500/15';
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
  const lastName = useMemo(() => getLastName(playerName), [playerName]);
  const iccDecimal = useMemo(() => computeIccDecimal(data), [data]);
  const doubleBars = useMemo(() => buildDoubleBarComparisons(data), [data]);
  const { slots, tiles, dayByMatchId } = useMemo(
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

  const diffPct =
    data.baseline.icc > 0
      ? Math.round(((data.icc - data.baseline.icc) / data.baseline.icc) * 100)
      : 0;
  const verdictTone = diffPct <= -10 ? 'emerald' : diffPct >= 10 ? 'coral' : 'sky';
  const verdictText =
    diffPct <= -10
      ? `Más fresco que su estrato ${data.stratum}`
      : diffPct >= 10
      ? `Mayor carga que su estrato ${data.stratum}`
      : `Carga en línea con su estrato ${data.stratum}`;
  const verdictClasses =
    verdictTone === 'emerald'
      ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#34D399]'
      : verdictTone === 'coral'
      ? 'bg-[#F97316]/10 border-[#F97316]/30 text-[#FB923C]'
      : 'bg-[#0EA5E9]/10 border-[#0EA5E9]/30 text-[#38BDF8]';

  const filterChips: Array<{ id: LoadLedgerFilter; label: string; count: number }> = [
    { id: 'all', label: 'Todos', count: filterCounts.all },
    { id: 'tb', label: 'Con TB', count: filterCounts.tb },
    { id: 'g25', label: '+25g', count: filterCounts.g25 },
    { id: 'rest36', label: 'Desc. <36h', count: filterCounts.rest36 },
  ];

  // Chunk calendar into rows of 7 days so rest connectors stay crisp within each week
  const weekRows = useMemo(() => {
    const rows: typeof slots[] = [];
    for (let i = 0; i < slots.length; i += 7) {
      rows.push(slots.slice(i, i + 7));
    }
    return rows;
  }, [slots]);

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

          {/* Card 02 — Opción B1: Barras Dobles */}
          <section
            aria-label={`${lastName} vs Promedio ${data.stratum}`}
            data-testid="dashboard-card-b1"
            className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl p-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h4 className="text-[13px] font-bold uppercase tracking-wider text-white leading-tight">
                  02 · {lastName.toUpperCase()} VS. PROMEDIO {data.stratum.toUpperCase()}
                </h4>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-200 shrink-0">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0EA5E9]" aria-hidden="true" />
                    <span>{lastName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#64748B]" aria-hidden="true" />
                    <span>Prom. {data.stratum}</span>
                  </span>
                </div>
              </div>

              {/* 4 Stacked Double-Bar Rows */}
              <div className="space-y-3.5">
                {doubleBars.map((row) => {
                  const toneStyle = BAR_TONE_STYLE[row.tone];
                  return (
                    <div key={row.key} className="flex items-center gap-2.5 min-w-0">
                      <span className="w-20 shrink-0 text-[12.5px] font-semibold text-slate-100 truncate">
                        {row.label}
                      </span>

                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        {/* Player bar */}
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex-1 h-[7px] flex items-center min-w-0">
                            <div
                              className={`h-[7px] rounded-full transition-all duration-300 ${toneStyle.bar}`}
                              style={{ width: `${row.playerPct}%` }}
                            />
                          </div>
                          <span className="w-11 text-right text-xs font-bold text-white tabular-nums shrink-0 leading-none">
                            {row.playerText}
                          </span>
                        </div>
                        {/* Stratum baseline bar */}
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex-1 h-[6px] flex items-center min-w-0">
                            <div
                              className="h-[6px] rounded-full bg-[#64748B]/90 transition-all duration-300"
                              style={{ width: `${row.baselinePct}%` }}
                            />
                          </div>
                          <span className="w-11 text-right text-[11px] font-semibold text-slate-300 tabular-nums shrink-0 leading-none">
                            {row.baselineText}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`min-w-[50px] text-center text-xs font-bold px-2 py-0.5 rounded-md border tabular-nums shrink-0 ${toneStyle.chip}`}
                      >
                        {row.deltaText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Verdict Banner */}
            <div
              className={`mt-4 rounded-xl px-3 py-2 border text-xs font-medium flex items-center gap-2 tabular-nums ${verdictClasses}`}
            >
              {verdictTone === 'emerald' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : verdictTone === 'coral' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                ICC {data.icc} vs {data.baseline.icc} ({diffPct > 0 ? `+${diffPct}` : diffPct}%) ·{' '}
                {verdictText}
              </span>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Card 03 + Card 04 */}
        <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          {/* Card 03 — Calendario de Carga */}
          <section
            aria-label={`Calendario de carga ${windowDays} días`}
            data-testid="dashboard-card-calendar"
            className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl p-4 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[13px] font-bold uppercase tracking-wider text-white leading-tight inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>
                    03 · Calendario de Carga {windowDays}D ({tiles.length} de {windowDays} días)
                  </span>
                </h4>
                <p className="text-[11.5px] text-slate-300 mt-0.5">
                  Distribución temporal de partidos y horas reales sin jugar entre encuentros
                </p>
              </div>

              {selectedMatchId && (
                <button
                  type="button"
                  onClick={() => setSelectedMatchId(null)}
                  className="h-7 px-2.5 rounded-full bg-sky-500/15 border border-sky-400/45 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Limpiar día</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>

            {tiles.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-300">
                No hay partidos disputados en la ventana de {windowKey}.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {weekRows.map((rowSlots, rowIdx) => (
                  <div
                    key={`week-${rowIdx}`}
                    className="grid grid-cols-7 gap-2 items-stretch"
                  >
                    {rowSlots.map((slot) => {
                      const hasMatches = slot.matches.length > 0;
                      if (!hasMatches) {
                        return (
                          <div
                            key={slot.dayNumber}
                            className={`rounded-xl border border-[#1E293B]/80 bg-[#080F1E]/70 px-2 flex flex-col justify-between ${
                              windowDays === 30 ? 'min-h-[46px] py-1' : 'min-h-[62px] py-1.5'
                            }`}
                          >
                            <span className="text-[10.5px] font-semibold text-slate-300 tabular-nums">
                              {slot.label}
                            </span>
                            <span className="text-[10.5px] text-slate-400">—</span>
                          </div>
                        );
                      }

                      return (
                        <div key={slot.dayNumber} className="flex flex-col gap-1 min-w-0">
                          {slot.matches.map((tile) => {
                            const isSelected = selectedMatchId === tile.match.matchId;
                            const passesFilter = matchPassesLedgerFilter(tile.match, ledgerFilter);
                            const isDimmed = isFiltered && !passesFilter;
                            const restH = tile.match.restHoursBefore;

                            return (
                              <button
                                key={tile.match.matchId}
                                type="button"
                                data-testid={`calendar-match-tile-${tile.match.matchId}`}
                                onClick={() =>
                                  setSelectedMatchId((prev) =>
                                    prev === tile.match.matchId ? null : tile.match.matchId
                                  )
                                }
                                title={`${tile.dayLabel} (${tile.match.date}) · vs ${tile.match.opponentName} · ${tile.match.score} · ${tile.match.gamesPlayed}g${restH !== null ? ` · Desc: ${restH}h` : ''}`}
                                className={`w-full rounded-xl border px-1.5 text-left transition-all duration-150 cursor-pointer flex flex-col justify-between min-w-0 ${
                                  windowDays === 30 ? 'min-h-[46px] py-1' : 'min-h-[62px] py-1.5'
                                } ${getTileAccentClasses(tile, isSelected)} ${
                                  isDimmed ? 'opacity-35' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1 leading-none">
                                  <span className="text-[10.5px] font-bold text-slate-200 tabular-nums">
                                    {tile.dayLabel}
                                  </span>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {tile.match.isExhibition && (
                                      <span className="text-[8.5px] font-extrabold uppercase px-1 py-[1px] rounded bg-purple-500/25 border border-purple-400/55 text-purple-200 leading-none">
                                        EXH
                                      </span>
                                    )}
                                    {tile.match.isRetirement ? (
                                      <span className="text-[9px] font-extrabold uppercase px-1 py-[1px] rounded bg-red-500/20 border border-red-500/50 text-red-300 leading-none">
                                        RET
                                      </span>
                                    ) : tile.match.tiebreaksPlayed > 0 ? (
                                      <span className="text-[9px] font-extrabold uppercase px-1 py-[1px] rounded bg-[#F97316]/25 border border-[#F97316]/55 text-orange-300 leading-none">
                                        TB
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="text-[11px] font-bold text-white truncate leading-tight">
                                  {tile.shortOpponent}
                                </div>

                                <div className="flex items-center justify-between gap-1 leading-none">
                                  <span className="text-[11px] font-bold text-sky-300 tabular-nums">
                                    {tile.match.gamesPlayed}g
                                  </span>
                                  {restH !== null && (
                                    <span
                                      className={`text-[9.5px] font-bold px-1 py-[1px] rounded border tabular-nums leading-none ${getRestPillClasses(
                                        restH
                                      )}`}
                                    >
                                      {restH}h
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Compact Calendar Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E293B] text-[11px] text-slate-300">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] border border-blue-400/80 bg-blue-500/25" />
                  &lt;20g
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] border border-[#0EA5E9] bg-[#0EA5E9]/30" />
                  20–26g
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] border border-[#F97316] bg-[#F97316]/30" />
                  ≥27g
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="px-1 rounded text-[9px] font-bold bg-[#F97316]/25 text-orange-300">
                    TB
                  </span>
                  Tiebreak
                </span>
              </div>
              <span className="tabular-nums text-slate-200">Descanso: &lt;36h coral · 36–60h verde · 60h+ neutro</span>
            </div>
          </section>

          {/* Card 04 — Registro Cronológico */}
          <section
            aria-label="Registro cronológico de partidos"
            data-testid="dashboard-card-ledger"
            className="bg-[#0B1220]/95 border border-[#1E293B] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[13px] font-bold uppercase tracking-wider text-white leading-tight">
                04 · Registro Cronológico ({data.matchesCount} partidos)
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
                      className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold tabular-nums whitespace-nowrap border transition-all cursor-pointer ${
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
              <div data-testid="ledger-table-scroll" className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#080F1E] text-[10px] font-bold uppercase tracking-wide text-slate-300 border-b border-[#1E293B]">
                      <th className="py-2 px-2 whitespace-nowrap">Fecha</th>
                      <th className="py-2 px-1.5 whitespace-nowrap">Rival</th>
                      <th className="py-2 px-1.5 whitespace-nowrap">Score</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">Sets</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">Games</th>
                      <th className="py-2 px-1 text-center whitespace-nowrap">TB</th>
                      <th className="py-2 px-1.5 text-right whitespace-nowrap">Duración</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">Descanso Previo</th>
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
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className="font-bold text-white mr-1">D{dayNum}</span>
                            <span className="text-[11px] text-slate-300">{m.date.slice(5)}</span>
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
                              className="text-white font-medium inline-block max-w-[116px] truncate align-middle"
                            >
                              {getCompactPlayerName(m.opponentName)}
                            </span>
                            {m.isExhibition && (
                              <span
                                title="Partido de exhibición incluido en la carga física acumulada"
                                className="ml-1 inline-flex items-center px-1 py-[1px] rounded bg-purple-500/25 border border-purple-400/55 text-purple-200 font-bold text-[9px] uppercase leading-none align-middle"
                              >
                                EXH
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-slate-200 font-mono text-[11px] whitespace-nowrap">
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
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F97316]/25 border border-[#F97316]/50 text-orange-300 font-bold text-[10.5px] leading-none">
                                {m.tiebreaksPlayed} TB
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-1.5 text-right text-slate-100 whitespace-nowrap">
                            {(m.durationMinutes / 60).toFixed(1)}h
                          </td>
                          <td className="py-2 px-2 text-right whitespace-nowrap">
                            {m.restHoursBefore !== null ? (
                              <span
                                title="Horas reales sin jugar desde el final del partido anterior"
                                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold leading-none ${getRestPillClasses(
                                  m.restHoursBefore
                                )}`}
                              >
                                {m.restHoursBefore}h
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-300 font-medium">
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
                      className="bg-[#080F1E] border-t border-slate-700/80 text-[#F8FAFC] font-bold tabular-nums"
                    >
                      <td colSpan={3} className="py-2.5 px-2 whitespace-nowrap">
                        {isFiltered
                          ? `SUBTOTAL FILTRADO (${summaryTotals.count})`
                          : `TOTAL (${summaryTotals.count})`}
                      </td>
                      <td className="py-2.5 px-1 text-center whitespace-nowrap">
                        {summaryTotals.sets}
                      </td>
                      <td className="py-2.5 px-1 text-center whitespace-nowrap">
                        {summaryTotals.games}
                      </td>
                      <td className="py-2.5 px-1 text-center text-[#FB923C] whitespace-nowrap">
                        {summaryTotals.tiebreaks}
                      </td>
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap">
                        {summaryTotals.totalHoursText}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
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
      </div>
    </div>
  );
};
