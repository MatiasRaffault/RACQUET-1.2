export type RapidTour = 'ATP' | 'WTA';

export type RapidSurface =
  | 'Hard Outdoor'
  | 'Hard Indoor'
  | 'Clay Outdoor'
  | 'Clay Indoor'
  | 'Grass'
  | 'Carpet'
  | 'Unknown';

export type BaseSurface = 'Hard' | 'Clay' | 'Grass' | 'Unknown';

export type LiveSurfaceKey = 'All' | 'Hard' | 'Clay' | 'Grass';

export type RankingStatsWindowKey = 'U5' | 'U10' | 'U15' | 'U20' | 'SEASON' | 'ALL';

export type SidebarRivalTier = 'TOP_10' | 'TOP_20' | 'TOP_50' | 'TOP_100' | 'ALL';

export type PlayerPropsMode = 'DATA_BET' | 'DATA_ANALYTICS';

export type DataBetSubTab =
  | 'RESUMEN_BET'
  | 'SAQUE_QUIEBRE'
  | 'JUEGOS_HANDICAP'
  | 'SETS_RESULTADOS';

export type DataAnalyticsSubTab = 'CORE' | 'SAQUE' | 'RESTO' | 'MODEL';

export type AppRoute =
  | 'home'
  | 'trends'
  | 'playerProps'
  | 'topIndex'
  | 'calendar'
  | 'news';

export type MatchStatus =
  | 'Scheduled'
  | 'Live'
  | 'Finished'
  | 'Retired'
  | 'Walkover'
  | 'Cancelled'
  | 'Suspended';

export type EvidenceLevel = 'CONFIRMED' | 'REPORTED' | 'RUMOR' | 'NO EVIDENCE';

export type MarathonAlertLevel = 'Normal' | 'Moderado' | 'Elevado' | 'Critico';

export type TrendDirection = 'Improving' | 'Declining' | 'Stable' | 'Volatile';

export type VerdictType = 'Favorable' | 'Neutral' | 'NO BET';

export type PerformanceRegimeId =
  | 'POSITIVE_SPIKE'
  | 'STATISTICAL_DIP'
  | 'SUSTAINED_UPTREND'
  | 'SUSTAINED_DOWNTREND'
  | 'STABLE'
  | 'HIGH_VOLATILITY'
  | 'STRUCTURAL_SHIFT';

export type MetricFormatType =
  | 'rank'
  | 'int'
  | 'pct'
  | 'pct1'
  | 'signedPct1'
  | 'num1'
  | 'num2'
  | 'signed'
  | 'hours'
  | 'mult2';

export type MetricSemanticTone = 'elite' | 'pos' | 'neutral' | 'warn' | 'neg';

export type RapidMarket =
  | 'ACES'
  | 'DOUBLE_FAULTS'
  | 'BREAK_POINTS_CONVERTED'
  | 'TOTAL_GAMES'
  | 'PLAYER_GAMES'
  | 'GAME_HANDICAP'
  | 'FIRST_SET_GAMES'
  | 'TOTAL_SETS'
  | 'TIEBREAKS';

export interface PlayerMatchStats {
  aces: number | null;
  doubleFaults: number | null;
  servicePoints: number | null;
  firstServesIn: number | null;
  firstServePointsWon: number | null;
  secondServePointsWon: number | null;
  serviceGamesObserved: number | null;
  serviceGamesDerived: number | null;
  breakPointsSaved: number | null;
  breakPointsFaced: number | null;
}

export interface PlayerMatchPerspective {
  matchId: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  seasonYear: number;
  tournamentId: string;
  tournamentName: string;
  tournamentLevel: 'G' | 'M' | 'A' | 'C' | 'E';
  isExhibition?: boolean;
  countryCode?: string;
  round: string;
  roundOrder: number;
  surface: RapidSurface;
  baseSurface: BaseSurface;
  indoor: boolean | null;
  bestOf: 3 | 5;
  score: string;
  status: MatchStatus;
  won: boolean;
  wonFirstSet: boolean;
  wonASet: boolean;
  wonStraightSets: boolean;
  wonBagelSet: boolean;
  wonFromBehind: boolean;
  playerRank: number | null;
  opponentId: string;
  opponentName: string;
  opponentNationality: string;
  opponentRank: number | null;
  durationMinutes: number | null;
  setsPlayed: number | null;
  playerGames: number | null;
  opponentGames: number | null;
  totalGames: number | null;
  firstSetGames: number | null;
  tiebreaksPlayed: number;
  firstBreakOwn: boolean;
  firstPointOwn: boolean;
  playerStats: PlayerMatchStats;
  opponentStats: PlayerMatchStats;
  hasCompleteServeStats: boolean;
  eloAfter: number;
}

