import type { ComputedPlayerRow, MetricDefinition } from '../types/rapid';
import type { PlayerDnaAnalysis, SurfacePerfEntry } from '../engine/playerDnaAnalysis';
import type { IccLevel } from './players/competitiveLoadData';

export interface CourtZoneData {
  id: 'return' | 'clutch' | 'serve' | 'consistency';
  label: string;
  subtitle: string;
  score: number;
  color: string;
  glowRgba: string;
}

export interface SurfaceGaugeItem {
  surface: 'Hard' | 'Clay' | 'Grass';
  label: string;
  color: string;
  matches: number;
  wins: number;
  winRatePct: number | null;
  holdPct: number | null;
  breakPct: number | null;
}

export interface CompetitiveKpiBox {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  tone: 'emerald' | 'sky' | 'amber' | 'neutral';
  deltaDirection?: 'up' | 'down' | 'flat';
}

export interface LoadBarSummary {
  hours14d: number;
  icc: number;
  iccLevel: IccLevel;
  label: string;
  fillPct: number;
  color: string;
  badgeClass: string;
}

function clampIndex99(raw: number | undefined | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 50;
  return Math.max(0, Math.min(99, Math.round(raw)));
}

export function buildCourtZones(dna: ComputedPlayerRow['dna']): CourtZoneData[] {
  return [
    {
      id: 'return',
      label: 'Resto',
      subtitle: 'Retornos y Devolución',
      score: clampIndex99(dna.returnStrength),
      color: '#F59E0B',
      glowRgba: 'rgba(245,158,11,0.45)',
    },
    {
      id: 'clutch',
      label: 'Clutch',
      subtitle: 'Presión · Puntos Clave',
      score: clampIndex99(dna.pressurePerformance),
      color: '#38BDF8',
      glowRgba: 'rgba(56,189,248,0.45)',
    },
    {
      id: 'serve',
      label: 'Saque',
      subtitle: 'Potencia · 1er Servicio',
      score: clampIndex99(dna.servePower),
      color: '#CBFF00',
      glowRgba: 'rgba(203,255,0,0.45)',
    },
    {
      id: 'consistency',
      label: 'Consistencia',
      subtitle: 'Fondo · Intercambios',
      score: clampIndex99(dna.consistency),
      color: '#00F5B8',
      glowRgba: 'rgba(0,245,184,0.45)',
    },
  ];
}

export function computeHoldBreakShares(
  holdRatePct: number,
  breakRatePct: number
): { holdSharePct: number; breakSharePct: number; holdLabel: string; breakLabel: string } {
  const safeHold = Number.isFinite(holdRatePct) && holdRatePct > 0 ? holdRatePct : 0;
  const safeBreak = Number.isFinite(breakRatePct) && breakRatePct > 0 ? breakRatePct : 0;
  const total = safeHold + safeBreak;
  if (total <= 0) {
    return {
      holdSharePct: 50,
      breakSharePct: 50,
      holdLabel: '0.0%',
      breakLabel: '0.0%',
    };
  }
  const holdSharePct = Math.max(8, Math.min(92, (safeHold / total) * 100));
  return {
    holdSharePct,
    breakSharePct: 100 - holdSharePct,
    holdLabel: `${safeHold.toFixed(1)}%`,
    breakLabel: `${safeBreak.toFixed(1)}%`,
  };
}

export function buildSurfaceGaugeItems(entries: SurfacePerfEntry[]): SurfaceGaugeItem[] {
  const defs: Array<{ surface: 'Hard' | 'Clay' | 'Grass'; label: string; color: string }> = [
    { surface: 'Hard', label: 'Hard', color: '#38BDF8' },
    { surface: 'Clay', label: 'Clay', color: '#F59E0B' },
    { surface: 'Grass', label: 'Grass', color: '#00F5B8' },
  ];
  return defs.map((def) => {
    const match = entries.find((e) => e.surface === def.surface);
    return {
      surface: def.surface,
      label: def.label,
      color: def.color,
      matches: match?.matches ?? 0,
      wins: match?.wins ?? 0,
      winRatePct:
        match && match.winRatePct !== null && Number.isFinite(match.winRatePct)
          ? Math.max(0, Math.min(100, match.winRatePct))
          : null,
      holdPct: match?.holdPct ?? null,
      breakPct: match?.breakPct ?? null,
    };
  });
}

