import type {
  BaseSurface,
  ComputedPlayerRow,
  FilterState,
  MetricDefinition,
  PlayerMatchPerspective,
  RapidTour,
} from '../types/rapid';
import { getPeriodLabel } from '../data/metricsGlossary';
import { formatReadableDateEs } from './physicalTelemetry';

// ============================================================================
// 1. CONFIGURABLE THRESHOLDS & BANDS
// ============================================================================

export type PercentileBandId =
  | 'elite'
  | 'very_strong'
  | 'above_avg'
  | 'average'
  | 'below_avg'
  | 'relative_weakness';

export interface PercentileBandConfig {
  id: PercentileBandId;
  min: number;
  max: number;
  label: string;
}

export const PERCENTILE_BANDS: ReadonlyArray<PercentileBandConfig> = [
  { id: 'elite', min: 90, max: 100, label: 'Élite' },
  { id: 'very_strong', min: 75, max: 89, label: 'Muy destacado' },
  { id: 'above_avg', min: 60, max: 74, label: 'Superior a la media' },
  { id: 'average', min: 40, max: 59, label: 'Promedio' },
  { id: 'below_avg', min: 25, max: 39, label: 'Inferior a la media' },
  { id: 'relative_weakness', min: 0, max: 24, label: 'Vulnerabilidad relativa' },
];

export type SampleQualityLevel =
  | 'empty'
  | 'very_limited'
  | 'limited'
  | 'moderate'
  | 'broad'
  | 'very_broad';

export interface SampleQualityBandConfig {
  level: SampleQualityLevel;
  min: number;
  max: number;
  label: string;
  guidance: string;
}

export const SAMPLE_QUALITY_BANDS: ReadonlyArray<SampleQualityBandConfig> = [
  {
    level: 'very_limited',
    min: 1,
    max: 4,
    label: 'Muy limitada',
    guidance: 'La muestra todavía es insuficiente para establecer una tendencia sólida.',
  },
  {
    level: 'limited',
    min: 5,
    max: 9,
    label: 'Limitada',
    guidance: 'Los registros reflejan una ventana corta; conviene interpretarlos con cautela.',
  },
  {
    level: 'moderate',
    min: 10,
    max: 19,
    label: 'Moderada',
    guidance: 'La muestra permite identificar patrones iniciales con respaldo estadístico razonable.',
  },
  {
    level: 'broad',
    min: 20,
    max: 39,
    label: 'Amplia',
    guidance: 'La base de encuentros ofrece una lectura estable del perfil observado.',
  },
  {
    level: 'very_broad',
    min: 40,
    max: Number.POSITIVE_INFINITY,
    label: 'Muy amplia',
    guidance: 'La muestra extensa reduce el peso de partidos aislados en el diagnóstico.',
  },
];

/** Metrics where a lower raw value represents a better competitive outcome. */
export const INVERTED_PERCENTILE_METRICS: ReadonlySet<string> = new Set([
  'doubleFaultsPerMatch',
  'dfPct',
  'doubleFaultsPerSecondServePct',
  'lossRatePct',
]);

// ============================================================================
// 2. OUTPUT TYPES
// ============================================================================

export interface PercentileEntry {
  key: string;
  label: string;
  rawValue: number | null;
  percentile: number | null; // 0..100 (higher = better after inversion)
  bandId: PercentileBandId | null;
  bandLabel: string;
  inverted: boolean;
  samplePoolSize: number;
  isNormalizedRating: boolean;
}

export interface PlayerPercentilesReport {
  tour: RapidTour;
  poolSize: number;
  sufficientPool: boolean;
  entries: Record<string, PercentileEntry>;
}

export interface SampleQualityReport {
  level: SampleQualityLevel;
  label: string;
  validMatches: number;
  observedServiceGames: number;
  observedServicePoints: number;
  guidance: string;
  isSmall: boolean; // < 10
  isVerySmall: boolean; // < 5
}

export interface PlayerStrengthItem {
  id: string;
  metricKey: string;
  title: string;
  evidence: string;
  percentile: number | null;
  bandLabel: string;
  rawValue: number;
}

export interface PlayerWeaknessItem {
  id: string;
  metricKey: string;
  title: string;
  evidence: string;
  implication: string;
  percentile: number | null;
  bandLabel: string;
  rawValue: number;
}

export type ArchetypeId =
  | 'big_server'
  | 'elite_returner'
  | 'all_rounder'
  | 'serve_dominant'
  | 'defensive_specialist'
  | 'clutch_performer'
  | 'consistent_performer'
  | 'high_variance'
  | 'surface_specialist'
  | 'tiebreak_specialist'
  | 'balanced_profile';

export interface ArchetypeTag {
  id: ArchetypeId;
  label: string;
  shortLabel: string;
  reason: string;
}

export interface PlayerArchetypeReport {
  primary: ArchetypeTag;
  secondary: ArchetypeTag[];
  /** True when tactical shot/rally archetypes were intentionally excluded due to missing data. */
  rallyArchetypesAvailable: false;
}

export interface PlayerConsistencyReport {
  metricKey: string;
  metricLabel: string;
  sampleSize: number;
  mean: number;
  median: number;
  stdDev: number;
  cv: number;
  iqr: number;
  p10: number;
  p90: number;
  classification: 'muy_regular' | 'regular' | 'moderada' | 'variable' | 'sin_datos';
  label: string;
  description: string;
}

export interface PlayerTrendReport {
  metricKey: string;
  metricLabel: string;
  direction: 'alza' | 'baja' | 'estable' | 'volatil' | 'sin_datos';
  label: string;
  recentMean: number | null;
  baselineMean: number | null;
  delta: number | null;
  slopePerMatch: number;
  sufficient: boolean;
  description: string;
}

export interface SurfacePerfEntry {
  surface: Extract<BaseSurface, 'Hard' | 'Clay' | 'Grass'>;
  labelEs: string;
  matches: number;
  wins: number;
  winRatePct: number | null;
  holdPct: number | null;
  breakPct: number | null;
  acesPerMatch: number | null;
  doubleFaultsPerMatch: number | null;
  tiebreaksPerMatch: number | null;
  sufficient: boolean;
}

export interface SurfacePerformanceReport {
  activeSurface: FilterState['surface'];
  entries: SurfacePerfEntry[];
  bestSurface: SurfacePerfEntry | null;
  weakestSurface: SurfacePerfEntry | null;
  hasComparativeSignal: boolean;
  activeSurfaceNote: string | null;
}

export interface SetCohortMetricSummary {
  matches: number;
  acesPerSet: number | null;
  firstServeInPct: number | null;
  doubleFaultsPerMatch: number | null;
  winRatePct: number | null;
}

export interface SetPerformanceReport {
  totalFinished: number;
  firstSetWinRatePct: number | null;
  straightSetsWinRatePct: number | null;
  comebackRatePct: number | null;
  comebackCount: number;
  firstSetLossCount: number;
  firstSetWinToMatchWinPct: number | null;
  tiebreakMatchesCount: number;
  tiebreakFrequencyPct: number | null;
  tiebreaksWon: number;
  tiebreaksLost: number;
  tiebreakWinPct: number | null;
  twoSetCohort: SetCohortMetricSummary;
  decidingOrLongCohort: SetCohortMetricSummary;
  serveChangeInLongMatchesPct: number | null;
  hasDecidingSetData: boolean;
  decidingSetMatches: number;
  decidingSetWinRatePct: number | null;
  bo3Count: number;
  bo5Count: number;
  bo3WinRatePct: number | null;
  bo5WinRatePct: number | null;
  notes: string[];
}

export interface RivalTierSplit {
  tierLabel: string;
  matches: number;
  wins: number;
  winRatePct: number | null;
  holdPct: number | null;
  breakPct: number | null;
  sufficient: boolean;
}

export type SummarySegmentTone = 'neutral' | 'strength' | 'weakness' | 'context';

export interface SummarySegment {
  text: string;
  tone: SummarySegmentTone;
  bold?: boolean;
}

export interface DetailedSectionBlock {
  code: '01' | '02' | '03' | '04' | '05';
  title: string;
  bullets: string[];
  paragraphs: string[];
}

export interface DetailedAnalysisReport {
  sections: DetailedSectionBlock[];
  footer: {
    sampleLabel: string;
    surfaceLabel: string;
    validMatchesCount: number;
    updatedDate: string;
    sampleQuality: SampleQualityReport;
    peerPoolSize: number;
    tourLabel: RapidTour;
    methodologyNote: string;
  };
}

export interface PlayerDnaAnalysis {
  percentiles: PlayerPercentilesReport;
  sampleQuality: SampleQualityReport;
  archetype: PlayerArchetypeReport;
  strengths: PlayerStrengthItem[];
  weaknesses: PlayerWeaknessItem[];
  consistency: PlayerConsistencyReport;
  trends: PlayerTrendReport;
  surfacePerf: SurfacePerformanceReport;
  setPerf: SetPerformanceReport;
  rivalSplits: RivalTierSplit[];
  summarySegments: SummarySegment[];
  summaryText: string;
  detailed: DetailedAnalysisReport;
}

// ============================================================================
// 3. FORMATTING & MATH HELPERS
// ============================================================================

function fmtEs(value: number, decimals = 1): string {
  return value.toFixed(decimals).replace('.', ',');
}

function fmtPctEs(value: number, decimals = 1): string {
  return `${fmtEs(value, decimals)}%`;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function getSurfaceLabelEs(surface: FilterState['surface'] | BaseSurface): string {
  switch (surface) {
    case 'Hard':
      return 'dura';
    case 'Clay':
      return 'polvo de ladrillo';
    case 'Grass':
      return 'césped';
    case 'All':
      return 'todas las superficies';
    default:
      return 'superficie mixta';
  }
}

function getSurfaceLabelTitle(surface: FilterState['surface']): string {
  switch (surface) {
    case 'Hard':
      return 'Dura (Hard)';
    case 'Clay':
      return 'Polvo de ladrillo (Clay)';
    case 'Grass':
      return 'Césped (Grass)';
    case 'All':
      return 'Todas las superficies';
  }
}

function getPercentileBand(pct: number | null): PercentileBandConfig | null {
  if (pct === null || !Number.isFinite(pct)) return null;
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    PERCENTILE_BANDS.find((b) => clamped >= b.min && clamped <= b.max) ??
    PERCENTILE_BANDS[PERCENTILE_BANDS.length - 1]
  );
}