export interface PlayerIdentity {
  playerId: string;
  officialName: string;
  shortName: string;
  initials: string;
  nationality: string; // ISO-2
  countryName: string;
  tour: RapidTour;
  hand: 'R' | 'L' | 'U';
  heightCm: number | null;
  age: number;
  latestRank: number;
  points: number;
  rankDelta: number;
  careerDistinctYears: number;
  careerActiveYears: number;
  debutYear?: number;
  jerseyPrimary: string;
  jerseySecondary: string;
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'swept' | 'curly' | 'buzz' | 'ponytail' | 'long' | 'wavy';
  facialHair?: 'none' | 'stubble' | 'beard';
  accentColor: string;
  kitBrand: 'nike' | 'adidas' | 'lacoste' | 'yonex' | 'asics' | 'boss' | 'on' | 'nb';
  hasInjuryFlag?: boolean;
  injuryNote?: string;
  /** Optional real form score (last 12 matches) from local TennisStats JSON */
  formPointsLast12?: number | null;
  /** Optional real calendar-year form score from local TennisStats JSON */
  formPointsCalendar?: number | null;
}

export interface YearlyMetricDistribution {
  avg: number;
  min: number;
  max: number;
}

export interface CareerYearlySurfaceStats {
  matches: number;
  metrics: Record<string, YearlyMetricDistribution>;
}

export interface CareerYearlyStat {
  year: number;
  matches: number;
  surfaces: Record<LiveSurfaceKey, CareerYearlySurfaceStats>;
}

export interface PlayerStatsAggregateSummary {
  source: string;
  surface: LiveSurfaceKey;
  metrics: Record<string, number | null>;
  sampleMatches?: number | null;
}

export interface PlayerRecord {
  identity: PlayerIdentity;
  matches: PlayerMatchPerspective[]; // sorted newest-first (official tour matches)
  exhibitionMatches?: PlayerMatchPerspective[]; // verified exhibition matches for physical load/timeline
  careerYearlyStats?: CareerYearlyStat[]; // year-by-year career history from debutYear through current year
  /** Optional real 12-month aggregate stats indexed by surface from local TennisStats /player-stats */
  playerStatsBySurface?: Partial<Record<LiveSurfaceKey, PlayerStatsAggregateSummary>>;
}

export interface MetricDefinition {
  key: string;
  statsMetricId: string;
  mode: PlayerPropsMode;
  subTab: DataBetSubTab | DataAnalyticsSubTab;
  label: string;
  shortLabel: string;
  unitLabel: string;
  format: MetricFormatType;
  sortDir: 'asc' | 'desc';
  isBinary?: boolean;
  isHandicap?: boolean;
  defaultVisible?: boolean;
  formulaHint: string;
  description: string;
  atpBenchmark: number;
  wtaBenchmark: number;
  unavailableReason?: string;
  /** Optional explicit max value for radial podium ring scaling */
  ringMax?: number;
  /** ATENAS V2 dictionary state (Vol. 4 §4.1) */
  atenasStatus?: 'KEEP' | 'FIX' | 'DEPRECATE' | 'NULL' | 'NEW';
  /** Canonical metric key when deprecated as an exact alias */
  deprecatedBy?: string;
}

export interface WindowStatsSummary {
  label: string;
  sampleSize: number;
  validMetricCount: number;
  mean: number;
  median: number;
  stdDev: number;
  variance: number;
  min: number;
  max: number;
  p10: number;
  p25: number;
  p75: number;
  p90: number;
  floor: number; // p15
  ceiling: number; // p85
  cv: number;
  consistency: number; // 0..100
}

export interface RegressionToMeanReport {
  highOutlierThreshold: number;
  highOutlierCount: number;
  lowOutlierThreshold: number;
  lowOutlierCount: number;
  postHighNextMean: number | null;
  postLowNextMean: number | null;
  deltaVsHabitualMean: number;
  interpretation: string;
}

export interface SequenceAnalysis {
  recentValues: number[];
  direction: TrendDirection;
  movingAverage3: number;
  movingAverage5: number;
  movingAverage10: number;
  slopePerMatch: number;
  normalizedSlope: number;
  currentOverStreak: number;
  currentUnderStreak: number;
  structuralShiftDetected: boolean;
  regime: PerformanceRegimeId;
  summary: string;
}

export interface PlayerDNA {
  playerId: string;
  playerName: string;
  tour: RapidTour;
  sampleSize: number;
  serveDependence: number;
  servePower: number;
  secondServeQuality: number;
  returnStrength: number;
  offensiveProfile: number;
  defensiveProfile: number;
  consistency: number;
  pressurePerformance: number;
  holdRatePct: number;
  breakRatePct: number;
  tiebreakFrequencyPct: number;
  acesPerServiceGame: number;
  doubleFaultsPerSecondServePct: number;
  firstServeInPct: number;
  firstServeWonPct: number;
  secondServeWonPct: number;
  returnPointsWonPct: number;
  bpSavedPct: number;
  bpConvertedPct: number;
  avgServiceGamesPerMatch: number;
  styleTag: string;
}

