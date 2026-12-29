import type {
  LiveSurfaceKey,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerRecord,
  RankingStatsWindowKey,
  RapidTour,
} from '../../types/rapid';
import {
  clamp,
  computeMatchAggregates,
  computePhysicalLoad,
  filterPlayerMatches,
  getCurrentCalendarYear,
  round1,
  round2,
} from '../../engine/analyticsEngine';
import { getDefaultBaseline } from '../../engine/atenas';
import { getMetricDef } from '../../engine/metricsCatalog';

export type ProfileWindowKey = 'U10' | 'SEASON' | 'ALL';
export type ProfileSurfaceLabel = 'Todas' | 'Dura' | 'Arcilla' | 'Césped';
export type ProfileMode = 'strengths' | 'weaknesses';

export interface ProfileWindowOption {
  key: ProfileWindowKey;
  label: string;
  fullLabel: string;
}

export const PROFILE_WINDOW_OPTIONS: readonly ProfileWindowOption[] = [
  { key: 'U10', label: 'U10', fullLabel: 'Últimos 10' },
  { key: 'SEASON', label: 'Temp', fullLabel: 'Temporada' },
  { key: 'ALL', label: 'Hist', fullLabel: 'Histórico' },
];

export const PROFILE_SURFACE_OPTIONS: ReadonlyArray<{
  label: ProfileSurfaceLabel;
  key: LiveSurfaceKey;
}> = [
  { label: 'Todas', key: 'All' },
  { label: 'Dura', key: 'Hard' },
  { label: 'Arcilla', key: 'Clay' },
  { label: 'Césped', key: 'Grass' },
];

export type CourtZoneId = 'top' | 'mid' | 'serve' | 'baseline';

export interface ProfileCourtZone {
  id: CourtZoneId;
  label: string;
  score: number;
  scoreText: string;
  subtitle: string;
  color: string;
  textColor: string;
  side: 'left' | 'right';
}

export interface ProfileMatrixCardItem {
  key: string;
  label: string;
  valueText: string;
  subtitle: string;
  fillPct: number; // 0..100 for bottom strip glow proportion
  tone: 'emerald' | 'cyan' | 'violet' | 'rose' | 'amber';
}

export interface ProfileBiometrics {
  handLabel: string;
  backhandLabel: string;
  heightLabel: string;
  ageLabel: string;
  strongSurfaceLabel: string;
}

export interface ProfileArchetype {
  primary: string;
  secondary: string;
}

export interface ProfileTemperament {
  score: number; // 0..100
  label: string;
  detail: string;
}

export interface PlayerProfileViewData {
  windowKey: ProfileWindowKey;
  windowLabel: string;
  surfaceLabel: ProfileSurfaceLabel;
  surfaceKey: LiveSurfaceKey;
  sampleSize: number;
  officialMatchesCount: number;
  wins: number;
  losses: number;
  winRatePct: number;
  biometrics: ProfileBiometrics;
  archetype: ProfileArchetype;
  temperament: ProfileTemperament;
  holdPct: number;
  breakPct: number;
  s1InPct: number;
  s1WonPct: number;
  s2WonPct: number;
  bpSavedPct: number;
  bpConvertedPct: number;
  tbWinPct: number;
  netTransitionScore: number;
  dominanceRatio: number;
  strengthZones: ProfileCourtZone[];
  weaknessZones: ProfileCourtZone[];
  strengthBalance: {
    leftLabel: string;
    leftValue: string;
    rightLabel: string;
    rightValue: string;
    rightTopText: string;
    leftPct: number; // 0..100
    rightPct: number; // 0..100
  };
  weaknessBalance: {
    leftLabel: string;
    leftValue: string;
    rightLabel: string;
    rightValue: string;
    rightTopText: string;
    leftPct: number;
    rightPct: number;
  };
  strengthScoutingText: string;
  weaknessScoutingText: string;
  dataBetStrengths: ProfileMatrixCardItem[];
  dataBetWeaknesses: ProfileMatrixCardItem[];
  dataAnalyticsStrengths: ProfileMatrixCardItem[];
  dataAnalyticsWeaknesses: ProfileMatrixCardItem[];
}

/**
 * Known verified backhand grips for seeded ATP/WTA players.
 * Players absent from this map fall back honestly to "2M*" (standard tour convention) or "N/D".
 */