function computePercentileRank(
  value: number,
  population: number[],
  inverted: boolean
): number {
  const valid = population.filter((v) => Number.isFinite(v));
  if (valid.length <= 1) return 50;
  let lessCount = 0;
  let equalCount = 0;
  for (const v of valid) {
    if (inverted) {
      if (v > value) lessCount++;
      else if (v === value) equalCount++;
    } else {
      if (v < value) lessCount++;
      else if (v === value) equalCount++;
    }
  }
  const rank = ((lessCount + 0.5 * Math.max(0, equalCount - 1)) / valid.length) * 100;
  return Math.max(0, Math.min(100, Math.round(rank)));
}

function getPlayerMetricValue(row: ComputedPlayerRow, key: string): number | null {
  if (key === 'holdPct') {
    return typeof row.metrics.holdPct === 'number'
      ? row.metrics.holdPct
      : row.dna.sampleSize > 0
      ? row.dna.holdRatePct
      : null;
  }
  if (key === 'breakPct') {
    return typeof row.metrics.breakPct === 'number'
      ? row.metrics.breakPct
      : row.dna.sampleSize > 0
      ? row.dna.breakRatePct
      : null;
  }
  if (key === 'doubleFaultsPerSecondServePct') {
    return row.dna.sampleSize > 0 ? row.dna.doubleFaultsPerSecondServePct : null;
  }
  if (key === 'acesPerServiceGame') {
    return row.dna.sampleSize > 0 ? row.dna.acesPerServiceGame : null;
  }
  if (key === 'tiebreakFrequencyPct') {
    return row.dna.sampleSize > 0 ? row.dna.tiebreakFrequencyPct : null;
  }
  if (key === 'servePower') {
    return row.dna.sampleSize > 0 ? row.dna.servePower : null;
  }
  if (key === 'returnStrength') {
    return row.dna.sampleSize > 0 ? row.dna.returnStrength : null;
  }
  if (key === 'secondServeQuality') {
    return row.dna.sampleSize > 0 ? row.dna.secondServeQuality : null;
  }
  if (key === 'consistency') {
    return row.dna.sampleSize > 0 ? row.dna.consistency : null;
  }
  if (key === 'pressurePerformance') {
    return row.dna.sampleSize > 0 ? row.dna.pressurePerformance : null;
  }
  if (key === 'serveFirstToSecondGap') {
    return row.dna.sampleSize > 0
      ? round1(row.dna.firstServeWonPct - row.dna.secondServeWonPct)
      : null;
  }
  const v = row.metrics[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

interface BoxscoreAgg {
  matches: number;
  wins: number;
  aces: number;
  doubleFaults: number;
  svpt: number;
  firstIn: number;
  firstWon: number;
  secondWon: number;
  svGms: number;
  bpSaved: number;
  bpFaced: number;
  oppSvpt: number;
  oppFirstWon: number;
  oppSecondWon: number;
  oppSvGms: number;
  oppBpSaved: number;
  oppBpFaced: number;
  tiebreaks: number;
  sets: number;
  completeCount: number;
}

function aggregateMatches(matches: PlayerMatchPerspective[]): BoxscoreAgg {
  const agg: BoxscoreAgg = {
    matches: 0,
    wins: 0,
    aces: 0,
    doubleFaults: 0,
    svpt: 0,
    firstIn: 0,
    firstWon: 0,
    secondWon: 0,
    svGms: 0,
    bpSaved: 0,
    bpFaced: 0,
    oppSvpt: 0,
    oppFirstWon: 0,
    oppSecondWon: 0,
    oppSvGms: 0,
    oppBpSaved: 0,
    oppBpFaced: 0,
    tiebreaks: 0,
    sets: 0,
    completeCount: 0,
  };

  for (const m of matches) {
    if (m.status !== 'Finished') continue;
    agg.matches++;
    if (m.won) agg.wins++;
    agg.tiebreaks += m.tiebreaksPlayed ?? 0;
    agg.sets += m.setsPlayed ?? 0;
    if (m.hasCompleteServeStats) {
      agg.completeCount++;
      const ps = m.playerStats;
      const os = m.opponentStats;
      agg.aces += ps.aces ?? 0;
      agg.doubleFaults += ps.doubleFaults ?? 0;
      agg.svpt += ps.servicePoints ?? 0;
      agg.firstIn += ps.firstServesIn ?? 0;
      agg.firstWon += ps.firstServePointsWon ?? 0;
      agg.secondWon += ps.secondServePointsWon ?? 0;
      agg.svGms += ps.serviceGamesObserved ?? ps.serviceGamesDerived ?? 0;
      agg.bpSaved += ps.breakPointsSaved ?? 0;
      agg.bpFaced += ps.breakPointsFaced ?? 0;
      agg.oppSvpt += os.servicePoints ?? 0;
      agg.oppFirstWon += os.firstServePointsWon ?? 0;
      agg.oppSecondWon += os.secondServePointsWon ?? 0;
      agg.oppSvGms += os.serviceGamesObserved ?? os.serviceGamesDerived ?? 0;
      agg.oppBpSaved += os.breakPointsSaved ?? 0;
      agg.oppBpFaced += os.breakPointsFaced ?? 0;
    }
  }
  return agg;
}

function parseTiebreakOutcomes(score: string): { won: number; lost: number } {
  if (!score) return { won: 0, lost: 0 };
  const wonMatches = score.match(/\b7-6(?:\(\d+\))?\b/g);
  const lostMatches = score.match(/\b6-7(?:\(\d+\))?\b/g);
  return {
    won: wonMatches ? wonMatches.length : 0,
    lost: lostMatches ? lostMatches.length : 0,
  };
}

function getFinishedMatches(row: ComputedPlayerRow): PlayerMatchPerspective[] {
  return row.filteredMatches.filter((m) => m.status === 'Finished');
}

function getSmallSampleLead(
  sampleQuality: SampleQualityReport,
  filters?: FilterState
): string {
  if (sampleQuality.validMatches === 0) {
    return 'Sin encuentros oficiales suficientes en esta selección.';
  }
  if (sampleQuality.isVerySmall) {
    return `En sus últimos ${sampleQuality.validMatches} ${
      sampleQuality.validMatches === 1 ? 'encuentro' : 'encuentros'
    }`;
  }
  if (sampleQuality.isSmall) {
    if (filters?.period === 'U5') return 'En sus últimos cinco encuentros';
    return `Dentro de la muestra disponible (${sampleQuality.validMatches} partidos)`;
  }
  return 'En la muestra';
}

// ============================================================================
// 4. CORE ANALYTICAL FUNCTIONS
// ============================================================================

const PERCENTILE_METRIC_SPECS: ReadonlyArray<{
  key: string;
  label: string;
  isNormalizedRating?: boolean;
}> = [
  { key: 'holdPct', label: 'Hold %' },
  { key: 'breakPct', label: 'Break %' },
  { key: 'acesPerMatch', label: 'Aces por partido' },
  { key: 'acesPerServiceGame', label: 'Aces por game de saque' },
  { key: 'acePct', label: 'Ace %' },
  { key: 'doubleFaultsPerMatch', label: 'Dobles faltas por partido' },
  { key: 'dfPct', label: 'DF %' },
  { key: 'doubleFaultsPerSecondServePct', label: 'DF por 2° saque %' },
  { key: 'firstServeInPct', label: '1° servicio adentro %' },
  { key: 'firstServeWonPct1', label: 'Puntos ganados con 1° servicio' },
  { key: 'secondServeWonPct1', label: 'Puntos ganados con 2° servicio' },
  { key: 'spwPct', label: 'Puntos ganados al saque (SPW)' },
  { key: 'rpwPct', label: 'Puntos ganados al resto (RPW)' },
  { key: 'tpwPct', label: 'Puntos totales ganados (TPW)' },
  { key: 'bpSavedPct', label: 'Break points salvados %' },
  { key: 'bpConvertedPct1', label: 'Break points convertidos %' },
  { key: 'bpGeneratedPerReturnGame', label: 'BP generados por game al resto' },
  { key: 'breaksPerMatch', label: 'Quiebres por partido' },
  { key: 'dominanceRatio', label: 'Ratio de Dominancia (DR)' },
  { key: 'tiebreaksPerMatch', label: 'Tiebreaks por partido' },
  { key: 'tiebreakFrequencyPct', label: 'Frecuencia de tiebreaks %' },
  { key: 'totalGamesPerMatch', label: 'Juegos totales por partido' },
  { key: 'winRatePct', label: 'Porcentaje de victorias' },
  { key: 'lossRatePct', label: 'Porcentaje de derrotas' },
  { key: 'winFirstSetPct', label: 'Gana 1° set %' },
  { key: 'winStraightSetsPct', label: 'Victorias en sets corridos %' },
  { key: 'winFromBehindPct', label: 'Remontadas %' },
  // Normalized 0–99 ratings explicitly flagged
  { key: 'servePower', label: 'Índice de potencia al saque (0–99)', isNormalizedRating: true },
  { key: 'returnStrength', label: 'Índice de resto (0–99)', isNormalizedRating: true },
  { key: 'secondServeQuality', label: 'Índice de 2° saque (0–99)', isNormalizedRating: true },
  { key: 'consistency', label: 'Índice de consistencia (0–99)', isNormalizedRating: true },
  { key: 'pressurePerformance', label: 'Índice bajo presión (0–99)', isNormalizedRating: true },
];

export function calculatePlayerPercentiles(
  row: ComputedPlayerRow,
  poolRows: ComputedPlayerRow[]
): PlayerPercentilesReport {
  const peerPool =
    poolRows.filter((r) => r.player.tour === row.player.tour && r.dna.sampleSize > 0).length >= 2
      ? poolRows.filter((r) => r.player.tour === row.player.tour && r.dna.sampleSize > 0)
      : [row];

  const entries: Record<string, PercentileEntry> = {};

  for (const spec of PERCENTILE_METRIC_SPECS) {
    const inverted = INVERTED_PERCENTILE_METRICS.has(spec.key);
    const rawValue = getPlayerMetricValue(row, spec.key);
    const population = peerPool
      .map((p) => getPlayerMetricValue(p, spec.key))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    const percentile =
      rawValue !== null && population.length >= 2
        ? computePercentileRank(rawValue, population, inverted)
        : null;
    const band = getPercentileBand(percentile);

    entries[spec.key] = {
      key: spec.key,
      label: spec.label,
      rawValue: rawValue !== null ? round1(rawValue) : null,
      percentile,
      bandId: band?.id ?? null,
      bandLabel: band?.label ?? 'Sin referencia',
      inverted,
      samplePoolSize: population.length,
      isNormalizedRating: Boolean(spec.isNormalizedRating),
    };
  }

  return {
    tour: row.player.tour,
    poolSize: peerPool.length,
    sufficientPool: peerPool.length >= 6,
    entries,
  };
}

export function calculateSampleQuality(
  validMatches: number,
  observedServicePoints: number,
  observedServiceGames: number
): SampleQualityReport {
  if (validMatches <= 0) {
    return {
      level: 'empty',
      label: 'Sin muestra',
      validMatches: 0,
      observedServiceGames: 0,
      observedServicePoints: 0,
      guidance: 'No hay encuentros oficiales finalizados en la selección actual.',
      isSmall: true,
      isVerySmall: true,
    };
  }

  const band =
    SAMPLE_QUALITY_BANDS.find((b) => validMatches >= b.min && validMatches <= b.max) ??
    SAMPLE_QUALITY_BANDS[SAMPLE_QUALITY_BANDS.length - 1];

  return {
    level: band.level,
    label: band.label,
    validMatches,
    observedServiceGames,
    observedServicePoints,
    guidance: band.guidance,
    isSmall: validMatches < 10,
    isVerySmall: validMatches < 5,
  };
}

export function analyzePlayerConsistency(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition
): PlayerConsistencyReport {
  const ws = row.windowSummary;
  const n = ws.validMetricCount;
  if (n < 2) {
    return {
      metricKey: metricDef.key,
      metricLabel: metricDef.shortLabel,
      sampleSize: n,
      mean: ws.mean,
      median: ws.median,
      stdDev: ws.stdDev,
      cv: ws.cv,
      iqr: round1(ws.p75 - ws.p25),
      p10: ws.p10,
      p90: ws.p90,
      classification: 'sin_datos',
      label: 'Insuficiente',
      description: 'Se necesitan al menos dos partidos válidos para evaluar la dispersión estadística.',
    };
  }

  const iqr = round1(Math.max(0, ws.p75 - ws.p25));
  const cv = Math.max(0, ws.cv);
  const absMean = Math.abs(ws.mean);
  const normalizedCv = absMean < 0.01 ? 0 : cv;

  let classification: PlayerConsistencyReport['classification'] = 'moderada';
  let label = 'Moderada';
  let description = `Muestra una dispersión moderada en ${metricDef.shortLabel.toLowerCase()} (media ${fmtEs(ws.mean)} y mediana ${fmtEs(ws.median)}).`;

  if (metricDef.isBinary) {
    if (ws.mean >= 75 || ws.mean <= 25) {
      classification = 'regular';
      label = 'Regular';
      description = `Presenta un patrón estable en ${metricDef.shortLabel.toLowerCase()} (${fmtPctEs(ws.mean, 0)} en ${n} partidos).`;
    } else {
      classification = 'moderada';
      label = 'Variable';
      description = `Alterna resultados con frecuencia en ${metricDef.shortLabel.toLowerCase()} (${fmtPctEs(ws.mean, 0)} en ${n} partidos).`;
    }
  } else if (normalizedCv <= 0.22) {
    classification = 'muy_regular';
    label = 'Muy regular';
    description = `Su baja dispersión (CV ${fmtEs(normalizedCv, 2)}; IQR ${fmtEs(iqr)}) refleja un rendimiento regular en ${metricDef.shortLabel.toLowerCase()}.`;
  } else if (normalizedCv <= 0.36) {
    classification = 'regular';
    label = 'Regular';
    description = `Mantiene registros estables en ${metricDef.shortLabel.toLowerCase()} (CV ${fmtEs(normalizedCv, 2)}; rango P10–P90 de ${fmtEs(ws.p10)} a ${fmtEs(ws.p90)}).`;
  } else if (normalizedCv > 0.58) {
    classification = 'variable';
    label = 'Alta variabilidad';
    description = `Registra una dispersión elevada en ${metricDef.shortLabel.toLowerCase()} (CV ${fmtEs(normalizedCv, 2)}; rango P10–P90 de ${fmtEs(ws.p10)} a ${fmtEs(ws.p90)}).`;
  }

  return {
    metricKey: metricDef.key,
    metricLabel: metricDef.shortLabel,
    sampleSize: n,
    mean: round1(ws.mean),
    median: round1(ws.median),
    stdDev: round1(ws.stdDev),
    cv: Math.round(normalizedCv * 100) / 100,
    iqr,
    p10: round1(ws.p10),
    p90: round1(ws.p90),
    classification,
    label,
    description,
  };
}

export function analyzePlayerTrends(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition
): PlayerTrendReport {
  const seq = row.sequence;
  const n = seq.recentValues.length;
  if (n < 4) {
    return {
      metricKey: metricDef.key,
      metricLabel: metricDef.shortLabel,
      direction: 'sin_datos',
      label: 'Sin tendencia concluyente',
      recentMean: n > 0 ? round1(row.u5AvgForMetric) : null,
      baselineMean: n > 0 ? round1(row.baselineAvgForMetric) : null,
      delta: null,
      slopePerMatch: 0,
      sufficient: false,
      description: 'La muestra todavía es insuficiente para establecer una tendencia sólida.',
    };
  }

  const delta = round1(row.u5AvgForMetric - row.baselineAvgForMetric);
  let direction: PlayerTrendReport['direction'] = 'estable';
  let label = 'Estable';
  let description = `Sus registros recientes en ${metricDef.shortLabel.toLowerCase()} se mantienen próximos a su media base.`;

  if (seq.direction === 'Improving') {
    direction = 'alza';
    label = 'En alza';
    description = `En el tramo reciente su promedio de ${metricDef.shortLabel.toLowerCase()} (${fmtEs(row.u5AvgForMetric)}) supera su media base (${fmtEs(row.baselineAvgForMetric)}).`;
  } else if (seq.direction === 'Declining') {
    direction = 'baja';
    label = 'En descenso';
    description = `En el tramo reciente su promedio de ${metricDef.shortLabel.toLowerCase()} (${fmtEs(row.u5AvgForMetric)}) se sitúa por debajo de su media base (${fmtEs(row.baselineAvgForMetric)}).`;
  } else if (seq.direction === 'Volatile') {
    direction = 'volatil';
    label = 'Oscilante';
    description = `Alterna picos y caídas en ${metricDef.shortLabel.toLowerCase()} sin una dirección definida dentro de la muestra.`;
  }

  return {
    metricKey: metricDef.key,
    metricLabel: metricDef.shortLabel,
    direction,
    label,
    recentMean: round1(row.u5AvgForMetric),
    baselineMean: round1(row.baselineAvgForMetric),
    delta,
    slopePerMatch: Math.round(seq.slopePerMatch * 100) / 100,
    sufficient: n >= 5,
    description,
  };
}

export function analyzeSurfacePerformance(
  row: ComputedPlayerRow,
  _metricDef: MetricDefinition,
  activeSurface: FilterState['surface']
): SurfacePerformanceReport {
  const surfaces: ReadonlyArray<Extract<BaseSurface, 'Hard' | 'Clay' | 'Grass'>> = [
    'Hard',
    'Clay',
    'Grass',
  ];

  const finishedAll = row.allMatches.filter((m) => m.status === 'Finished');
  const entries: SurfacePerfEntry[] = surfaces.map((surface) => {
    const ms = finishedAll.filter((m) => m.baseSurface === surface);
    const agg = aggregateMatches(ms);
    const breaksConceded = Math.max(0, agg.bpFaced - agg.bpSaved);
    const breaksMade = Math.max(0, agg.oppBpFaced - agg.oppBpSaved);

    return {
      surface,
      labelEs: getSurfaceLabelEs(surface),
      matches: agg.matches,
      wins: agg.wins,
      winRatePct: agg.matches > 0 ? round1((agg.wins / agg.matches) * 100) : null,
      holdPct:
        agg.svGms > 0 ? round1(Math.max(0, Math.min(1, 1 - breaksConceded / agg.svGms)) * 100) : null,
      breakPct:
        agg.oppSvGms > 0 ? round1(Math.max(0, Math.min(1, breaksMade / agg.oppSvGms)) * 100) : null,
      acesPerMatch: agg.completeCount > 0 ? round1(agg.aces / agg.completeCount) : null,
      doubleFaultsPerMatch:
        agg.completeCount > 0 ? round1(agg.doubleFaults / agg.completeCount) : null,
      tiebreaksPerMatch: agg.matches > 0 ? round1(agg.tiebreaks / agg.matches) : null,
      sufficient: agg.matches >= 3,
    };
  });

  const eligible = entries.filter((e) => e.sufficient && e.winRatePct !== null);
  const byWin = [...eligible].sort((a, b) => (b.winRatePct ?? 0) - (a.winRatePct ?? 0));
  const bestSurface = byWin.length >= 2 ? byWin[0] : null;
  const weakestSurface = byWin.length >= 2 ? byWin[byWin.length - 1] : null;
  const hasComparativeSignal =
    Boolean(bestSurface && weakestSurface) &&
    (bestSurface?.winRatePct ?? 0) - (weakestSurface?.winRatePct ?? 0) >= 15;

  let activeSurfaceNote: string | null = null;
  if (activeSurface !== 'All') {
    const activeEntry = entries.find((e) => e.surface === activeSurface);
    if (activeEntry && activeEntry.sufficient && activeEntry.holdPct !== null) {
      activeSurfaceNote = `En ${activeEntry.labelEs} (${activeEntry.matches} partidos), registra ${fmtPctEs(activeEntry.holdPct)} de hold y ${fmtEs(activeEntry.acesPerMatch ?? 0)} aces por encuentro.`;
    } else if (activeEntry && activeEntry.matches > 0) {
      activeSurfaceNote = `En ${activeEntry.labelEs} solo hay ${activeEntry.matches} ${
        activeEntry.matches === 1 ? 'encuentro registrado' : 'encuentros registrados'
      }, insuficiente para generalizar.`;
    }
  } else if (hasComparativeSignal && bestSurface && weakestSurface) {
    activeSurfaceNote = `Rinde mejor en ${bestSurface.labelEs} (${fmtPctEs(bestSurface.winRatePct ?? 0, 0)} victorias en ${bestSurface.matches} part.) que en ${weakestSurface.labelEs} (${fmtPctEs(weakestSurface.winRatePct ?? 0, 0)} en ${weakestSurface.matches} part.).`;
  }

  return {
    activeSurface,
    entries,
    bestSurface,
    weakestSurface,
    hasComparativeSignal,
    activeSurfaceNote,
  };
}

function summarizeSetCohort(matches: PlayerMatchPerspective[]): SetCohortMetricSummary {
  const agg = aggregateMatches(matches);
  return {
    matches: agg.matches,
    acesPerSet: agg.sets > 0 && agg.completeCount > 0 ? round1(agg.aces / agg.sets) : null,
    firstServeInPct: agg.svpt > 0 ? round1((agg.firstIn / agg.svpt) * 100) : null,
    doubleFaultsPerMatch:
      agg.completeCount > 0 ? round1(agg.doubleFaults / agg.completeCount) : null,
    winRatePct: agg.matches > 0 ? round1((agg.wins / agg.matches) * 100) : null,
  };
}

export function analyzeSetPerformance(row: ComputedPlayerRow): SetPerformanceReport {
  const finished = getFinishedMatches(row);
  const totalFinished = finished.length;

  if (totalFinished === 0) {
    return {
      totalFinished: 0,
      firstSetWinRatePct: null,
      straightSetsWinRatePct: null,
      comebackRatePct: null,
      comebackCount: 0,
      firstSetLossCount: 0,
      firstSetWinToMatchWinPct: null,
      tiebreakMatchesCount: 0,
      tiebreakFrequencyPct: null,
      tiebreaksWon: 0,
      tiebreaksLost: 0,
      tiebreakWinPct: null,
      twoSetCohort: summarizeSetCohort([]),
      decidingOrLongCohort: summarizeSetCohort([]),
      serveChangeInLongMatchesPct: null,
      hasDecidingSetData: false,
      decidingSetMatches: 0,
      decidingSetWinRatePct: null,
      bo3Count: 0,
      bo5Count: 0,
      bo3WinRatePct: null,
      bo5WinRatePct: null,
      notes: [],
    };
  }

  let firstSetWins = 0;
  let firstSetWinsAndMatchWins = 0;
  let firstSetLosses = 0;
  let comebacks = 0;
  let straightSetWins = 0;
  let tbMatches = 0;
  let tbWon = 0;
  let tbLost = 0;

  const twoSetMatches: PlayerMatchPerspective[] = [];
  const longMatches: PlayerMatchPerspective[] = [];
  const decidingSetMatches: PlayerMatchPerspective[] = [];
  const bo3Matches: PlayerMatchPerspective[] = [];
  const bo5Matches: PlayerMatchPerspective[] = [];

  for (const m of finished) {
    if (m.wonFirstSet) {
      firstSetWins++;
      if (m.won) firstSetWinsAndMatchWins++;
    } else {
      firstSetLosses++;
      if (m.wonFromBehind) comebacks++;
    }
    if (m.wonStraightSets) straightSetWins++;
    if (m.tiebreaksPlayed > 0) tbMatches++;
    const tbOut = parseTiebreakOutcomes(m.score);
    tbWon += tbOut.won;
    tbLost += tbOut.lost;

    if (m.bestOf === 5) bo5Matches.push(m);
    else bo3Matches.push(m);

    if (m.setsPlayed === 2) twoSetMatches.push(m);
    if ((m.setsPlayed ?? 0) >= 3) longMatches.push(m);
    if ((m.bestOf === 3 && m.setsPlayed === 3) || (m.bestOf === 5 && m.setsPlayed === 5)) {
      decidingSetMatches.push(m);
    }
  }

  const twoSetCohort = summarizeSetCohort(twoSetMatches);
  const decidingOrLongCohort = summarizeSetCohort(longMatches);

  let serveChangeInLongMatchesPct: number | null = null;
  if (
    twoSetCohort.matches >= 3 &&
    decidingOrLongCohort.matches >= 3 &&
    twoSetCohort.acesPerSet !== null &&
    twoSetCohort.acesPerSet > 0 &&
    decidingOrLongCohort.acesPerSet !== null
  ) {
    serveChangeInLongMatchesPct = round1(
      ((decidingOrLongCohort.acesPerSet - twoSetCohort.acesPerSet) / twoSetCohort.acesPerSet) * 100
    );
  }

  const totalParsedTb = tbWon + tbLost;
  const bo3Wins = bo3Matches.filter((m) => m.won).length;
  const bo5Wins = bo5Matches.filter((m) => m.won).length;
  const decidingWins = decidingSetMatches.filter((m) => m.won).length;

  const notes: string[] = [];
  if (firstSetWins >= 3) {
    notes.push(
      `Cuando ganó el primer set (${firstSetWins} veces), cerró el partido en el ${fmtPctEs((firstSetWinsAndMatchWins / firstSetWins) * 100, 0)} de los casos.`
    );
  }
  if (totalParsedTb >= 4) {
    notes.push(
      `Balance en tiebreaks registrados: ${tbWon} ganados y ${tbLost} perdidos (${fmtPctEs((tbWon / totalParsedTb) * 100, 0)}).`
    );
  }
  if (decidingSetMatches.length >= 3) {
    notes.push(
      `En sets decisivos (${decidingSetMatches.length} partidos), registra ${decidingWins} victorias (${fmtPctEs((decidingWins / decidingSetMatches.length) * 100, 0)}).`
    );
  }
  if (serveChangeInLongMatchesPct !== null && Math.abs(serveChangeInLongMatchesPct) >= 12) {
    notes.push(
      serveChangeInLongMatchesPct < 0
        ? `En partidos de tres o más sets su producción de aces por set desciende ${fmtPctEs(Math.abs(serveChangeInLongMatchesPct), 0)} respecto a encuentros de dos sets (no hay desglose oficial set a set).`
        : `En partidos de tres o más sets eleva sus aces por set en ${fmtPctEs(serveChangeInLongMatchesPct, 0)} frente a encuentros de dos sets.`
    );
  }
  if (bo3Matches.length >= 3 && bo5Matches.length >= 2) {
    notes.push(
      `En formato al mejor de tres sets suma ${fmtPctEs((bo3Wins / bo3Matches.length) * 100, 0)} de victorias (${bo3Matches.length} part.) frente a ${fmtPctEs((bo5Wins / bo5Matches.length) * 100, 0)} en partidos a cinco sets (${bo5Matches.length} part.).`
    );
  }

  return {
    totalFinished,
    firstSetWinRatePct: round1((firstSetWins / totalFinished) * 100),
    straightSetsWinRatePct: round1((straightSetWins / totalFinished) * 100),
    comebackRatePct: firstSetLosses > 0 ? round1((comebacks / firstSetLosses) * 100) : null,
    comebackCount: comebacks,
    firstSetLossCount: firstSetLosses,
    firstSetWinToMatchWinPct:
      firstSetWins > 0 ? round1((firstSetWinsAndMatchWins / firstSetWins) * 100) : null,
    tiebreakMatchesCount: tbMatches,
    tiebreakFrequencyPct: round1((tbMatches / totalFinished) * 100),
    tiebreaksWon: tbWon,
    tiebreaksLost: tbLost,
    tiebreakWinPct: totalParsedTb > 0 ? round1((tbWon / totalParsedTb) * 100) : null,
    twoSetCohort,
    decidingOrLongCohort,
    serveChangeInLongMatchesPct,
    hasDecidingSetData: decidingSetMatches.length >= 3,
    decidingSetMatches: decidingSetMatches.length,
    decidingSetWinRatePct:
      decidingSetMatches.length > 0 ? round1((decidingWins / decidingSetMatches.length) * 100) : null,
    bo3Count: bo3Matches.length,
    bo5Count: bo5Matches.length,
    bo3WinRatePct: bo3Matches.length > 0 ? round1((bo3Wins / bo3Matches.length) * 100) : null,
    bo5WinRatePct: bo5Matches.length > 0 ? round1((bo5Wins / bo5Matches.length) * 100) : null,
    notes,
  };
}

function computeRivalTierSplits(row: ComputedPlayerRow): RivalTierSplit[] {
  const finished = getFinishedMatches(row);
  const buckets: Array<{ label: string; test: (rank: number | null) => boolean }> = [
    { label: 'Top 20', test: (r) => r !== null && r <= 20 },
    { label: 'Top 50', test: (r) => r !== null && r <= 50 },
    { label: 'Fuera Top 50', test: (r) => r !== null && r > 50 },
  ];

  return buckets.map((b) => {
    const ms = finished.filter((m) => b.test(m.opponentRank));
    const agg = aggregateMatches(ms);
    const breaksConceded = Math.max(0, agg.bpFaced - agg.bpSaved);
    const breaksMade = Math.max(0, agg.oppBpFaced - agg.oppBpSaved);
    return {
      tierLabel: b.label,
      matches: agg.matches,
      wins: agg.wins,
      winRatePct: agg.matches > 0 ? round1((agg.wins / agg.matches) * 100) : null,
      holdPct:
        agg.svGms > 0 ? round1(Math.max(0, Math.min(1, 1 - breaksConceded / agg.svGms)) * 100) : null,
      breakPct:
        agg.oppSvGms > 0 ? round1(Math.max(0, Math.min(1, breaksMade / agg.oppSvGms)) * 100) : null,
      sufficient: agg.matches >= 3,
    };
  });
}

export function detectPlayerStrengths(
  row: ComputedPlayerRow,
  percentiles: PlayerPercentilesReport,
  _sampleQuality: SampleQualityReport,
  setPerf: SetPerformanceReport
): PlayerStrengthItem[] {
  if (row.dna.sampleSize === 0) return [];
  const p = percentiles.entries;
  const dna = row.dna;
  const candidates: Array<PlayerStrengthItem & { score: number }> = [];

  const holdP = p.holdPct?.percentile ?? null;
  if (holdP !== null && holdP >= 60) {
    candidates.push({
      id: 'hold',
      metricKey: 'holdPct',
      title: 'Conservación del servicio',
      evidence: `Conservó el ${fmtPctEs(dna.holdRatePct)} de sus juegos de servicio (percentil ${holdP} del circuito).`,
      percentile: holdP,
      bandLabel: p.holdPct.bandLabel,
      rawValue: dna.holdRatePct,
      score: holdP + 5,
    });
  }

  const acesPerMatch = row.metrics.acesPerMatch;
  const acesP = p.acesPerMatch?.percentile ?? null;
  if (typeof acesPerMatch === 'number' && acesP !== null && acesP >= 65) {
    candidates.push({
      id: 'aces',
      metricKey: 'acesPerMatch',
      title: 'Producción de aces',
      evidence: `Promedió ${fmtEs(acesPerMatch)} aces por encuentro (${fmtEs(dna.acesPerServiceGame, 2)} por juego de saque).`,
      percentile: acesP,
      bandLabel: p.acesPerMatch.bandLabel,
      rawValue: acesPerMatch,
      score: acesP + 3,
    });
  }

  const firstWonP = p.firstServeWonPct1?.percentile ?? null;
  if (firstWonP !== null && firstWonP >= 65) {
    candidates.push({
      id: 'firstServeWon',
      metricKey: 'firstServeWonPct1',
      title: 'Efectividad con el primer saque',
      evidence: `Ganó el ${fmtPctEs(dna.firstServeWonPct)} de los puntos disputados con su primer servicio.`,
      percentile: firstWonP,
      bandLabel: p.firstServeWonPct1.bandLabel,
      rawValue: dna.firstServeWonPct,
      score: firstWonP + 2,
    });
  }

  const breakP = p.breakPct?.percentile ?? null;
  if (breakP !== null && breakP >= 60) {
    candidates.push({
      id: 'break',
      metricKey: 'breakPct',
      title: 'Capacidad de devolución',
      evidence: `Quebró en el ${fmtPctEs(dna.breakRatePct)} de los juegos al resto (${fmtPctEs(dna.returnPointsWonPct)} de puntos ganados devolviendo).`,
      percentile: breakP,
      bandLabel: p.breakPct.bandLabel,
      rawValue: dna.breakRatePct,
      score: breakP + 4,
    });
  }

  const secondWonP = p.secondServeWonPct1?.percentile ?? null;
  if (secondWonP !== null && secondWonP >= 68) {
    candidates.push({
      id: 'secondServe',
      metricKey: 'secondServeWonPct1',
      title: 'Solidez con el segundo servicio',
      evidence: `Sostuvo el ${fmtPctEs(dna.secondServeWonPct)} de los puntos jugados con su segundo saque.`,
      percentile: secondWonP,
      bandLabel: p.secondServeWonPct1.bandLabel,
      rawValue: dna.secondServeWonPct,
      score: secondWonP,
    });
  }

  const bpSavedP = p.bpSavedPct?.percentile ?? null;
  if (bpSavedP !== null && bpSavedP >= 68) {
    candidates.push({
      id: 'bpSaved',
      metricKey: 'bpSavedPct',
      title: 'Defensa de puntos de quiebre',
      evidence: `Salvó el ${fmtPctEs(dna.bpSavedPct)} de los puntos de quiebre enfrentados.`,
      percentile: bpSavedP,
      bandLabel: p.bpSavedPct.bandLabel,
      rawValue: dna.bpSavedPct,
      score: bpSavedP + 1,
    });
  }

  const dfMatch = row.metrics.doubleFaultsPerMatch;
  const dfP = p.doubleFaultsPerMatch?.percentile ?? null;
  if (typeof dfMatch === 'number' && dfP !== null && dfP >= 75) {
    candidates.push({
      id: 'lowDf',
      metricKey: 'doubleFaultsPerMatch',
      title: 'Control de dobles faltas',
      evidence: `Limitó sus errores directos al saque a ${fmtEs(dfMatch)} dobles faltas por partido.`,
      percentile: dfP,
      bandLabel: p.doubleFaultsPerMatch.bandLabel,
      rawValue: dfMatch,
      score: dfP - 1,
    });
  }

  const consP = p.consistency?.percentile ?? null;
  if (consP !== null && consP >= 75) {
    candidates.push({
      id: 'consistency',
      metricKey: 'consistency',
      title: 'Regularidad estadística',
      evidence: `Mantiene un índice de consistencia normalizado de ${dna.consistency}/99 dentro del circuito.`,
      percentile: consP,
      bandLabel: p.consistency.bandLabel,
      rawValue: dna.consistency,
      score: consP - 2,
    });
  }

  const totalTb = setPerf.tiebreaksWon + setPerf.tiebreaksLost;
  if (totalTb >= 4 && (setPerf.tiebreakWinPct ?? 0) >= 65) {
    candidates.push({
      id: 'tiebreaks',
      metricKey: 'tiebreaksPerMatch',
      title: 'Eficacia en tiebreaks',
      evidence: `Ganó ${setPerf.tiebreaksWon} de ${totalTb} tiebreaks registrados (${fmtPctEs(setPerf.tiebreakWinPct ?? 0, 0)}).`,
      percentile: p.tiebreaksPerMatch?.percentile ?? null,
      bandLabel: 'Muy destacado',
      rawValue: setPerf.tiebreakWinPct ?? 0,
      score: 72,
    });
  }

  // Fallback if peer pool is small or player hovers near median across every metric
  if (candidates.length === 0) {
    const fallbackEntries = [
      {
        id: 'hold',
        metricKey: 'holdPct',
        title: 'Conservación del servicio',
        evidence: `Conservó el ${fmtPctEs(dna.holdRatePct)} de sus juegos de servicio en la muestra.`,
        pct: holdP,
        raw: dna.holdRatePct,
      },
      {
        id: 'break',
        metricKey: 'breakPct',
        title: 'Rendimiento al resto',
        evidence: `Quebró en el ${fmtPctEs(dna.breakRatePct)} de los juegos al resto.`,
        pct: breakP,
        raw: dna.breakRatePct,
      },
    ].sort((a, b) => (b.pct ?? 50) - (a.pct ?? 50));

    return fallbackEntries.slice(0, 2).map((item) => ({
      id: item.id,
      metricKey: item.metricKey,
      title: item.title,
      evidence: item.evidence,
      percentile: item.pct,
      bandLabel: getPercentileBand(item.pct)?.label ?? 'Promedio',
      rawValue: item.raw,
    }));
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 3).map(({ score: _score, ...rest }) => rest);
}

export function detectPlayerWeaknesses(
  row: ComputedPlayerRow,
  percentiles: PlayerPercentilesReport,
  _sampleQuality: SampleQualityReport,
  _setPerf: SetPerformanceReport,
  rivalSplits: RivalTierSplit[]
): PlayerWeaknessItem[] {
  if (row.dna.sampleSize === 0) return [];
  const p = percentiles.entries;
  const dna = row.dna;
  const candidates: Array<PlayerWeaknessItem & { severity: number }> = [];

  const breakP = p.breakPct?.percentile ?? null;
  if (breakP !== null && breakP <= 39) {
    candidates.push({
      id: 'lowBreak',
      metricKey: 'breakPct',
      title: 'Baja generación de quiebres',
      evidence: `Solo quebró en el ${fmtPctEs(dna.breakRatePct)} de los juegos al resto (percentil ${breakP}).`,
      implication: 'Le cuesta desnivelar el marcador cuando no impone su servicio.',
      percentile: breakP,
      bandLabel: p.breakPct.bandLabel,
      rawValue: dna.breakRatePct,
      severity: 100 - breakP + 4,
    });
  }

  const holdP = p.holdPct?.percentile ?? null;
  if (holdP !== null && holdP <= 39) {
    candidates.push({
      id: 'lowHold',
      metricKey: 'holdPct',
      title: 'Fragilidad para sostener el saque',
      evidence: `Conservó el ${fmtPctEs(dna.holdRatePct)} de sus juegos de servicio (percentil ${holdP}).`,
      implication: 'Concede margen al rival para tomar la iniciativa mediante quiebres.',
      percentile: holdP,
      bandLabel: p.holdPct.bandLabel,
      rawValue: dna.holdRatePct,
      severity: 100 - holdP + 5,
    });
  }

  const secondWonP = p.secondServeWonPct1?.percentile ?? null;
  const serveGap = round1(dna.firstServeWonPct - dna.secondServeWonPct);
  if ((secondWonP !== null && secondWonP <= 39) || (serveGap >= 24 && dna.secondServeWonPct < 52)) {
    candidates.push({
      id: 'secondServeDrop',
      metricKey: 'secondServeWonPct1',
      title: 'Caída entre primer y segundo servicio',
      evidence: `Gana ${fmtPctEs(dna.firstServeWonPct)} con el primer saque frente a ${fmtPctEs(dna.secondServeWonPct)} con el segundo (brecha de ${fmtEs(serveGap)} puntos porcentuales).`,
      implication: 'La diferencia entre su primer y segundo servicio representa una vulnerabilidad ante restadores exigentes.',
      percentile: secondWonP,
      bandLabel: secondWonP !== null ? p.secondServeWonPct1.bandLabel : 'Vulnerabilidad relativa',
      rawValue: dna.secondServeWonPct,
      severity: Math.max(65, serveGap * 2.4, secondWonP !== null ? 100 - secondWonP + 3 : 0),
    });
  }

  const dfMatch = row.metrics.doubleFaultsPerMatch;
  const dfP = p.doubleFaultsPerMatch?.percentile ?? null;
  if (typeof dfMatch === 'number' && dfP !== null && dfP <= 30) {
    candidates.push({
      id: 'highDf',
      metricKey: 'doubleFaultsPerMatch',
      title: 'Incidencia de dobles faltas',
      evidence: `Comete ${fmtEs(dfMatch)} dobles faltas por partido (${fmtPctEs(dna.doubleFaultsPerSecondServePct)} por segundo servicio).`,
      implication: 'Los puntos cedidos sin intercambio añaden presión sobre sus juegos de saque.',
      percentile: dfP,
      bandLabel: p.doubleFaultsPerMatch.bandLabel,
      rawValue: dfMatch,
      severity: 100 - dfP + 2,
    });
  }

  const bpSavedP = p.bpSavedPct?.percentile ?? null;
  if (bpSavedP !== null && bpSavedP <= 35) {
    candidates.push({
      id: 'bpSavedLow',
      metricKey: 'bpSavedPct',
      title: 'Conversión rival en break points',
      evidence: `Salvó el ${fmtPctEs(dna.bpSavedPct)} de los puntos de quiebre enfrentados (percentil ${bpSavedP}).`,
      implication: 'Cuando afronta situaciones de quiebre en contra pierde el turno de saque con mayor frecuencia que la media.',
      percentile: bpSavedP,
      bandLabel: p.bpSavedPct.bandLabel,
      rawValue: dna.bpSavedPct,
      severity: 100 - bpSavedP + 1,
    });
  }

  const firstInP = p.firstServeInPct?.percentile ?? null;
  if (firstInP !== null && firstInP <= 30) {
    candidates.push({
      id: 'lowFirstIn',
      metricKey: 'firstServeInPct',
      title: 'Bajo porcentaje de primeros saques dentro',
      evidence: `Acertó el ${fmtPctEs(dna.firstServeInPct)} de sus primeros servicios (percentil ${firstInP}).`,
      implication: 'Una menor precisión inicial incrementa la exposición al segundo servicio.',
      percentile: firstInP,
      bandLabel: p.firstServeInPct.bandLabel,
      rawValue: dna.firstServeInPct,
      severity: 100 - firstInP,
    });
  }

  const top20Split = rivalSplits.find((s) => s.tierLabel === 'Top 20');
  const overallWinPct = row.metrics.winRatePct;
  if (
    top20Split &&
    top20Split.sufficient &&
    top20Split.winRatePct !== null &&
    typeof overallWinPct === 'number' &&
    overallWinPct - top20Split.winRatePct >= 20
  ) {
    candidates.push({
      id: 'top20Drop',
      metricKey: 'winRatePct',
      title: 'Rendimiento frente a rivales del Top 20',
      evidence: `Gana el ${fmtPctEs(top20Split.winRatePct, 0)} de sus duelos ante el Top 20 (${top20Split.matches} partidos), por debajo de su registro global (${fmtPctEs(overallWinPct, 0)}).`,
      implication: 'Ha mostrado mayores dificultades frente a rivales de jerarquía en la muestra analizada.',
      percentile: null,
      bandLabel: 'Contexto competitivo',
      rawValue: top20Split.winRatePct,
      severity: 58,
    });
  }

  candidates.sort((a, b) => b.severity - a.severity);
  return candidates.slice(0, 3).map(({ severity: _severity, ...rest }) => rest);
}

export function identifyPlayerArchetype(
  row: ComputedPlayerRow,
  percentiles: PlayerPercentilesReport,
  _strengths: PlayerStrengthItem[],
  _weaknesses: PlayerWeaknessItem[],
  consistency: PlayerConsistencyReport,
  surfacePerf: SurfacePerformanceReport,
  setPerf: SetPerformanceReport
): PlayerArchetypeReport {
  if (row.dna.sampleSize === 0) {
    return {
      primary: {
        id: 'balanced_profile',
        label: 'Perfil sin datos suficientes',
        shortLabel: 'Sin datos',
        reason: 'No hay encuentros oficiales completos en la ventana filtrada.',
      },
      secondary: [],
      rallyArchetypesAvailable: false,
    };
  }

  const p = percentiles.entries;
  const serveCorePct =
    ((p.holdPct?.percentile ?? 50) +
      (p.firstServeWonPct1?.percentile ?? 50) +
      (p.acesPerMatch?.percentile ?? 50)) /
    3;
  const returnCorePct =
    ((p.breakPct?.percentile ?? 50) + (p.rpwPct?.percentile ?? 50)) / 2;
  const acesPct = p.acesPerMatch?.percentile ?? 50;
  const holdPctile = p.holdPct?.percentile ?? 50;
  const breakPctile = p.breakPct?.percentile ?? 50;
  const bpSavedPctile = p.bpSavedPct?.percentile ?? 50;
  const consPctile = p.consistency?.percentile ?? 50;

  let primary: ArchetypeTag;
  const secondary: ArchetypeTag[] = [];

  if (acesPct >= 85 && (serveCorePct >= 62 || holdPctile >= 45 || row.dna.firstServeWonPct >= 70)) {
    primary = {
      id: 'big_server',
      label: 'Gran sacador',
      shortLabel: 'Gran sacador',
      reason: `Percentil élite en aces (${Math.round(acesPct)}) y fuerte peso del servicio en su juego.`,
    };
  } else if (returnCorePct >= 75 && serveCorePct >= 62) {
    primary = {
      id: 'all_rounder',
      label: 'Jugador completo',
      shortLabel: 'Completo',
      reason: `Saque y devolución se ubican simultáneamente por encima de la media del circuito.`,
    };
  } else if (returnCorePct >= 74 && breakPctile >= 70) {
    primary = {
      id: 'elite_returner',
      label: 'Devolvedor de élite',
      shortLabel: 'Devolvedor',
      reason: `Destaca por su presión al resto (percentil ${Math.round(breakPctile)} en quiebres).`,
    };
  } else if (serveCorePct - returnCorePct >= 22 && (serveCorePct >= 55 || acesPct >= 70)) {
    primary = {
      id: 'serve_dominant',
      label: 'Dependiente del servicio',
      shortLabel: 'Saque dominante',
      reason: `Brecha marcada entre rendimiento al servicio y producción al resto.`,
    };
  } else if (holdPctile >= 60 && breakPctile >= 60) {
    primary = {
      id: 'all_rounder',
      label: 'Jugador completo',
      shortLabel: 'Equilibrado',
      reason: `Rendimiento equilibrado por encima del promedio en saque y devolución.`,
    };
  } else if (bpSavedPctile >= 78 && holdPctile >= 55) {
    primary = {
      id: 'defensive_specialist',
      label: 'Especialista defensivo',
      shortLabel: 'Defensivo',
      reason: `Sostiene sus turnos apoyándose en una defensa eficaz de puntos de quiebre.`,
    };
  } else {
    primary = {
      id: 'balanced_profile',
      label: 'Perfil equilibrado',
      shortLabel: 'Equilibrado',
      reason: `Sin una desproporción extrema entre saque y devolución dentro de la muestra.`,
    };
  }

  // Secondary traits (max 2, strictly grounded in measured metrics — NO rally/shot labels)
  const addSecondary = (tag: ArchetypeTag) => {
    if (secondary.length >= 2) return;
    if (tag.id === primary.id || secondary.some((s) => s.id === tag.id)) return;
    secondary.push(tag);
  };

  if (serveCorePct - returnCorePct >= 25 && primary.id !== 'serve_dominant') {
    addSecondary({
      id: 'serve_dominant',
      label: 'Dependiente del servicio',
      shortLabel: 'Saque',
      reason: 'La producción ofensiva recae principalmente en sus juegos de saque.',
    });
  }

  const totalTb = setPerf.tiebreaksWon + setPerf.tiebreaksLost;
  if (
    (setPerf.tiebreakFrequencyPct ?? 0) >= 45 &&
    setPerf.tiebreakMatchesCount >= 3 &&
    (totalTb < 3 || (setPerf.tiebreakWinPct ?? 0) >= 55)
  ) {
    addSecondary({
      id: 'tiebreak_specialist',
      label: 'Especialista en tiebreaks',
      shortLabel: 'Tiebreaks',
      reason: `Alta frecuencia de tiebreaks (${fmtPctEs(setPerf.tiebreakFrequencyPct ?? 0, 0)} de los partidos).`,
    });
  }

  if (
    bpSavedPctile >= 75 &&
    ((totalTb >= 4 && (setPerf.tiebreakWinPct ?? 0) >= 60) || setPerf.comebackCount >= 2)
  ) {
    addSecondary({
      id: 'clutch_performer',
      label: 'Rendimiento bajo presión',
      shortLabel: 'Clutch',
      reason: `Buen registro salvando break points (${fmtPctEs(row.dna.bpSavedPct)}) y resolviendo momentos cerrados.`,
    });
  }

  if (surfacePerf.hasComparativeSignal && surfacePerf.bestSurface) {
    addSecondary({
      id: 'surface_specialist',
      label: `Especialista en ${surfacePerf.bestSurface.labelEs}`,
      shortLabel: surfacePerf.bestSurface.surface,
      reason: `Rendimiento claramente superior en ${surfacePerf.bestSurface.labelEs} dentro de la base de carrera.`,
    });
  }

  if (consistency.classification === 'muy_regular' || consPctile >= 80) {
    addSecondary({
      id: 'consistent_performer',
      label: 'Jugador regular',
      shortLabel: 'Regular',
      reason: 'Baja dispersión estadística en la muestra filtrada.',
    });
  } else if (consistency.classification === 'variable') {
    addSecondary({
      id: 'high_variance',
      label: 'Alta variabilidad',
      shortLabel: 'Variable',
      reason: 'Dispersión amplia entre sus picos y pisos estadísticos.',
    });
  }

  return {
    primary,
    secondary,
    rallyArchetypesAvailable: false,
  };
}

// ============================================================================
// 5. METRIC-REACTIVE COMPACT SUMMARY (30–55 WORDS, TONE-TAGGED)
// ============================================================================

function seg(text: string, tone: SummarySegmentTone = 'neutral', bold = false): SummarySegment {
  return { text, tone, bold };
}

function countWords(segments: SummarySegment[]): number {
  return segments
    .map((s) => s.text)
    .join('')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function generatePlayerSummary(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition,
  filters: FilterState,
  percentiles: PlayerPercentilesReport,
  sampleQuality: SampleQualityReport,
  archetype: PlayerArchetypeReport,
  strengths: PlayerStrengthItem[],
  weaknesses: PlayerWeaknessItem[],
  consistency: PlayerConsistencyReport,
  surfacePerf: SurfacePerformanceReport,
  setPerf: SetPerformanceReport
): { segments: SummarySegment[]; text: string } {
  if (row.dna.sampleSize === 0 || sampleQuality.validMatches === 0) {
    const emptySegments = [
      seg(
        'No hay suficientes encuentros oficiales con estadísticas completas en esta selección para emitir una lectura confiable del jugador.'
      ),
    ];
    return { segments: emptySegments, text: emptySegments.map((s) => s.text).join('') };
  }

  const dna = row.dna;
  const lead = getSmallSampleLead(sampleQuality, filters);
  const topWeak = weaknesses[0];
  const segments: SummarySegment[] = [];

  const key = metricDef.key;

  // Market / metric-reactive reading (always grounded in real numbers)
  if (key === 'acesPerMatch' || key === 'acePct' || key === 'aceToDfRatio') {
    const acesVal = row.metrics.acesPerMatch;
    const acesPct = percentiles.entries.acesPerMatch?.percentile ?? 50;
    if (acesPct >= 70) {
      segments.push(
        seg('Su mayor fortaleza es el '),
        seg('saque directo', 'strength', true),
        seg(`. ${lead}, promedió `),
        seg(typeof acesVal === 'number' ? fmtEs(acesVal) : fmtEs(dna.acesPerServiceGame, 2), 'strength', true),
        seg(' aces por partido y conservó el '),
        seg(fmtPctEs(dna.holdRatePct), 'strength', true),
        seg(' de sus juegos de servicio')
      );
    } else {
      segments.push(
        seg('Su producción de aces es '),
        seg(acesPct >= 40 ? 'moderada' : 'contenida', acesPct >= 40 ? 'neutral' : 'weakness', true),
        seg(`. ${lead}, registró `),
        seg(typeof acesVal === 'number' ? fmtEs(acesVal) : '0,0', 'neutral', true),
        seg(' aces por encuentro, sosteniendo el '),
        seg(fmtPctEs(dna.holdRatePct), 'strength', true),
        seg(' al servicio')
      );
    }
    if (consistency.classification === 'muy_regular' || consistency.classification === 'regular') {
      segments.push(seg(' con registros '), seg('regulares', 'context', true), seg('.'));
    } else if (consistency.classification === 'variable') {
      segments.push(seg(' con '), seg('variabilidad marcada', 'weakness', true), seg('.'));
    } else {
      segments.push(seg('.'));
    }
  } else if (key === 'doubleFaultsPerMatch' || key === 'dfPct') {
    const dfVal = row.metrics.doubleFaultsPerMatch;
    const dfPct = percentiles.entries.doubleFaultsPerMatch?.percentile ?? 50;
    const isLowError = dfPct >= 65;
    segments.push(
      seg(isLowError ? 'Muestra un control ' : 'Presenta exposición en '),
      seg(isLowError ? 'sólido al saque' : 'dobles faltas', isLowError ? 'strength' : 'weakness', true),
      seg(`. ${lead}, cometió `),
      seg(typeof dfVal === 'number' ? fmtEs(dfVal) : '0,0', isLowError ? 'strength' : 'weakness', true),
      seg(' dobles faltas por partido y ganó el '),
      seg(fmtPctEs(dna.secondServeWonPct), dna.secondServeWonPct < 48 ? 'weakness' : 'neutral', true),
      seg(' con el segundo servicio')
    );
    if (dna.firstServeWonPct - dna.secondServeWonPct >= 24) {
      segments.push(
        seg(', marcando una '),
        seg('brecha frente al primero', 'weakness', true),
        seg('.')
      );
    } else {
      segments.push(seg('.'));
    }
  } else if (
    key === 'breaksPerMatch' ||
    key === 'breakPct' ||
    key === 'bpConvertedPct1' ||
    key === 'bpGeneratedPerReturnGame' ||
    key === 'firstBreakPct' ||
    key === 'rpwPct'
  ) {
    const breaksVal = row.metrics.breaksPerMatch;
    const brkPct = percentiles.entries.breakPct?.percentile ?? 50;
    segments.push(
      seg(brkPct >= 60 ? 'Destaca por su ' : 'Muestra margen en '),
      seg(brkPct >= 60 ? 'capacidad de devolución' : 'generación de quiebres', brkPct >= 60 ? 'strength' : 'weakness', true),
      seg(`. ${lead}, quebró en el `),
      seg(fmtPctEs(dna.breakRatePct), brkPct >= 60 ? 'strength' : 'weakness', true),
      seg(' de los juegos al resto')
    );
    if (typeof breaksVal === 'number') {
      segments.push(
        seg(' ('),
        seg(fmtEs(breaksVal), 'context', true),
        seg(' quiebres/partido)')
      );
    }
    segments.push(
      seg(' y convirtió el '),
      seg(fmtPctEs(dna.bpConvertedPct), 'context', true),
      seg(' de sus oportunidades.')
    );
  } else if (key === 'tiebreaksPerMatch') {
    const tbMatch = row.metrics.tiebreaksPerMatch;
    const tbTotal = setPerf.tiebreaksWon + setPerf.tiebreaksLost;
    segments.push(
      seg('La dinámica de sus sets refleja '),
      seg(
        dna.holdRatePct >= 80 ? 'alta conservación del servicio' : 'paridad competitiva',
        dna.holdRatePct >= 80 ? 'strength' : 'context',
        true
      ),
      seg(`. ${lead}, sostuvo el `),
      seg(fmtPctEs(dna.holdRatePct), 'strength', true),
      seg(' al saque y promedió '),
      seg(typeof tbMatch === 'number' ? fmtEs(tbMatch, 2) : '0,00', 'context', true),
      seg(' tiebreaks por partido')
    );
    if (tbTotal >= 4 && setPerf.tiebreakWinPct !== null) {
      segments.push(
        seg(', ganando el '),
        seg(fmtPctEs(setPerf.tiebreakWinPct, 0), setPerf.tiebreakWinPct >= 55 ? 'strength' : 'weakness', true),
        seg('.')
      );
    } else {
      segments.push(seg('.'));
    }
  } else if (
    key === 'totalGamesPerMatch' ||
    key === 'playerGamesPerMatch' ||
    key === 'firstSetGamesPerMatch' ||
    key === 'totalSetsPerMatch'
  ) {
    const tg = row.metrics.totalGamesPerMatch;
    segments.push(
      seg('Su perfil '),
      seg(archetype.primary.label.toLowerCase(), 'context', true),
      seg(' condiciona la extensión de sus partidos. '),
      seg(`${lead}, sostuvo el `),
      seg(fmtPctEs(dna.holdRatePct), dna.holdRatePct >= 78 ? 'strength' : 'neutral', true),
      seg(' al saque y quebró el '),
      seg(fmtPctEs(dna.breakRatePct), dna.breakRatePct >= 26 ? 'strength' : 'weakness', true),
      seg(' al resto')
    );
    if (typeof tg === 'number') {
      segments.push(
        seg(', promediando '),
        seg(fmtEs(tg), 'context', true),
        seg(' juegos totales.')
      );
    } else {
      segments.push(seg('.'));
    }
  } else {
    // Default Level 1 -> Level 2 -> Level 3/4 reading based on dominant real identity
    const serveStrong = (percentiles.entries.holdPct?.percentile ?? 50) >= 65;
    const returnStrong = (percentiles.entries.breakPct?.percentile ?? 50) >= 65;

    if (archetype.primary.id === 'big_server' || archetype.primary.id === 'serve_dominant' || (serveStrong && !returnStrong)) {
      segments.push(
        seg('Su mayor fortaleza es el '),
        seg('saque', 'strength', true),
        seg(`. ${lead}, ganó el `),
        seg(fmtPctEs(dna.holdRatePct), 'strength', true),
        seg(' de sus juegos de servicio y quebró en el '),
        seg(fmtPctEs(dna.breakRatePct), dna.breakRatePct < 20 ? 'weakness' : 'neutral', true),
        seg(' de los juegos al resto.')
      );
    } else if (archetype.primary.id === 'elite_returner' || (!serveStrong && returnStrong)) {
      segments.push(
        seg('Destaca por su '),
        seg('capacidad de devolución', 'strength', true),
        seg(`. ${lead}, quebró en el `),
        seg(fmtPctEs(dna.breakRatePct), 'strength', true),
        seg(' de los juegos al resto y sostuvo el '),
        seg(fmtPctEs(dna.holdRatePct), dna.holdRatePct < 70 ? 'weakness' : 'neutral', true),
        seg(' al servicio.')
      );
    } else if (archetype.primary.id === 'all_rounder') {
      segments.push(
        seg('Presenta un '),
        seg('rendimiento equilibrado', 'strength', true),
        seg(' entre saque y devolución. '),
        seg(`${lead}, conservó el `),
        seg(fmtPctEs(dna.holdRatePct), 'strength', true),
        seg(' al servicio y quebró el '),
        seg(fmtPctEs(dna.breakRatePct), 'strength', true),
        seg(' al resto.')
      );
    } else {
      segments.push(
        seg('Muestra un perfil '),
        seg('moderado en saque y resto', 'context', true),
        seg(`. ${lead}, conservó el `),
        seg(fmtPctEs(dna.holdRatePct), 'neutral', true),
        seg(' de sus juegos de servicio y quebró en el '),
        seg(fmtPctEs(dna.breakRatePct), 'neutral', true),
        seg(' al resto.')
      );
    }
  }

  // Add one compact contextual or vulnerability clause if word budget allows (30..55 words)
  const wordsNow = countWords(segments);
  const summaryMentionsServeStrength =
    archetype.primary.id === 'big_server' ||
    archetype.primary.id === 'serve_dominant' ||
    (key === 'acesPerMatch' && (percentiles.entries.acesPerMatch?.percentile ?? 50) >= 70);
  const summaryMentionsReturnStrength =
    archetype.primary.id === 'elite_returner' ||
    (key === 'breaksPerMatch' && (percentiles.entries.breakPct?.percentile ?? 50) >= 60);

  // Pick a non-contradictory vulnerability aligned with the summary headline
  const compatibleWeak = weaknesses.find((w) => {
    if (summaryMentionsServeStrength && w.id === 'lowHold') return false;
    if (summaryMentionsReturnStrength && w.id === 'lowBreak') return false;
    return true;
  });

  if (wordsNow <= 42) {
    if (sampleQuality.isVerySmall) {
      segments.push(
        seg(' '),
        seg('Muestra aún breve', 'context', true),
        seg(' para afirmar una tendencia.')
      );
    } else if (
      surfacePerf.activeSurface !== 'All' &&
      surfacePerf.activeSurfaceNote &&
      wordsNow <= 32
    ) {
      const surfEntry = surfacePerf.entries.find((e) => e.surface === surfacePerf.activeSurface);
      if (surfEntry?.sufficient) {
        segments.push(
          seg(' En '),
          seg(surfEntry.labelEs, 'context', true),
          seg(` suma ${surfEntry.matches} partidos registrados.`)
        );
      }
    } else if (
      compatibleWeak &&
      compatibleWeak.id === 'secondServeDrop' &&
      key !== 'doubleFaultsPerMatch'
    ) {
      segments.push(
        seg(' Su '),
        seg('segundo saque', 'weakness', true),
        seg(` (${fmtPctEs(dna.secondServeWonPct)}) marca el principal margen de mejora.`)
      );
    } else if (
      compatibleWeak &&
      (compatibleWeak.id === 'lowBreak' || compatibleWeak.id === 'lowHold') &&
      key !== 'breaksPerMatch'
    ) {
      const alreadyQuoted =
        key !== 'acesPerMatch' &&
        key !== 'doubleFaultsPerMatch' &&
        key !== 'tiebreaksPerMatch';
      segments.push(
        seg(' Su principal vulnerabilidad aparece al '),
        seg(compatibleWeak.id === 'lowBreak' ? 'resto' : 'servicio', 'weakness', true),
        seg(alreadyQuoted ? '.' : ` (${fmtPctEs(compatibleWeak.rawValue)}).`)
      );
    } else if (compatibleWeak && compatibleWeak.id === 'highDf' && key !== 'doubleFaultsPerMatch') {
      segments.push(
        seg(' Comete '),
        seg(`${fmtEs(compatibleWeak.rawValue)} dobles faltas`, 'weakness', true),
        seg(' por encuentro.')
      );
    } else if (strengths[0] && strengths[0].id === 'aces' && key !== 'acesPerMatch') {
      const acesVal = row.metrics.acesPerMatch;
      if (typeof acesVal === 'number') {
        segments.push(
          seg(' Promedia '),
          seg(`${fmtEs(acesVal)} aces`, 'strength', true),
          seg(' por encuentro.')
        );
      }
    } else if (wordsNow < 32 && key === 'acesPerMatch') {
      segments.push(
        seg(' Al resto, quebró en el '),
        seg(fmtPctEs(dna.breakRatePct), dna.breakRatePct < 20 ? 'weakness' : 'context', true),
        seg(' de los juegos.')
      );
    }
  }

  return {
    segments,
    text: segments.map((s) => s.text).join(''),
  };
}

// ============================================================================
// 6. DETAILED 5-SECTION ANALYSIS REPORT
// ============================================================================

export function generateDetailedPlayerAnalysis(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition,
  filters: FilterState,
  percentiles: PlayerPercentilesReport,
  sampleQuality: SampleQualityReport,
  archetype: PlayerArchetypeReport,
  strengths: PlayerStrengthItem[],
  weaknesses: PlayerWeaknessItem[],
  consistency: PlayerConsistencyReport,
  trends: PlayerTrendReport,
  surfacePerf: SurfacePerformanceReport,
  setPerf: SetPerformanceReport,
  rivalSplits: RivalTierSplit[]
): DetailedAnalysisReport {
  const periodInfo = getPeriodLabel(filters.period, sampleQuality.validMatches);
  const dna = row.dna;
  const finished = getFinishedMatches(row);
  const latestDate = finished.length > 0 ? finished[0].date : null;
  const updatedDate = latestDate ? formatReadableDateEs(latestDate, true) : 'Sin registro';

  // 01. IDENTIDAD DE JUEGO
  const identityParagraphs: string[] = [];
  if (dna.sampleSize === 0) {
    identityParagraphs.push(
      'No hay partidos oficiales con estadísticas completas en la muestra seleccionada para definir una identidad de juego.'
    );
  } else {
    const secondaryLabel =
      archetype.secondary.length > 0
        ? ` Rasgos secundarios: ${archetype.secondary.map((s) => s.label).join(' · ')}.`
        : '';
    identityParagraphs.push(
      `Arquetipo principal: ${archetype.primary.label}. ${archetype.primary.reason}${secondaryLabel}`
    );
    identityParagraphs.push(
      `Datos observados (muestra filtrada): ${fmtPctEs(dna.holdRatePct)} de hold, ${fmtPctEs(dna.breakRatePct)} de break y ${fmtPctEs(dna.firstServeInPct)} de primeros servicios adentro. Índices normalizados (escala 0–99, no equivalentes a porcentajes reales): potencia al saque ${dna.servePower}, resto ${dna.returnStrength}, 2° saque ${dna.secondServeQuality}, consistencia ${dna.consistency} y presión ${dna.pressurePerformance}.`
    );
  }

  // 02. PRINCIPALES FORTALEZAS
  const strengthBullets =
    strengths.length > 0
      ? strengths.map((s) => `${s.title}: ${s.evidence}`)
      : ['No se observan fortalezas sobresalientes con respaldo estadístico suficiente en esta ventana.'];

  // 03. VULNERABILIDADES
  const weaknessBullets =
    weaknesses.length > 0
      ? weaknesses.map((w) => `${w.title}: ${w.evidence} ${w.implication}`)
      : [
          sampleQuality.isSmall
            ? 'No se detectan vulnerabilidades marcadas frente al circuito, aunque la muestra es reducida.'
            : 'No se registran vulnerabilidades estructurales por debajo del umbral de riesgo en los indicadores disponibles.',
        ];

  // 04. COMPORTAMIENTO COMPETITIVO
  const competitiveBullets: string[] = [];
  if (surfacePerf.activeSurfaceNote) {
    competitiveBullets.push(`Superficie: ${surfacePerf.activeSurfaceNote}`);
  } else {
    const measuredSurfs = surfacePerf.entries.filter((e) => e.sufficient);
    if (measuredSurfs.length > 0) {
      competitiveBullets.push(
        `Superficie: ${measuredSurfs
          .map((e) => `${e.labelEs} (${fmtPctEs(e.winRatePct ?? 0, 0)} V, ${e.matches} part.)`)
          .join(' · ')}.`
      );
    }
  }
  for (const note of setPerf.notes.slice(0, 3)) {
    competitiveBullets.push(note);
  }
  const top20 = rivalSplits.find((s) => s.tierLabel === 'Top 20');
  const outside50 = rivalSplits.find((s) => s.tierLabel === 'Fuera Top 50');
  if (top20?.sufficient) {
    competitiveBullets.push(
      `Rivales Top 20: ${top20.wins}-${top20.matches - top20.wins} (${fmtPctEs(top20.winRatePct ?? 0, 0)} victorias; hold ${fmtPctEs(top20.holdPct ?? 0)}).`
    );
  }
  if (outside50?.sufficient) {
    competitiveBullets.push(
      `Rivales fuera del Top 50: ${outside50.wins}-${outside50.matches - outside50.wins} (${fmtPctEs(outside50.winRatePct ?? 0, 0)} victorias).`
    );
  }
  if (consistency.sampleSize >= 2) {
    competitiveBullets.push(`Dispersión (${metricDef.shortLabel}): ${consistency.description}`);
  }
  if (trends.sufficient) {
    competitiveBullets.push(`Tendencia reciente (${metricDef.shortLabel}): ${trends.description}`);
  }
  if (competitiveBullets.length === 0) {
    competitiveBullets.push(sampleQuality.guidance);
  }

  // 05. CONCLUSIÓN DEL ANALISTA
  const conclusionParagraphs: string[] = [];
  if (dna.sampleSize === 0) {
    conclusionParagraphs.push(
      'Amplíe el período temporal o la superficie seleccionada para disponer de registros suficientes.'
    );
  } else {
    const mainStrength = strengths[0]?.title.toLowerCase() ?? 'su balance general';
    const mainWeak = weaknesses[0]?.title.toLowerCase() ?? null;
    const baseSentence = mainWeak
      ? `La lectura conjunta ubica a ${row.player.shortName} como un perfil de ${archetype.primary.label.toLowerCase()}, sostenido principalmente por ${mainStrength}, con atención puesta en ${mainWeak}.`
      : `La lectura conjunta ubica a ${row.player.shortName} como un perfil de ${archetype.primary.label.toLowerCase()}, apoyado en ${mainStrength} sin brechas pronunciadas dentro de los indicadores medidos.`;
    conclusionParagraphs.push(baseSentence);
    conclusionParagraphs.push(
      `Métrica activa (${metricDef.shortLabel}): ${
        trends.sufficient
          ? trends.description
          : sampleQuality.guidance
      } Esta evaluación es descriptiva sobre datos históricos observados y no establece relaciones causales ni garantiza resultados futuros.`
    );
  }

  const sections: DetailedSectionBlock[] = [
    {
      code: '01',
      title: 'IDENTIDAD DE JUEGO',
      bullets: [],
      paragraphs: identityParagraphs,
    },
    {
      code: '02',
      title: 'PRINCIPALES FORTALEZAS',
      bullets: strengthBullets,
      paragraphs: [],
    },
    {
      code: '03',
      title: 'VULNERABILIDADES',
      bullets: weaknessBullets,
      paragraphs: [],
    },
    {
      code: '04',
      title: 'COMPORTAMIENTO COMPETITIVO',
      bullets: competitiveBullets,
      paragraphs: [],
    },
    {
      code: '05',
      title: 'CONCLUSIÓN DEL ANALISTA',
      bullets: [],
      paragraphs: conclusionParagraphs,
    },
  ];

  return {
    sections,
    footer: {
      sampleLabel: `${periodInfo.short} (${periodInfo.noun})`,
      surfaceLabel: getSurfaceLabelTitle(filters.surface),
      validMatchesCount: sampleQuality.validMatches,
      updatedDate,
      sampleQuality,
      peerPoolSize: percentiles.poolSize,
      tourLabel: percentiles.tour,
      methodologyNote:
        'Percentiles calculados sobre los jugadores visibles del mismo circuito y filtro activo (bandas: 90–100 Élite, 75–89 Muy destacado, 60–74 Superior, 40–59 Promedio, 25–39 Inferior, 0–24 Vulnerabilidad; invertido para métricas donde menor es mejor). No se asignan estilos tácticos de golpeo ni juegos sin break points porque no existen en el registro oficial.',
    },
  };
}

// ============================================================================
// 7. MAIN DETERMINISTIC ORCHESTRATOR (MEMO-FRIENDLY)
// ============================================================================

export function analyzePlayerDNA(
  row: ComputedPlayerRow,
  poolRows: ComputedPlayerRow[],
  metricDef: MetricDefinition,
  filters: FilterState
): PlayerDnaAnalysis {
  const finished = getFinishedMatches(row);
  const agg = aggregateMatches(finished);
  const sampleQuality = calculateSampleQuality(agg.completeCount, agg.svpt, agg.svGms);
  const percentiles = calculatePlayerPercentiles(row, poolRows);
  const consistency = analyzePlayerConsistency(row, metricDef);
  const trends = analyzePlayerTrends(row, metricDef);
  const surfacePerf = analyzeSurfacePerformance(row, metricDef, filters.surface);
  const setPerf = analyzeSetPerformance(row);
  const rivalSplits = computeRivalTierSplits(row);
  const strengths = detectPlayerStrengths(row, percentiles, sampleQuality, setPerf);
  const weaknesses = detectPlayerWeaknesses(
    row,
    percentiles,
    sampleQuality,
    setPerf,
    rivalSplits
  );
  const archetype = identifyPlayerArchetype(
    row,
    percentiles,
    strengths,
    weaknesses,
    consistency,
    surfacePerf,
    setPerf
  );
  const summary = generatePlayerSummary(
    row,
    metricDef,
    filters,
    percentiles,
    sampleQuality,
    archetype,
    strengths,
    weaknesses,
    consistency,
    surfacePerf,
    setPerf
  );
  const detailed = generateDetailedPlayerAnalysis(
    row,
    metricDef,
    filters,
    percentiles,
    sampleQuality,
    archetype,
    strengths,
    weaknesses,
    consistency,
    trends,
    surfacePerf,
    setPerf,
    rivalSplits
  );

  return {
    percentiles,
    sampleQuality,
    archetype,
    strengths,
    weaknesses,
    consistency,
    trends,
    surfacePerf,
    setPerf,
    rivalSplits,
    summarySegments: summary.segments,
    summaryText: summary.text,
    detailed,
  };
}