export interface PhysicalLoadReport {
  fat14dHours: number;
  minutes7d: number;
  minutes48h: number;
  setsLast7d: number;
  tiebreaksLast7d: number;
  daysSinceLastMatch: number;
  longestRecentMatchMinutes: number;
  loadIndex: number;
  recoveryIndex: number;
  marathonAlert: MarathonAlertLevel;
  fatigueImpactOnServePct: number;
}

export interface RachaCheckItem {
  matchId: string;
  date: string;
  tournamentName: string;
  surface: BaseSurface;
  opponentName: string;
  opponentRank: number | null;
  score: string;
  won: boolean;
  value: number;
  hit: boolean; // value >= playerAverage (or <= for asc metrics)
}

export interface ComputedPlayerRow {
  player: PlayerIdentity;
  metrics: Record<string, number | null>;
  activeMetricValue: number | null;
  activeMetricDelta: number; // U5 average vs baseline (season/window)
  rachaU5: RachaCheckItem[]; // most recent matches for active period window (5, 10, 15, or up to 20)
  u5AvgForMetric: number;
  baselineAvgForMetric: number;
  longestStreak: number;
  hitsCount: number;
  matchesInWindow: number;
  observedSample: number;
  qualified: boolean;
  filteredMatches: PlayerMatchPerspective[];
  allMatches: PlayerMatchPerspective[];
  exhibitionMatches?: PlayerMatchPerspective[];
  careerYearlyStats?: CareerYearlyStat[];
  dna: PlayerDNA;
  physicalLoad: PhysicalLoadReport;
  windowSummary: WindowStatsSummary;
  sequence: SequenceAnalysis;
  regression: RegressionToMeanReport;
  deltaVsCircuit: number | null;
  hasPlayerStatsAggregate?: boolean;
}

export interface FilterState {
  tour: RapidTour;
  period: RankingStatsWindowKey;
  surface: LiveSurfaceKey;
  tier: SidebarRivalTier;
  tournament: string; // 'ALL' or tournamentId
  metricKey: string;
  mode: PlayerPropsMode;
  subTab: DataBetSubTab | DataAnalyticsSubTab;
  search: string;
  sortOrder?: 'BEST' | 'WORST';
}

export interface TournamentInfo {
  id: string;
  name: string;
  tour: RapidTour | 'BOTH';
  surface: BaseSurface;
  indoor: boolean;
  level: 'G' | 'M' | 'A';
  city: string;
  countryCode: string;
  startDate: string;
  endDate: string;
  points: number;
  status: 'completed' | 'live' | 'upcoming';
  defendingChampAtp?: string;
  defendingChampWta?: string;
}

export interface ContextNewsItem {
  id: string;
  tour: RapidTour | 'BOTH';
  category: 'RETIREMENT_RECORD' | 'TOURNAMENT_CONTEXT' | 'EXTERNAL_NEWS_FEED' | 'WEATHER_CONDITIONS';
  title: string;
  summary: string;
  source: string;
  date: string;
  evidenceLevel: EvidenceLevel;
  affectedMarkets: string[];
  playerName?: string;
  tournamentName?: string;
}

export interface PropProjectionResult {
  market: RapidMarket;
  line: number;
  side: 'OVER' | 'UNDER';
  windowMean: number;
  fullMean: number;
  projectedValue: number;
  empiricalHitRatePct: number;
  modelProbPct: number;
  calibratedProbPct: number;
  edge: number;
  verdict: 'HIGH_VALUE' | 'FAVORABLE' | 'NEUTRAL' | 'DESFAVORABLE';
  signalTone: 'high' | 'medium' | 'low';
  surfaceDeltaPct: number;
  rankDeltaPct: number;
  workloadDeltaPct: number;
  restDeltaPct: number;
  totalDeltaPct: number;
  hits: number;
  misses: number;
  pushes: number;
  currentStreak: number;
  bestStreak: number;
  frequencyLabel: string;
  /** ATENAS-v2.0.0-rc1 metadata & uncertainty layer */
  engineVersion?: string;
  distributionUsed?: 'DP_EXACT' | 'NEGBIN' | 'POISSON' | 'TRUNC_NORMAL';
  pushProbPct?: number;
  wilsonLowPct?: number;
  wilsonHighPct?: number;
  effectiveSampleSize?: number;
  sigmaProj?: number;
  confidenceLabel?: 'ALTA' | 'MEDIA' | 'BAJA' | 'INSUFICIENTE';
  evWithPush?: number;
  breakEvenOdds?: number;
  kellyQuarterPct?: number;
  adnRegimeLabel?: 'ASCENSO' | 'ESTACIONARIO' | 'DECLIVE' | null;
  adnFatigueHours?: number;
  adnContextCapped?: boolean;
}