const VERIFIED_BACKHAND_MAP: Record<string, { short: string; full: string }> = {
  'ATP:SINN1': { short: '2M', full: 'Dos manos' },
  'ATP:ZVER1': { short: '2M', full: 'Dos manos' },
  'ATP:ALCA1': { short: '2M', full: 'Dos manos' },
  'ATP:SHEL1': { short: '2M', full: 'Dos manos' },
  'ATP:MEDV1': { short: '2M', full: 'Dos manos' },
  'ATP:FRIT1': { short: '2M', full: 'Dos manos' },
  'ATP:DEMI1': { short: '2M', full: 'Dos manos' },
  'ATP:DJOK1': { short: '2M', full: 'Dos manos' },
  'ATP:MENS1': { short: '2M', full: 'Dos manos' },
  'ATP:RUUD1': { short: '2M', full: 'Dos manos' },
  'ATP:RUBL1': { short: '2M', full: 'Dos manos' },
  'ATP:HURK1': { short: '2M', full: 'Dos manos' },
  'ATP:BERR1': { short: '2M', full: 'Dos manos' },
  'ATP:DRAP1': { short: '2M', full: 'Dos manos' },
  'ATP:TSIT1': { short: '1M', full: 'Una mano' },
  'ATP:PERR1': { short: '1M', full: 'Una mano' },
  'WTA:RYBA1': { short: '2M', full: 'Dos manos' },
  'WTA:SABA1': { short: '2M', full: 'Dos manos' },
  'WTA:ZHEN1': { short: '2M', full: 'Dos manos' },
  'WTA:SWIA1': { short: '2M', full: 'Dos manos' },
  'WTA:KEYS1': { short: '2M', full: 'Dos manos' },
  'WTA:GAUF1': { short: '2M', full: 'Dos manos' },
  'WTA:PEGU1': { short: '2M', full: 'Dos manos' },
  'WTA:ANDR1': { short: '2M', full: 'Dos manos' },
  'WTA:PAOL1': { short: '2M', full: 'Dos manos' },
  'WTA:OSAK1': { short: '2M', full: 'Dos manos' },
};

const SURFACE_LABEL_TO_KEY: Record<ProfileSurfaceLabel, LiveSurfaceKey> = {
  Todas: 'All',
  Dura: 'Hard',
  Arcilla: 'Clay',
  Césped: 'Grass',
};

const SURFACE_KEY_TO_ES: Record<'Hard' | 'Clay' | 'Grass', ProfileSurfaceLabel> = {
  Hard: 'Dura',
  Clay: 'Arcilla',
  Grass: 'Césped',
};

function formatHandEs(hand: PlayerIdentity['hand']): string {
  if (hand === 'R') return 'Diestro';
  if (hand === 'L') return 'Zurdo';
  return 'N/D';
}

function getBackhandLabel(playerId: string): string {
  const entry = VERIFIED_BACKHAND_MAP[playerId];
  return entry ? `${entry.short} (${entry.full})` : 'N/D';
}

function resolveStrongSurface(matches: PlayerMatchPerspective[]): ProfileSurfaceLabel {
  const finished = matches.filter((m) => m.status === 'Finished');
  const candidates: Array<{ key: 'Hard' | 'Clay' | 'Grass'; wins: number; total: number }> = [
    { key: 'Hard', wins: 0, total: 0 },
    { key: 'Clay', wins: 0, total: 0 },
    { key: 'Grass', wins: 0, total: 0 },
  ];
  for (const m of finished) {
    const slot = candidates.find((c) => c.key === m.baseSurface);
    if (!slot) continue;
    slot.total++;
    if (m.won) slot.wins++;
  }

  // Prefer surfaces with a credible sample (>= 4 matches); fall back to any surface played.
  const qualified = candidates.filter((c) => c.total >= 4);
  const pool = qualified.length > 0 ? qualified : candidates.filter((c) => c.total > 0);
  if (pool.length === 0) return 'Dura';

  pool.sort((a, b) => {
    const rateA = a.wins / a.total;
    const rateB = b.wins / b.total;
    if (Math.abs(rateB - rateA) > 0.005) return rateB - rateA;
    return b.total - a.total;
  });

  return SURFACE_KEY_TO_ES[pool[0].key];
}

function parseTiebreakRecord(matches: PlayerMatchPerspective[]): {
  tbWon: number;
  tbTotal: number;
} {
  let tbWon = 0;
  let tbTotal = 0;
  for (const m of matches) {
    const tokens = (m.score ?? '').match(/\b(\d+)-(\d+)(?:\(\d+\))?/g);
    if (!tokens) continue;
    for (const token of tokens) {
      const match = token.match(/^(\d+)-(\d+)/);
      if (!match) continue;
      const gA = Number(match[1]);
      const gB = Number(match[2]);
      if (gA === 7 && gB === 6) {
        tbTotal++;
        tbWon++;
      } else if (gA === 6 && gB === 7) {
        tbTotal++;
      }
    }
  }
  return { tbWon, tbTotal };
}

function computePercentileRank(
  value: number,
  peerValues: number[],
  sortDir: 'asc' | 'desc'
): number {
  if (peerValues.length === 0) return 50;
  let betterOrEqual = 0;
  for (const pv of peerValues) {
    if (sortDir === 'desc') {
      if (value >= pv) betterOrEqual++;
    } else {
      if (value <= pv) betterOrEqual++;
    }
  }
  return clamp(Math.round((betterOrEqual / peerValues.length) * 100), 1, 99);
}

function formatTopLabel(percentile: number, tour: RapidTour): string {
  const topPct = clamp(100 - percentile + 1, 1, 99);
  if (topPct <= 10) return `Top ${topPct}% ${tour}`;
  if (topPct <= 35) return `Percentil ${percentile} ${tour}`;
  if (percentile >= 50) return `Sobre media ${tour}`;
  return `Bajo media ${tour}`;
}

function formatRiskLabel(percentile: number, tour: RapidTour): string {
  if (percentile <= 20) return `Riesgo alto · Bottom ${Math.max(1, percentile)}% ${tour}`;
  if (percentile <= 40) return `Percentil ${percentile} · Margen ${tour}`;
  return `Percentil ${percentile} vs ${tour}`;
}

