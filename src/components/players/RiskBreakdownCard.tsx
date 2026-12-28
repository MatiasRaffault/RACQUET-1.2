import React from 'react';
import { AlertTriangle, Fingerprint, Info } from 'lucide-react';
import type { RiskCardFactor, RiskCardFactorKey, RiskCardLevel } from './medicalCardsData';

export interface RiskBreakdownCardProps {
  riskScore: number;
  riskLevel: RiskCardLevel;
  factors: Array<{
    key: RiskCardFactorKey;
    label: string;
    valueText: string;
    percent: number;
  }>;
  dominantFactor: {
    label: string;
    pointsText: string;
  };
  onInspectFactor?: (key: RiskCardFactorKey) => void;
}

const FACTOR_STYLES: Record<
  RiskCardFactorKey,
  { bar: string; text: string }
> = {
  recency: {
    bar: 'bg-gradient-to-r from-red-500 to-rose-400 shadow-[0_0_10px_rgba(239,68,68,0.45)]',
    text: 'text-red-400',
  },
  recurrence: {
    bar: 'bg-gradient-to-r from-amber-500 to-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.4)]',
    text: 'text-amber-400',
  },
  load: {
    bar: 'bg-gradient-to-r from-cyan-500 to-sky-400 shadow-[0_0_10px_rgba(6,182,212,0.4)]',
    text: 'text-sky-400',
  },
  surface: {
    bar: 'bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.4)]',
    text: 'text-emerald-400',
  },
};

function getLevelTheme(riskLevel: RiskCardLevel) {
  if (riskLevel === 'ALTO RIESGO') {
    return {
      ringStroke: '#F87171',
      ringShadow: 'drop-shadow-[0_0_6px_rgba(248,113,113,0.45)]',
      scoreText: 'text-red-400',
      dotBg: 'bg-red-500',
      badge: 'bg-red-500/15 text-red-400 border border-red-500/30',
    };
  }
  if (riskLevel === 'RIESGO MODERADO') {
    return {
      ringStroke: '#FBBF24',
      ringShadow: 'drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]',
      scoreText: 'text-amber-400',
      dotBg: 'bg-amber-500',
      badge: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    };
  }
  return {
    ringStroke: '#34D399',
    ringShadow: 'drop-shadow-[0_0_6px_rgba(52,211,153,0.45)]',
    scoreText: 'text-emerald-400',
    dotBg: 'bg-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
  };
}

export const RiskBreakdownCard: React.FC<RiskBreakdownCardProps> = ({
  riskScore,
  riskLevel,
  factors,
  dominantFactor,
  onInspectFactor,
}) => {
  const clampedScore = Math.max(0, Math.min(100, riskScore));
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedScore / 100);
  const theme = getLevelTheme(riskLevel);

  return (
    <section
      aria-label="Desglose de Riesgo"
      className="bg-[#0B1220]/95 border border-slate-800/90 rounded-2xl p-5 min-h-[340px] h-full flex flex-col justify-between transition-colors hover:border-slate-700/80"
    >
      <div>
        {/* HEADER */}
        <div className="flex items-center gap-2.5 mb-4">
          <svg
            width="28"
            height="28"
            viewBox="0 0 36 36"
            className="shrink-0"
            aria-hidden="true"
          >
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#1E293B"
              strokeWidth="4"
            />
            {clampedScore > 0 && (
              <circle
                cx="18"
                cy="18"
                r={radius}
                fill="none"
                stroke={theme.ringStroke}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 18 18)"
                className={theme.ringShadow}
              />
            )}
          </svg>
          <h3 className="text-[15px] font-semibold text-slate-100 leading-tight">
            Desglose de Riesgo
          </h3>
        </div>

        {/* SCORE ROW */}
        <div className="flex items-center gap-2.5 mb-5 flex-wrap">
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl font-bold tabular-nums leading-none ${theme.scoreText}`}>
              {clampedScore}
            </span>
            <span className="text-sm text-slate-400 tabular-nums">/ 100</span>
          </div>
          <span className={`w-1 h-1 rounded-full shrink-0 ${theme.dotBg}`} aria-hidden="true" />
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md whitespace-nowrap ${theme.badge}`}
          >
            {riskLevel}
          </span>
        </div>

        {/* BARRAS DE FACTORES */}
        <div className={onInspectFactor ? 'space-y-2 flex-1' : 'space-y-3.5 flex-1'}>
          {factors.map((factor) => {
            const st = FACTOR_STYLES[factor.key];
            const safePct = Math.max(0, Math.min(100, factor.percent));
            const isInteractive = Boolean(onInspectFactor);

            const inner = (
              <>
                <div className="flex justify-between items-baseline gap-2 mb-1.5">
                  <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5 min-w-0 truncate">
                    <span className="truncate">{factor.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-xs font-semibold tabular-nums whitespace-nowrap ${st.text}`}>
                      {factor.valueText}
                    </span>
                    {isInteractive && (
                      <span
                        aria-hidden="true"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border border-[#00C8FF]/45 bg-[#0C1D36]/90 text-[#7CE8FF] group-hover:bg-[#00C8FF]/20 group-hover:border-[#00C8FF] group-hover:text-white transition"
                      >
                        <Fingerprint className="w-3 h-3" strokeWidth={2.2} />
                        <Info className="w-2.5 h-2.5" strokeWidth={2.4} />
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2 w-full bg-[#162032] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${st.bar}`}
                    style={{ width: `${safePct}%` }}
                  />
                </div>
              </>
            );

            if (isInteractive) {
              return (
                <button
                  key={factor.key}
                  type="button"
                  onClick={() => onInspectFactor?.(factor.key)}
                  title={`Tocá para ver el cálculo matemático de ${factor.label.replace(/:\s*$/, '')}`}
                  className="group w-full text-left rounded-lg -mx-1.5 px-1.5 py-1 transition hover:bg-white/[0.03] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  {inner}
                </button>
              );
            }

            return <div key={factor.key}>{inner}</div>;
          })}
        </div>
      </div>

      {/* FOOTER CALLOUT */}
      <div className="mt-5 px-3.5 py-2.5 rounded-[10px] bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-[11.5px] leading-snug text-amber-200/90">
          Factor dominante:{' '}
          <span className="font-semibold text-amber-300 tabular-nums">
            {dominantFactor.label} ({dominantFactor.pointsText})
          </span>
        </p>
      </div>
    </section>
  );
};

export type { RiskCardFactor };