export function buildSummaryTabItems(analysis: PlayerDnaAnalysis): {
  bullets: string[];
  chips: string[];
  verdict: string;
} {
  const sec01 = analysis.detailed.sections.find((s) => s.code === '01');
  const sec05 = analysis.detailed.sections.find((s) => s.code === '05');

  const rawCandidates = [
    ...(sec01?.paragraphs ?? []),
    ...(sec01?.bullets ?? []),
    ...(sec05?.paragraphs ?? []),
    ...(sec05?.bullets ?? []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const unique: string[] = [];
  for (const item of rawCandidates) {
    if (!unique.includes(item)) unique.push(item);
    if (unique.length >= 3) break;
  }
  if (unique.length === 0 && analysis.summaryText.trim()) {
    unique.push(analysis.summaryText.trim());
  }

  const verdictSource =
    sec05?.paragraphs?.[0] ??
    sec05?.bullets?.[0] ??
    sec01?.paragraphs?.[0] ??
    analysis.summaryText;

  const chipPool: string[] = [];
  if (analysis.archetype.primary.shortLabel) {
    chipPool.push(analysis.archetype.primary.shortLabel);
  }
  for (const s of analysis.strengths.slice(0, 2)) {
    const clean = s.title.length > 22 ? s.title.slice(0, 20).trimEnd() + '…' : s.title;
    if (!chipPool.includes(clean)) chipPool.push(clean);
  }
  for (const sec of analysis.archetype.secondary) {
    if (chipPool.length >= 3) break;
    if (!chipPool.includes(sec.shortLabel)) chipPool.push(sec.shortLabel);
  }
  if (chipPool.length < 3 && analysis.setPerf.tiebreakFrequencyPct !== null) {
    const tbChip = `TB ${Math.round(analysis.setPerf.tiebreakFrequencyPct)}%`;
    if (!chipPool.includes(tbChip)) chipPool.push(tbChip);
  }

  return {
    bullets: unique.slice(0, 3),
    chips: chipPool.slice(0, 3),
    verdict: verdictSource.trim(),
  };
}

export function buildStrengthWeaknessPills(analysis: PlayerDnaAnalysis): {
  strengths: Array<{ id: string; text: string; evidence: string }>;
  weaknesses: Array<{ id: string; text: string; evidence: string }>;
} {
  const sec02 = analysis.detailed.sections.find((s) => s.code === '02');
  const sec03 = analysis.detailed.sections.find((s) => s.code === '03');

  const strengths =
    analysis.strengths.length > 0
      ? analysis.strengths.slice(0, 5).map((item) => ({
          id: item.id,
          text:
            item.percentile !== null
              ? `${item.title} (${Math.round(item.percentile)})`
              : item.title,
          evidence: item.evidence,
        }))
      : (sec02?.bullets ?? sec02?.paragraphs ?? []).slice(0, 4).map((line, i) => ({
          id: `s-fallback-${i}`,
          text: line,
          evidence: line,
        }));

  const weaknesses =
    analysis.weaknesses.length > 0
      ? analysis.weaknesses.slice(0, 5).map((item) => ({
          id: item.id,
          text:
            item.percentile !== null
              ? `${item.title} (${Math.round(item.percentile)})`
              : item.title,
          evidence: item.evidence || item.implication,
        }))
      : (sec03?.bullets ?? sec03?.paragraphs ?? []).slice(0, 4).map((line, i) => ({
          id: `w-fallback-${i}`,
          text: line,
          evidence: line,
        }));

  return { strengths, weaknesses };
}

export function buildCompetitiveKpis(
  analysis: PlayerDnaAnalysis,
  metricDef: MetricDefinition
): CompetitiveKpiBox[] {
  const { setPerf, rivalSplits, consistency, trends } = analysis;

  // 1. Cierre tras 1er Set
  const closeVal =
    setPerf.firstSetWinToMatchWinPct !== null
      ? `${Math.round(setPerf.firstSetWinToMatchWinPct)}%`
      : 'S/D';
  const closeTone =
    setPerf.firstSetWinToMatchWinPct === null
      ? 'neutral'
      : setPerf.firstSetWinToMatchWinPct >= 75
      ? 'emerald'
      : setPerf.firstSetWinToMatchWinPct >= 60
      ? 'sky'
      : 'amber';

  // 2. Sets Decisivos
  const decVal =
    setPerf.decidingSetWinRatePct !== null
      ? `${Math.round(setPerf.decidingSetWinRatePct)}%`
      : 'S/D';
  const decWins =
    setPerf.decidingSetWinRatePct !== null
      ? Math.round((setPerf.decidingSetWinRatePct / 100) * setPerf.decidingSetMatches)
      : 0;
  const decSub =
    setPerf.decidingSetMatches > 0
      ? `${decWins}/${setPerf.decidingSetMatches} ganados`
      : 'Sin muestra larga';
  const decTone =
    setPerf.decidingSetWinRatePct === null
      ? 'neutral'
      : setPerf.decidingSetWinRatePct >= 60
      ? 'emerald'
      : setPerf.decidingSetWinRatePct >= 48
      ? 'sky'
      : 'amber';

  // 3. Récord vs. Top 20 (match any tier split covering Top 10 / Top 20)
  const top20Split =
    rivalSplits.find((r) => /top\s*20/i.test(r.tierLabel)) ??
    rivalSplits.find((r) => /top\s*10/i.test(r.tierLabel)) ??
    rivalSplits.find((r) => r.matches > 0) ??
    null;
  const top20Losses = top20Split ? Math.max(0, top20Split.matches - top20Split.wins) : 0;
  const top20Val = top20Split && top20Split.matches > 0 ? `${top20Split.wins}-${top20Losses}` : 'S/D';
  const top20Sub = top20Split
    ? `${top20Split.tierLabel}${top20Split.winRatePct !== null ? ` · ${Math.round(top20Split.winRatePct)}%` : ''}`
    : 'Sin cruces registrados';
  const top20Tone =
    !top20Split || top20Split.winRatePct === null
      ? 'neutral'
      : top20Split.winRatePct >= 55
      ? 'emerald'
      : top20Split.winRatePct >= 40
      ? 'sky'
      : 'amber';

  // 4. Dispersión / Tendencia reciente de la métrica activa
  const trendLabel = trends.sufficient ? trends.label : consistency.label || 'Estable';
  const deltaStr =
    trends.delta !== null && Number.isFinite(trends.delta)
      ? `${trends.delta >= 0 ? '+' : ''}${trends.delta.toFixed(1)}`
      : null;
  const stdStr =
    consistency.sampleSize > 0 && Number.isFinite(consistency.stdDev)
      ? `σ ${consistency.stdDev.toFixed(1)} ${metricDef.shortLabel}`
      : consistency.label;
  const trendDir: 'up' | 'down' | 'flat' =
    trends.direction === 'alza'
      ? 'up'
      : trends.direction === 'baja'
      ? 'down'
      : 'flat';
  const trendTone =
    trends.direction === 'alza'
      ? 'emerald'
      : trends.direction === 'baja'
      ? 'amber'
      : 'sky';

  return [
    {
      id: 'first-set-close',
      label: 'Cierre tras 1er Set',
      value: closeVal,
      sublabel:
        setPerf.totalFinished > 0
          ? `Base ${setPerf.totalFinished} partidos`
          : 'Sin partidos cerrados',
      tone: closeTone,
      deltaDirection:
        setPerf.firstSetWinToMatchWinPct !== null && setPerf.firstSetWinToMatchWinPct >= 70
          ? 'up'
          : 'flat',
    },
    {
      id: 'deciding-sets',
      label: 'Sets Decisivos',
      value: decVal,
      sublabel: decSub,
      tone: decTone,
      deltaDirection:
        setPerf.decidingSetWinRatePct !== null && setPerf.decidingSetWinRatePct >= 55
          ? 'up'
          : setPerf.decidingSetWinRatePct !== null && setPerf.decidingSetWinRatePct < 45
          ? 'down'
          : 'flat',
    },
    {
      id: 'vs-top20',
      label: 'Récord vs. Top 20',
      value: top20Val,
      sublabel: top20Sub,
      tone: top20Tone,
      deltaDirection:
        top20Split?.winRatePct !== null && top20Split?.winRatePct !== undefined
          ? top20Split.winRatePct >= 50
            ? 'up'
            : 'down'
          : 'flat',
    },
    {
      id: 'trend-dispersion',
      label: 'Tendencia & Dispersión',
      value: trendLabel,
      sublabel: deltaStr ? `${deltaStr} Δ · ${stdStr}` : stdStr,
      tone: trendTone,
      deltaDirection: trendDir,
    },
  ];
}

export function buildLoadBarSummary(
  hours14d: number,
  icc: number,
  iccLevel: IccLevel
): LoadBarSummary {
  const safeHours = Number.isFinite(hours14d) && hours14d >= 0 ? hours14d : 0;
  const safeIcc = Number.isFinite(icc) ? Math.max(0, Math.min(100, Math.round(icc))) : 0;
  const fillPct = Math.max(6, Math.min(100, (safeHours / 14) * 100));

  switch (iccLevel) {
    case 'CRÍTICA':
      return {
        hours14d: safeHours,
        icc: safeIcc,
        iccLevel,
        label: 'Crítica',
        fillPct,
        color: '#F43F5E',
        badgeClass: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
      };
    case 'ALTA':
      return {
        hours14d: safeHours,
        icc: safeIcc,
        iccLevel,
        label: 'Alta',
        fillPct,
        color: '#F59E0B',
        badgeClass: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
      };
    case 'MEDIA':
      return {
        hours14d: safeHours,
        icc: safeIcc,
        iccLevel,
        label: 'Moderada',
        fillPct,
        color: '#38BDF8',
        badgeClass: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
      };
    default:
      return {
        hours14d: safeHours,
        icc: safeIcc,
        iccLevel: 'BAJA',
        label: 'Óptima',
        fillPct,
        color: '#00F5B8',
        badgeClass: 'bg-[#00F5B8]/12 border-[#00F5B8]/30 text-[#00F5B8]',
      };
  }
}

export function describeSemiGaugeArc(
  cx: number,
  cy: number,
  r: number,
  pct: number
): string {
  const clamped = Math.max(0, Math.min(100, pct));
  const sweepDeg = (clamped / 100) * 180;
  const startRad = Math.PI; // 180° (left)
  const endRad = Math.PI + (sweepDeg * Math.PI) / 180;
  const sx = cx + r * Math.cos(startRad);
  const sy = cy + r * Math.sin(startRad);
  const ex = cx + r * Math.cos(endRad);
  const ey = cy + r * Math.sin(endRad);
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 0 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}