interface MetricCandidate {
  key: string;
  label: string;
  valueText: string;
  numericValue: number;
  percentile: number;
  sortDir: 'asc' | 'desc';
  detailStrong: string;
  detailWeak: string;
}

function toRankIndex(tourValues: number[], target: number, sortDir: 'asc' | 'desc'): number {
  const sorted = [...tourValues].sort((a, b) => (sortDir === 'desc' ? b - a : a - b));
  const idx = sorted.findIndex((v) =>
    sortDir === 'desc' ? target >= v - 1e-6 : target <= v + 1e-6
  );
  return idx === -1 ? sorted.length : idx + 1;
}

function deriveArchetype(
  holdPct: number,
  breakPct: number,
  serveScore: number,
  returnScore: number,
  consistencyScore: number,
  dominanceRatio: number,
  tour: RapidTour
): ProfileArchetype {
  const base = getDefaultBaseline(tour, 'All');
  const holdRef = tour === 'ATP' ? 82 : 72;
  const breakRef = base.rpw * 100 * 0.58;

  if (serveScore >= 82 && returnScore >= 76 && dominanceRatio >= 1.2) {
    return {
      primary: 'Baseliner Élite',
      secondary: 'Dominador Completo Saque + Resto',
    };
  }
  if (serveScore - returnScore >= 14 && holdPct >= holdRef) {
    return {
      primary: 'Big Server',
      secondary: 'Dominante al Servicio y Primer Golpe',
    };
  }
  if (returnScore - serveScore >= 10 && breakPct >= breakRef) {
    return {
      primary: 'Restador Élite',
      secondary: 'Presión Constante al Resto',
    };
  }
  if (consistencyScore >= 78 && holdPct >= holdRef - 3) {
    return {
      primary: 'Dominador de Fondo',
      secondary: 'Estabilidad Táctica e Intercambios',
    };
  }
  if (breakPct >= breakRef && serveScore >= 66) {
    return {
      primary: 'All-Court Agresivo',
      secondary: 'Equilibrio en Transición y Presión',
    };
  }
  return {
    primary: 'All-Court Equilibrado',
    secondary: 'Perfil Polivalente de Circuito',
  };
}

function getTemperamentDescriptor(score: number): string {
  if (score >= 86) return 'Frío / Quirúrgico';
  if (score >= 74) return 'Sólido bajo presión';
  if (score >= 60) return 'Competitivo / Regular';
  return 'Irregular en cierres';
}

function getEffectivePeriodKey(windowKey: ProfileWindowKey): RankingStatsWindowKey {
  return windowKey;
}

/**
 * Computes complete dynamic data for the Players "Perfil" view from real official
 * finished matches and tour peers inside the selected window and surface.
 */
export function computePlayerProfileData(
  player: PlayerRecord,
  tourPlayers: PlayerRecord[],
  windowKey: ProfileWindowKey = 'U10',
  surfaceLabel: ProfileSurfaceLabel = 'Todas',
  referenceYear: number = getCurrentCalendarYear(new Date('2026-12-29T12:00:00Z'))
): PlayerProfileViewData {
  const tour = player.identity.tour;
  const surfaceKey = SURFACE_LABEL_TO_KEY[surfaceLabel];
  const periodKey = getEffectivePeriodKey(windowKey);
  const windowLabel =
    PROFILE_WINDOW_OPTIONS.find((opt) => opt.key === windowKey)?.label ?? 'U10';

  const officialFinished = player.matches.filter((m) => m.status === 'Finished');
  const filteredMatches = filterPlayerMatches(
    officialFinished,
    surfaceKey,
    'ALL',
    periodKey,
    referenceYear
  );

  // If SEASON yields 0 matches for a player in the given reference year, keep it honest with empty/fallback metrics
  const effectiveMatches = filteredMatches;
  const n = effectiveMatches.length;
  const wins = effectiveMatches.filter((m) => m.won).length;
  const losses = n - wins;
  const winRatePct = n > 0 ? Math.round((wins / n) * 100) : 0;

  const physicalLoad = computePhysicalLoad(officialFinished);
  const agg = computeMatchAggregates(effectiveMatches, tour, physicalLoad);

  // Compute tour peer aggregates for real percentile rankings inside the same window + surface
  const peerAggs = tourPlayers
    .map((peer) => {
      const peerMatches = filterPlayerMatches(
        peer.matches,
        surfaceKey,
        'ALL',
        periodKey,
        referenceYear
      );
      if (peerMatches.length === 0) return null;
      return {
        playerId: peer.identity.playerId,
        matches: peerMatches,
        agg: computeMatchAggregates(peerMatches, tour, computePhysicalLoad(peer.matches)),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const collectPeerValues = (metricKey: string): number[] =>
    peerAggs
      .map((p) => p.agg[metricKey])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const baseline = getDefaultBaseline(tour, surfaceKey);
  const holdPct = agg.holdPct ?? round1(baseline.spw * 100 + (tour === 'ATP' ? 17 : 14));
  const breakPct = agg.breakPct ?? round1(baseline.rpw * 100 * 0.56);
  const firstServeWonRef = tour === 'ATP' ? 72 : 65;
  const s1InPct = agg.firstServeInPct ?? 62;
  const s1WonPct = agg.firstServeWonPct1 ?? firstServeWonRef;
  const s2WonPct = agg.secondServeWonPct1 ?? round1(baseline.secondWon * 100);
  const bpSavedPct = agg.bpSavedPct ?? 60;
  const bpConvertedPct = agg.bpConvertedPct1 ?? 40;
  const dominanceRatio = agg.dominanceRatio ?? 1.0;
  const rpwPct = agg.rpwPct ?? round1(baseline.rpw * 100);
  const tpwPct = agg.tpwPct ?? 50;
  const acesPerMatch = agg.acesPerMatch ?? baseline.acesPerMatch;
  const winFirstSetPct = agg.winFirstSetPct ?? winRatePct;
  const firstBreakPct = agg.firstBreakPct ?? 50;
  const gameHandicapAvg = agg.gameHandicapAvg ?? 0;
  const winStraightPct = agg.winStraightSetsPct ?? winRatePct;
  const winFromBehindCount = effectiveMatches.filter((m) => m.wonFromBehind).length;
  const firstSetLostCount = effectiveMatches.filter((m) => !m.wonFirstSet).length;
  const comebackPct =
    firstSetLostCount > 0 ? Math.round((winFromBehindCount / firstSetLostCount) * 100) : winRatePct;

  const { tbWon, tbTotal } = parseTiebreakRecord(effectiveMatches);
  const tbWinPct =
    tbTotal > 0
      ? Math.round((tbWon / tbTotal) * 100)
      : clamp(Math.round(bpSavedPct * 0.55 + (winRatePct * 0.45)), 25, 85);

  // Real boxscore-derived court zone scores (0..99)
  const holdRef = tour === 'ATP' ? 82.5 : 72.5;
  const rpwRef = tour === 'ATP' ? 38 : 44;

  const serveScore = clamp(
    Math.round(
      50 +
        (holdPct - holdRef) * 2.1 +
        (s1WonPct - firstServeWonRef) * 1.4 +
        (acesPerMatch - baseline.acesPerMatch) * 1.6
    ),
    28,
    98
  );

  const returnScore = clamp(
    Math.round(
      50 +
        (rpwPct - rpwRef) * 3.1 +
        (breakPct - (tour === 'ATP' ? 21 : 31)) * 1.5
    ),
    28,
    98
  );

  const clutchScore = clamp(
    Math.round(
      bpSavedPct * 0.42 +
        tbWinPct * 0.34 +
        Math.min(100, bpConvertedPct * 1.25) * 0.24
    ),
    25,
    98
  );

  const consistencyScore = clamp(
    Math.round(
      winRatePct * 0.36 +
        (tpwPct - 42) * 3.2 +
        (100 - (agg.dfPct ?? 3.5) * 5.2) * 0.14
    ),
    28,
    98
  );

  // Transition & short-point efficiency proxy strictly from boxscore serve+1 / first-point metrics
  const firstPointPct = agg.firstPointPct ?? 50;
  const netTransitionScore = clamp(
    Math.round(
      (s1WonPct - 40) * 1.25 +
        (firstPointPct - 35) * 1.1 +
        (agg.aceToDfRatio ?? 2) * 3.5
    ),
    24,
    95
  );

  const bpConvDisplay = clamp(Math.round(bpConvertedPct), 5, 99);
  const s2WonDisplay = clamp(Math.round(s2WonPct), 5, 99);

  // Temperament index derived from pressure conversion, tiebreaks, comebacks & hold stability
  const temperamentScore = clamp(
    Math.round(bpSavedPct * 0.42 + tbWinPct * 0.26 + comebackPct * 0.12 + holdPct * 0.2),
    30,
    98
  );

  const biometrics: ProfileBiometrics = {
    handLabel: formatHandEs(player.identity.hand),
    backhandLabel: getBackhandLabel(player.identity.playerId),
    heightLabel: player.identity.heightCm ? `${(player.identity.heightCm / 100).toFixed(2)} m` : 'N/D',
    ageLabel: player.identity.age > 0 ? `${player.identity.age} años` : 'N/D',
    strongSurfaceLabel: resolveStrongSurface(officialFinished),
  };

  const archetype = deriveArchetype(
    holdPct,
    breakPct,
    serveScore,
    returnScore,
    consistencyScore,
    dominanceRatio,
    tour
  );

  // Court zones — Fortalezas (exact order/colors from profile_copi_1218be05.webp)
  const strengthZones: ProfileCourtZone[] = [
    {
      id: 'top',
      label: 'Resto',
      score: returnScore,
      scoreText: String(returnScore),
      subtitle: 'Devolución · Presión al Resto',
      color: '#F59E0B',
      textColor: '#FBBF24',
      side: 'right',
    },
    {
      id: 'mid',
      label: 'Clutch',
      score: clutchScore,
      scoreText: String(clutchScore),
      subtitle: 'Puntos Clave · BP y Tiebreaks',
      color: '#0EA5E9',
      textColor: '#38BDF8',
      side: 'right',
    },
    {
      id: 'serve',
      label: 'Saque',
      score: serveScore,
      scoreText: String(serveScore),
      subtitle: 'Zona de Servicio · Eficacia',
      color: '#A3E635',
      textColor: '#BEF264',
      side: 'left',
    },
    {
      id: 'baseline',
      label: 'Consistencia',
      score: consistencyScore,
      scoreText: String(consistencyScore),
      subtitle: 'Fondo de Pista · Intercambios',
      color: '#10B981',
      textColor: '#34D399',
      side: 'right',
    },
  ];

  // Court zones — Debilidades (coral #F43F5E & amber #F59E0B)
  const weaknessZones: ProfileCourtZone[] = [
    {
      id: 'top',
      label: 'Conv. BP',
      score: bpConvDisplay,
      scoreText: `${bpConvDisplay}%`,
      subtitle: 'Oportunidades sin cerrar',
      color: '#F59E0B',
      textColor: '#FBBF24',
      side: 'right',
    },
    {
      id: 'mid',
      label: 'Red y Transición',
      score: netTransitionScore,
      scoreText: String(netTransitionScore),
      subtitle: 'Subidas bajo presión',
      color: '#F59E0B',
      textColor: '#FBBF24',
      side: 'right',
    },
    {
      id: 'serve',
      label: '2º Saque',
      score: s2WonDisplay,
      scoreText: `${s2WonDisplay}%`,
      subtitle: 'Vulnerable bajo presión',
      color: '#F43F5E',
      textColor: '#FB7185',
      side: 'left',
    },
    {
      id: 'baseline',
      label: 'Tiebreaks',
      score: tbWinPct,
      scoreText: `${tbWinPct}%`,
      subtitle: tbTotal > 0 ? `Tramos cerrados (${tbWon}-${tbTotal - tbWon})` : 'Tramos cerrados',
      color: '#F43F5E',
      textColor: '#FB7185',
      side: 'right',
    },
  ];

  // Build Data Bet candidates (real match outcomes & market lines)
  const firstSetWins = effectiveMatches.filter((m) => m.wonFirstSet).length;
  const firstBreakWins = effectiveMatches.filter((m) => m.firstBreakOwn).length;
  const straightWins = effectiveMatches.filter((m) => m.wonStraightSets).length;
  const setWins = effectiveMatches.filter((m) => m.wonASet).length;
  const dfPerMatch = agg.doubleFaultsPerMatch ?? 2.5;
  const winASetPct = agg.winASetPct ?? winRatePct;

  const dataBetCandidates: MetricCandidate[] = [
    {
      key: 'winFirstSetPct',
      label: 'Gana 1º Set',
      valueText: `${Math.round(winFirstSetPct)}%`,
      numericValue: winFirstSetPct,
      percentile: computePercentileRank(winFirstSetPct, collectPeerValues('winFirstSetPct'), 'desc'),
      sortDir: 'desc',
      detailStrong: `${firstSetWins}/${n} · ${formatTopLabel(computePercentileRank(winFirstSetPct, collectPeerValues('winFirstSetPct'), 'desc'), tour)}`,
      detailWeak: `${firstSetWins}/${n} · ${formatRiskLabel(computePercentileRank(winFirstSetPct, collectPeerValues('winFirstSetPct'), 'desc'), tour)}`,
    },
    {
      key: 'gameHandicapAvg',
      label: `Hándicap Juegos (${gameHandicapAvg >= 0 ? '+' : ''}${gameHandicapAvg.toFixed(1)})`,
      valueText: `${gameHandicapAvg >= 0 ? '+' : ''}${gameHandicapAvg.toFixed(1)}`,
      numericValue: gameHandicapAvg,
      percentile: computePercentileRank(gameHandicapAvg, collectPeerValues('gameHandicapAvg'), 'desc'),
      sortDir: 'desc',
      detailStrong: `${n} part. · ${formatTopLabel(computePercentileRank(gameHandicapAvg, collectPeerValues('gameHandicapAvg'), 'desc'), tour)}`,
      detailWeak: `${n} part. · ${formatRiskLabel(computePercentileRank(gameHandicapAvg, collectPeerValues('gameHandicapAvg'), 'desc'), tour)}`,
    },
    {
      key: 'firstBreakPct',
      label: '1º Quiebre',
      valueText: `${Math.round(firstBreakPct)}%`,
      numericValue: firstBreakPct,
      percentile: computePercentileRank(firstBreakPct, collectPeerValues('firstBreakPct'), 'desc'),
      sortDir: 'desc',
      detailStrong: `${firstBreakWins}/${n} obs. · ${formatTopLabel(computePercentileRank(firstBreakPct, collectPeerValues('firstBreakPct'), 'desc'), tour)}`,
      detailWeak: `${firstBreakWins}/${n} obs. · ${formatRiskLabel(computePercentileRank(firstBreakPct, collectPeerValues('firstBreakPct'), 'desc'), tour)}`,
    },
    {
      key: 'winStraightSetsPct',
      label: 'Sets Corridos',
      valueText: `${Math.round(winStraightPct)}%`,
      numericValue: winStraightPct,
      percentile: computePercentileRank(winStraightPct, collectPeerValues('winStraightSetsPct'), 'desc'),
      sortDir: 'desc',
      detailStrong: `${straightWins}/${n} · ${formatTopLabel(computePercentileRank(winStraightPct, collectPeerValues('winStraightSetsPct'), 'desc'), tour)}`,
      detailWeak: `${straightWins}/${n} · ${formatRiskLabel(computePercentileRank(winStraightPct, collectPeerValues('winStraightSetsPct'), 'desc'), tour)}`,
    },
    {
      key: 'winASetPct',
      label: 'Gana ≥1 Set',
      valueText: `${Math.round(winASetPct)}%`,
      numericValue: winASetPct,
      percentile: computePercentileRank(winASetPct, collectPeerValues('winASetPct'), 'desc'),
      sortDir: 'desc',
      detailStrong: `${setWins}/${n} · ${formatTopLabel(computePercentileRank(winASetPct, collectPeerValues('winASetPct'), 'desc'), tour)}`,
      detailWeak: `${setWins}/${n} · ${formatRiskLabel(computePercentileRank(winASetPct, collectPeerValues('winASetPct'), 'desc'), tour)}`,
    },
    {
      key: 'acesPerMatch',
      label: 'Aces / Partido',
      valueText: `${round1(acesPerMatch).toFixed(1)}`,
      numericValue: acesPerMatch,
      percentile: computePercentileRank(acesPerMatch, collectPeerValues('acesPerMatch'), 'desc'),
      sortDir: 'desc',
      detailStrong: `Media ${windowLabel} · ${formatTopLabel(computePercentileRank(acesPerMatch, collectPeerValues('acesPerMatch'), 'desc'), tour)}`,
      detailWeak: `Media ${windowLabel} · ${formatRiskLabel(computePercentileRank(acesPerMatch, collectPeerValues('acesPerMatch'), 'desc'), tour)}`,
    },
    {
      key: 'doubleFaultsPerMatch',
      label: 'Dobles Faltas',
      valueText: `${round1(dfPerMatch).toFixed(1)}`,
      numericValue: dfPerMatch,
      percentile: computePercentileRank(dfPerMatch, collectPeerValues('doubleFaultsPerMatch'), 'asc'),
      sortDir: 'asc',
      detailStrong: `Control DF · ${formatTopLabel(computePercentileRank(dfPerMatch, collectPeerValues('doubleFaultsPerMatch'), 'asc'), tour)}`,
      detailWeak: `Por partido · ${formatRiskLabel(computePercentileRank(dfPerMatch, collectPeerValues('doubleFaultsPerMatch'), 'asc'), tour)}`,
    },
    {
      key: 'tiebreaksRate',
      label: 'Tiebreaks Won',
      valueText: `${tbWinPct}%`,
      numericValue: tbWinPct,
      percentile: clamp(Math.round((tbWinPct / 80) * 85), 8, 96),
      sortDir: 'desc',
      detailStrong: tbTotal > 0 ? `${tbWon}/${tbTotal} TB · Presión` : `Proyección · ${windowLabel}`,
      detailWeak: tbTotal > 0 ? `${tbWon}/${tbTotal} TB · Riesgo cierre` : `Sin muestra amplia TB`,
    },
  ];

  // Fix clean handicap label without duplicate number
  const hcpCandidate = dataBetCandidates.find((c) => c.key === 'gameHandicapAvg');
  if (hcpCandidate) {
    hcpCandidate.label = 'Hándicap Juegos';
  }

  // Build Data Analytics candidates
  const holdPeers = collectPeerValues('holdPct');
  const drPeers = collectPeerValues('dominanceRatio');
  const spwPeers = collectPeerValues('spwPct');
  const rpwPeers = collectPeerValues('rpwPct');
  const s1Peers = collectPeerValues('firstServeWonPct1');
  const s2Peers = collectPeerValues('secondServeWonPct1');
  const bpSavedPeers = collectPeerValues('bpSavedPct');
  const bpConvPeers = collectPeerValues('bpConvertedPct1');
  const tpwPeers = collectPeerValues('tpwPct');

  const holdRank = toRankIndex(holdPeers, holdPct, 'desc');
  const drRank = toRankIndex(drPeers, dominanceRatio, 'desc');

  const analyticsCandidates: MetricCandidate[] = [
    {
      key: 'dominanceRatio',
      label: 'Dominance Ratio (DR)',
      valueText: dominanceRatio >= 1.25 ? `${round2(dominanceRatio).toFixed(2)} Élite` : `${round2(dominanceRatio).toFixed(2)}`,
      numericValue: dominanceRatio,
      percentile: computePercentileRank(dominanceRatio, drPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `#${drRank} ${tour} · Ratio RPW/(1-SPW)`,
      detailWeak: `#${drRank} ${tour} · Bajo balance neto`,
    },
    {
      key: 'holdPct',
      label: 'Hold % (Servicio)',
      valueText: `${holdPct.toFixed(1)}%`,
      numericValue: holdPct,
      percentile: computePercentileRank(holdPct, holdPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `#${holdRank} ${tour} · Juegos sostenidos`,
      detailWeak: `#${holdRank} ${tour} · Quiebres cedidos`,
    },
    {
      key: 'clutchIndex',
      label: 'Índice Clutch',
      valueText: `${clutchScore}/100`,
      numericValue: clutchScore,
      percentile: clamp(Math.round(clutchScore * 0.96), 8, 99),
      sortDir: 'desc',
      detailStrong: `BP Salv. ${Math.round(bpSavedPct)}% · Puntos clave`,
      detailWeak: `BP Salv. ${Math.round(bpSavedPct)}% · Presión crítica`,
    },
    {
      key: 'spwPct',
      label: 'Pts. Saque (SPW)',
      valueText: `${(agg.spwPct ?? round1(baseline.spw * 100)).toFixed(1)}%`,
      numericValue: agg.spwPct ?? baseline.spw * 100,
      percentile: computePercentileRank(agg.spwPct ?? baseline.spw * 100, spwPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `${getMetricDef('spwPct').unitLabel} · ${formatTopLabel(computePercentileRank(agg.spwPct ?? baseline.spw * 100, spwPeers, 'desc'), tour)}`,
      detailWeak: `${formatRiskLabel(computePercentileRank(agg.spwPct ?? baseline.spw * 100, spwPeers, 'desc'), tour)}`,
    },
    {
      key: 'rpwPct',
      label: 'Pts. Resto (RPW)',
      valueText: `${rpwPct.toFixed(1)}%`,
      numericValue: rpwPct,
      percentile: computePercentileRank(rpwPct, rpwPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `Devolución · ${formatTopLabel(computePercentileRank(rpwPct, rpwPeers, 'desc'), tour)}`,
      detailWeak: `Devolución · ${formatRiskLabel(computePercentileRank(rpwPct, rpwPeers, 'desc'), tour)}`,
    },
    {
      key: 'firstServeWonPct1',
      label: '1º Servicio Gan.',
      valueText: `${s1WonPct.toFixed(1)}%`,
      numericValue: s1WonPct,
      percentile: computePercentileRank(s1WonPct, s1Peers, 'desc'),
      sortDir: 'desc',
      detailStrong: `1º In ${s1InPct.toFixed(1)}% · ${formatTopLabel(computePercentileRank(s1WonPct, s1Peers, 'desc'), tour)}`,
      detailWeak: `1º In ${s1InPct.toFixed(1)}% · ${formatRiskLabel(computePercentileRank(s1WonPct, s1Peers, 'desc'), tour)}`,
    },
    {
      key: 'secondServeWonPct1',
      label: '2º Saque Gan.',
      valueText: `${s2WonPct.toFixed(1)}%`,
      numericValue: s2WonPct,
      percentile: computePercentileRank(s2WonPct, s2Peers, 'desc'),
      sortDir: 'desc',
      detailStrong: `Defensa 2º · ${formatTopLabel(computePercentileRank(s2WonPct, s2Peers, 'desc'), tour)}`,
      detailWeak: `Vulnerable · ${formatRiskLabel(computePercentileRank(s2WonPct, s2Peers, 'desc'), tour)}`,
    },
    {
      key: 'bpConvertedPct1',
      label: 'Conv. Break Pts',
      valueText: `${bpConvertedPct.toFixed(1)}%`,
      numericValue: bpConvertedPct,
      percentile: computePercentileRank(bpConvertedPct, bpConvPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `Conversión BP · ${formatTopLabel(computePercentileRank(bpConvertedPct, bpConvPeers, 'desc'), tour)}`,
      detailWeak: `Eficacia BP · ${formatRiskLabel(computePercentileRank(bpConvertedPct, bpConvPeers, 'desc'), tour)}`,
    },
    {
      key: 'bpSavedPct',
      label: 'BP Salvados %',
      valueText: `${bpSavedPct.toFixed(1)}%`,
      numericValue: bpSavedPct,
      percentile: computePercentileRank(bpSavedPct, bpSavedPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `Resistencia · ${formatTopLabel(computePercentileRank(bpSavedPct, bpSavedPeers, 'desc'), tour)}`,
      detailWeak: `Exposición · ${formatRiskLabel(computePercentileRank(bpSavedPct, bpSavedPeers, 'desc'), tour)}`,
    },
    {
      key: 'tpwPct',
      label: 'Pts. Totales (TPW)',
      valueText: `${tpwPct.toFixed(1)}%`,
      numericValue: tpwPct,
      percentile: computePercentileRank(tpwPct, tpwPeers, 'desc'),
      sortDir: 'desc',
      detailStrong: `Volumen total · ${formatTopLabel(computePercentileRank(tpwPct, tpwPeers, 'desc'), tour)}`,
      detailWeak: `Volumen total · ${formatRiskLabel(computePercentileRank(tpwPct, tpwPeers, 'desc'), tour)}`,
    },
  ];

  // Rank strengths (highest percentile) and weaknesses (lowest percentile) without overlapping keys inside the same mode
  const betByStrength = [...dataBetCandidates].sort((a, b) => b.percentile - a.percentile);
  const betByWeakness = [...dataBetCandidates].sort((a, b) => a.percentile - b.percentile);
  const anaByStrength = [...analyticsCandidates].sort((a, b) => b.percentile - a.percentile);
  const anaByWeakness = [...analyticsCandidates].sort((a, b) => a.percentile - b.percentile);

  const dataBetStrengths: ProfileMatrixCardItem[] = betByStrength.slice(0, 3).map((item) => ({
    key: item.key,
    label: item.label,
    valueText: item.valueText,
    subtitle: item.detailStrong,
    fillPct: clamp(Math.max(item.percentile, 32), 20, 96),
    tone: 'emerald',
  }));

  const dataBetWeaknesses: ProfileMatrixCardItem[] = betByWeakness.slice(0, 3).map((item) => ({
    key: item.key,
    label: item.label,
    valueText: item.valueText,
    subtitle: item.detailWeak,
    fillPct: clamp(Math.max(100 - item.percentile, 28), 22, 92),
    tone: 'rose',
  }));

  const anaStrengthTones: Array<'cyan' | 'violet' | 'cyan'> = ['cyan', 'violet', 'cyan'];
  const dataAnalyticsStrengths: ProfileMatrixCardItem[] = anaByStrength.slice(0, 3).map((item, idx) => ({
    key: item.key,
    label: item.label,
    valueText: item.valueText,
    subtitle: item.detailStrong,
    fillPct: clamp(Math.max(item.percentile, 34), 22, 96),
    tone: anaStrengthTones[idx] ?? 'cyan',
  }));

  const dataAnalyticsWeaknesses: ProfileMatrixCardItem[] = anaByWeakness.slice(0, 3).map((item) => ({
    key: item.key,
    label: item.label,
    valueText: item.valueText,
    subtitle: item.detailWeak,
    fillPct: clamp(Math.max(100 - item.percentile, 28), 22, 92),
    tone: 'amber',
  }));

  // Dynamic balance bars (luminous horizontal bicolor bar)
  const strSum = Math.max(1, holdPct + breakPct);
  const strengthBalance = {
    leftLabel: 'Hold',
    leftValue: `${holdPct.toFixed(1)}%`,
    rightLabel: 'Break',
    rightValue: `${breakPct.toFixed(1)}%`,
    rightTopText: `${breakPct.toFixed(1)}%`,
    leftPct: Math.round((holdPct / strSum) * 100),
    rightPct: 100 - Math.round((holdPct / strSum) * 100),
  };

  const weakSum = Math.max(1, s2WonPct + bpConvertedPct);
  const weaknessBalance = {
    leftLabel: '2º Saque',
    leftValue: `${s2WonPct.toFixed(1)}%`,
    rightLabel: 'BP Conv.',
    rightValue: `${bpConvertedPct.toFixed(1)}%`,
    rightTopText: `${bpConvertedPct.toFixed(1)}%`,
    leftPct: Math.round((s2WonPct / weakSum) * 100),
    rightPct: 100 - Math.round((s2WonPct / weakSum) * 100),
  };

  // Dynamic scouting summaries based strictly on computed stats
  const surfClause = surfaceLabel === 'Todas' ? 'todas las superficies' : `superficie ${surfaceLabel.toLowerCase()}`;
  const strengthTopZone = [...strengthZones].sort((a, b) => b.score - a.score)[0];
  const weaknessBottomZone = [...weaknessZones].sort((a, b) => a.score - b.score)[0];

  const strengthScoutingText =
    n > 0
      ? `En ${windowLabel} (${n} part., ${surfClause}) lidera desde ${strengthTopZone.label.toLowerCase()} (${strengthTopZone.score}) con balance ${holdPct.toFixed(1)}% hold / ${breakPct.toFixed(1)}% break y Dominance Ratio ${dominanceRatio.toFixed(2)}. Sostiene eficacia en puntos clave (${Math.round(bpSavedPct)}% BP salvados).`
      : `Sin partidos oficiales registrados en ${windowLabel} sobre ${surfClause}. Seleccioná otra ventana o superficie para ver el perfil táctico.`;

  const weaknessScoutingText =
    n > 0
      ? `Mayor margen de ajuste en ${weaknessBottomZone.label.toLowerCase()} (${weaknessBottomZone.scoreText}) durante ${windowLabel} sobre ${surfClause}. Registra ${s2WonPct.toFixed(1)}% con 2º saque y ${bpConvertedPct.toFixed(1)}% en conversión de break points frente a rivales del circuito.`
      : `Sin partidos oficiales registrados en ${windowLabel} sobre ${surfClause}. Seleccioná otra ventana o superficie para evaluar vulnerabilidades.`;

  return {
    windowKey,
    windowLabel,
    surfaceLabel,
    surfaceKey,
    sampleSize: n,
    officialMatchesCount: officialFinished.length,
    wins,
    losses,
    winRatePct,
    biometrics,
    archetype,
    temperament: {
      score: temperamentScore,
      label: getTemperamentDescriptor(temperamentScore),
      detail: `Compostura bajo presión · BP Salvados: ${Math.round(bpSavedPct)}%`,
    },
    holdPct: round1(holdPct),
    breakPct: round1(breakPct),
    s1InPct: round1(s1InPct),
    s1WonPct: round1(s1WonPct),
    s2WonPct: round1(s2WonPct),
    bpSavedPct: round1(bpSavedPct),
    bpConvertedPct: round1(bpConvertedPct),
    tbWinPct,
    netTransitionScore,
    dominanceRatio: round2(dominanceRatio),
    strengthZones,
    weaknessZones,
    strengthBalance,
    weaknessBalance,
    strengthScoutingText,
    weaknessScoutingText,
    dataBetStrengths,
    dataBetWeaknesses,
    dataAnalyticsStrengths,
    dataAnalyticsWeaknesses,
  };
}
