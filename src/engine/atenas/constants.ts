import type { BaseSurface, RapidTour } from '../../types/rapid';

export const ATENAS_ENGINE_VERSION = 'ATENAS-v2.0.0-rc1' as const;

export type ConstantStatus = 'V1=' | 'V1~' | 'LIT' | 'NEW' | 'HP' | 'DOC';

export interface ConstantRegistryEntry {
  id: string;
  symbol: string;
  value: number | [number, number] | Record<string, number>;
  unit: string;
  status: ConstantStatus[];
  note: string;
}

/**
 * Full ATENAS-v2.0.0-rc1 Constants Registry (K-01 .. K-36, Vol. 2 Appendix A).
 * No magic numbers outside this registry.
 */
export const ATENAS_CONSTANTS = {
  // K-01: Barnett-Clarke return weight
  K_01_GAMMA_BC: 1.0,
  // K-02: Serve point probability safety bounds
  K_02_P_MIN: 0.44,
  K_02_P_MAX: 0.80,
  // K-03: Structural half-life (days): serve/return rates
  K_03_HALF_LIFE_STRUCTURAL_DAYS: 180,
  // K-04: Form half-life (days): results/breaks
  K_04_HALF_LIFE_FORM_DAYS: 60,
  // K-05: Default between-player SPW standard deviation (illustrative prior)
  K_05_TAU_SPW: 0.030,
  // K-06: Surface Elo blend pseudo-matches
  K_06_ELO_N0_SURFACE: 20,
  // K-07: Unified continuous Elo K(n) = 24 + 16 * exp(-n / 20)
  K_07_ELO_K_BASE: 24,
  K_07_ELO_K_BONUS: 16,
  K_07_ELO_K_DECAY: 20,
  // K-08: Tournament level K multipliers (G 1.15, M/PM/F 1.05, rest 1.0)
  K_08_ELO_MULT_G: 1.15,
  K_08_ELO_MULT_MF: 1.05,
  K_08_ELO_MULT_DEFAULT: 1.0,
  // K-09: Elo initial rating & scale
  K_09_ELO_INIT: 1500,
  K_09_ELO_SCALE: 400,
  // K-10: Monte Carlo iterations (path-dependent props only; exact DP otherwise)
  K_10_N_MC: 40000,
  // K-11: CUSUM (k, h) parameters
  K_11_CUSUM_K: 0.5,
  K_11_CUSUM_H: 4.0,
  K_11_CUSUM_H_HIGH_CONF: 5.0,
  // K-12: Regime R entry and exit hysteresis thresholds
  K_12_R_ENTER: 0.50,
  K_12_R_EXIT: 0.35,
  // K-13: EWMA windows
  K_13_EWMA_SHORT: 5,
  K_13_EWMA_LONG: 20,
  K_13_WINDOW_L: 20,
  // K-14: Min observations to publish R
  K_14_MIN_N_R: 10,
  // K-15: Floor factor on sigma_L
  K_15_SIGMA_FLOOR_MULT: 0.5,
  // K-16: Volatility window and min mean
  K_16_VOL_WINDOW: 10,
  K_16_VOL_MU_MIN: 1.0,
  // K-17: Matchup ratio coupling exponent alpha
  K_17_MATCHUP_ALPHA: 0.5,
  K_17_MATCHUP_MIN: 0.85,
  K_17_MATCHUP_MAX: 1.15,
  // K-18: Pseudo-expected scaling constant k_A
  K_18_MATCHUP_KA: 6.25,
  // K-19: Exponential fatigue decay rate lambda (1/day) -> half-life ln(2)/0.30 = 2.31d
  K_19_FATIGUE_LAMBDA: 0.30,
  // K-20: Fatigue rolling window (days)
  K_20_FATIGUE_WINDOW_DAYS: 14,
  // K-21: Fatigue baseline min sample (365d median/MAD)
  K_21_FATIGUE_BASE_DAYS: 365,
  K_21_FATIGUE_BASE_MIN_N: 30,
  // K-22: Context weights default to 0 until validated (LABEL_ONLY)
  K_22_DEFAULT_WEIGHT: 0,
  // K-23: Projection caps (mu +/-12%, sigma +25%)
  K_23_MU_CAP: 0.12,
  K_23_SIGMA_CAP: 0.25,
  // K-24: Step response shrinkage and min events
  K_24_SR_K: 4,
  K_24_SR_MIN_EVENTS: 3,
  // K-25: Negative Binomial overdispersion priors (phi)
  K_25_NB_PHI: {
    ACES: 0.16,
    DOUBLE_FAULTS: 0.20,
    BREAK_POINTS_CONVERTED: 0.22,
    TOTAL_GAMES: 0.12,
    TOTAL_SETS: 0.08,
    TIEBREAKS: 0.15,
  } as const,
  // K-26: Wilson z and Benjamini-Hochberg FDR q
  K_26_Z_WILSON: 1.96,
  K_26_Q_FDR: 0.10,
  // K-27: Fractional Kelly (quarter Kelly)
  K_27_KELLY_FRACTION: 0.25,
  // K-28: Calibration minimum sample sizes
  K_28_MIN_N_PLATT: 300,
  K_28_MIN_N_ISOTONIC: 1000,
  // K-31: Data freshness & active player threshold (days)
  K_31_MAX_DATA_AGE_DAYS: 365,
  K_31_ACTIVE_PLAYER_DAYS: 45,
  // K-32: Fatigue F percentile alert thresholds
  K_32_F_PCT_MODERATE: 70,
  K_32_F_PCT_ELEVATED: 85,
  K_32_F_PCT_CRITICAL: 95,
  // K-33: Adaptive regime thresholds
  K_33_Z_ROBUST_SPIKE: 2.0,
  K_33_VZ_HIGH: 1.0,
  K_33_CUSUM_PERSIST: 3,
  // K-34: Minimum complete matches for DNA profile publication
  K_34_DNA_MIN_MATCHES: 15,
  // K-35: Ace/DF ratio shrinkage constant k
  K_35_ACE_DF_K: 3,
  // K-36: Population percentile semantic cutoffs
  K_36_SEMANTIC_HIGH_PCT: 85,
  K_36_SEMANTIC_LOW_PCT: 15,
} as const;

export const CONSTANT_REGISTRY: ConstantRegistryEntry[] = [
  { id: 'K-01', symbol: 'γ_BC', value: 1.0, unit: 'adim.', status: ['NEW', 'HP'], note: 'Peso del resto en Barnett-Clarke.' },
  { id: 'K-02', symbol: '[p_min, p_max]', value: [0.44, 0.80], unit: 'prob.', status: ['V1='], note: 'Cotas de seguridad para probabilidad de saque.' },
  { id: 'K-03', symbol: 'h_estruct', value: 180, unit: 'días', status: ['HP'], note: 'Semivida de métricas estructurales (saque/resto).' },
  { id: 'K-04', symbol: 'h_forma', value: 60, unit: 'días', status: ['HP'], note: 'Semivida de métricas de forma (resultados/quiebres).' },
  { id: 'K-05', symbol: 'τ_SPW', value: 0.030, unit: 'prob.', status: ['HP'], note: 'Desvío entre jugadores de SPW verdadero.' },
  { id: 'K-06', symbol: 'n0_sup', value: 20, unit: 'partidos', status: ['HP'], note: 'Pseudo-partidos para mezcla de Elo por superficie.' },
  { id: 'K-07', symbol: 'K_Elo(n)', value: 24, unit: 'pts Elo', status: ['V1~', 'HP'], note: 'Calendario continuo K(n)=24+16·e^(-n/20).' },
  { id: 'K-08', symbol: 'mult_nivel', value: { G: 1.15, M: 1.05, PM: 1.05, F: 1.05, default: 1.0 }, unit: 'adim.', status: ['V1=', 'HP'], note: 'Multiplicador K por nivel de torneo.' },
  { id: 'K-09', symbol: 'Elo0, escala', value: [1500, 400], unit: 'pts Elo', status: ['LIT'], note: 'Rating Elo inicial y escala logística.' },
  { id: 'K-10', symbol: 'N_MC', value: 40000, unit: 'iter.', status: ['V1~'], note: 'Iteraciones MC solo para props dependientes de trayectoria.' },
  { id: 'K-11', symbol: 'CUSUM (k, h)', value: [0.5, 4.0], unit: 'σ', status: ['LIT'], note: 'Detector bilateral CUSUM (ARL0 ≈ 335 unilateral).' },
  { id: 'K-12', symbol: 'umbral R', value: [0.50, 0.35], unit: 'σ_L', status: ['DOC', 'NEW'], note: 'Entrada ±0.50 y histéresis de salida ±0.35.' },
  { id: 'K-13', symbol: 'N_corta, N_larga, L', value: { short: 5, long: 20, L: 20 }, unit: 'partidos', status: ['DOC'], note: 'Ventanas EWMA.' },
  { id: 'K-14', symbol: 'n_min(R)', value: 10, unit: 'partidos', status: ['NEW', 'HP'], note: 'Mínimo para publicar R.' },
  { id: 'K-15', symbol: 'σ_piso', value: 0.5, unit: 'mult.', status: ['NEW', 'HP'], note: 'Piso sobre σ_L = 0.5·σ_prior.' },
  { id: 'K-16', symbol: 'W_V, μ_min', value: [10, 1], unit: 'partidos', status: ['DOC', 'HP'], note: 'Ventana de volatilidad y media mínima.' },
  { id: 'K-17', symbol: 'α', value: 0.5, unit: 'exp.', status: ['HP'], note: 'Exponente del factor ratio Matchup.' },
  { id: 'K-18', symbol: 'k_A', value: 6.25, unit: 'adim.', status: ['NEW', 'HP'], note: 'Pseudo-esperado κ = k_A·μ_circuito.' },
  { id: 'K-19', symbol: 'λ_fatiga', value: 0.30, unit: '1/día', status: ['DOC'], note: 'Decaimiento exponencial de fatiga (semivida 2.31d).' },
  { id: 'K-20', symbol: 'ventana_F', value: 14, unit: 'días', status: ['V1='], note: 'Ventana de acumulación de fatiga F.' },
  { id: 'K-21', symbol: 'base_F', value: [365, 30], unit: 'días/n', status: ['NEW', 'HP'], note: 'Mediana/MAD de 365 días con n ≥ 30.' },
  { id: 'K-22', symbol: 'β, γ default', value: 0, unit: 'rel.', status: ['HP'], note: 'Peso cero por defecto hasta validar (LABEL_ONLY).' },
  { id: 'K-23', symbol: 'topes contexto', value: [0.12, 0.25], unit: 'rel.', status: ['DOC', 'NEW'], note: 'Tope μ ±12% y σ +25%.' },
  { id: 'K-24', symbol: 'k_SR, n_ev_min', value: [4, 3], unit: 'eventos', status: ['NEW', 'HP'], note: 'Encogimiento y mínimo de escalones SR.' },
  { id: 'K-25', symbol: 'φ NB priors', value: { ACES: 0.16, DF: 0.20, BP: 0.22, TOTAL_GAMES: 0.12, SETS: 0.08, TB: 0.15 }, unit: 'adim.', status: ['V1~'], note: 'Sobredispersión Binomial Negativa por mercado.' },
  { id: 'K-26', symbol: 'z_Wilson, q_FDR', value: [1.96, 0.10], unit: 'adim.', status: ['LIT', 'HP'], note: 'Wilson 95% y BH-FDR q=0.10.' },
  { id: 'K-27', symbol: 'Kelly fracc.', value: 0.25, unit: 'adim.', status: ['HP'], note: 'Un cuarto de Kelly.' },
  { id: 'K-28', symbol: 'n_min calib.', value: [300, 1000], unit: 'pred.', status: ['HP'], note: 'Mínimo para Platt (300) / isotónica (1000).' },
  { id: 'K-31', symbol: 'd_max, d_act', value: [365, 45], unit: 'días', status: ['NEW', 'HP'], note: 'Antigüedad máxima y umbral de jugador activo.' },
  { id: 'K-32', symbol: 'alertas F', value: { mod: 70, elev: 85, crit: 95 }, unit: 'pct', status: ['NEW', 'HP'], note: 'Cortes por percentil propio de fatiga F.' },
  { id: 'K-33', symbol: 'régimen', value: { zRobust: 2.0, vzHigh: 1.0, persist: 3 }, unit: 'σ/obs', status: ['NEW', 'HP'], note: 'Umbrales de régimen adaptativo.' },
  { id: 'K-34', symbol: 'n_min ADN', value: 15, unit: 'partidos', status: ['NEW', 'HP'], note: 'Mínimo de partidos para perfil ADN.' },
  { id: 'K-35', symbol: 'k_ratio', value: 3, unit: 'obs.', status: ['NEW', 'HP'], note: 'Encogimiento del cociente Ace/DF.' },
  { id: 'K-36', symbol: 'cortes sem.', value: [15, 85], unit: 'pct', status: ['NEW', 'HP'], note: 'Cortes semánticos P15/P85 por población.' },
];

export interface CircuitSurfaceBaseline {
  spw: number;
  rpw: number; // Always satisfies spw + rpw === 1 (PT-11)
  secondWon: number;
  aceRate: number;
  dfRate: number;
  acesPerMatch: number;
  source: 'empirical' | 'fallback';
}

/**
 * Separate ATP vs WTA baselines by surface strictly satisfying SPW + RPW = 1 (D-10 fix, PT-11).
 * Used as fallback whenever circuit x surface x year slice has fewer than 200 matches.
 */
export const DEFAULT_CIRCUIT_BASELINES: Record<
  RapidTour,
  Record<'All' | 'Hard' | 'Clay' | 'Grass', CircuitSurfaceBaseline>
> = {
  ATP: {
    All: { spw: 0.635, rpw: 0.365, secondWon: 0.515, aceRate: 0.080, dfRate: 0.035, acesPerMatch: 6.4, source: 'fallback' },
    Hard: { spw: 0.640, rpw: 0.360, secondWon: 0.520, aceRate: 0.085, dfRate: 0.036, acesPerMatch: 6.8, source: 'fallback' },
    Clay: { spw: 0.605, rpw: 0.395, secondWon: 0.495, aceRate: 0.048, dfRate: 0.031, acesPerMatch: 4.1, source: 'fallback' },
    Grass: { spw: 0.665, rpw: 0.335, secondWon: 0.535, aceRate: 0.105, dfRate: 0.037, acesPerMatch: 8.6, source: 'fallback' },
  },
  WTA: {
    All: { spw: 0.560, rpw: 0.440, secondWon: 0.455, aceRate: 0.042, dfRate: 0.052, acesPerMatch: 2.8, source: 'fallback' },
    Hard: { spw: 0.565, rpw: 0.435, secondWon: 0.460, aceRate: 0.045, dfRate: 0.053, acesPerMatch: 3.1, source: 'fallback' },
    Clay: { spw: 0.540, rpw: 0.460, secondWon: 0.440, aceRate: 0.026, dfRate: 0.047, acesPerMatch: 1.9, source: 'fallback' },
    Grass: { spw: 0.590, rpw: 0.410, secondWon: 0.480, aceRate: 0.062, dfRate: 0.051, acesPerMatch: 4.2, source: 'fallback' },
  },
};

export function getDefaultBaseline(
  tour: RapidTour,
  surface: BaseSurface | 'All'
): CircuitSurfaceBaseline {
  const key = surface === 'Hard' || surface === 'Clay' || surface === 'Grass' ? surface : 'All';
  return DEFAULT_CIRCUIT_BASELINES[tour][key];
}

/** Versioned match Ruleset contract (Vol. 2 §2.5, D-12 fix) */
export interface Ruleset {
  rulesetId: string;
  bestOf: 3 | 5;
  tbTarget: number;
  finalSetRule: 'TB' | 'ADVANTAGE';
  finalSetTbTarget: number | null;
  finalSetTbAtGames: number | null;
  noAdScoring: boolean;
  setTargetGames: 4 | 6;
  finalSetFormat: 'SET' | 'MATCH_TB10';
  validFrom: string;
  validTo: string | null;
  source: string;
}

export const RULESETS = {
  BO3_TB7_FINALTB7: {
    rulesetId: 'BO3_TB7_FINALTB7',
    bestOf: 3,
    tbTarget: 7,
    finalSetRule: 'TB',
    finalSetTbTarget: 7,
    finalSetTbAtGames: 6,
    noAdScoring: false,
    setTargetGames: 6,
    finalSetFormat: 'SET',
    validFrom: '2020-01-01',
    validTo: null,
    source: 'ATP/WTA standard tour',
  },
  BO5_TB7_FINALTB7: {
    rulesetId: 'BO5_TB7_FINALTB7',
    bestOf: 5,
    tbTarget: 7,
    finalSetRule: 'TB',
    finalSetTbTarget: 7,
    finalSetTbAtGames: 6,
    noAdScoring: false,
    setTargetGames: 6,
    finalSetFormat: 'SET',
    validFrom: '2020-01-01',
    validTo: null,
    source: 'Reference Bo5 TB7',
  },
  BO5_TB7_FINALTB10: {
    rulesetId: 'BO5_TB7_FINALTB10',
    bestOf: 5,
    tbTarget: 7,
    finalSetRule: 'TB',
    finalSetTbTarget: 10,
    finalSetTbAtGames: 6,
    noAdScoring: false,
    setTargetGames: 6,
    finalSetFormat: 'SET',
    validFrom: '2022-05-01',
    validTo: null,
    source: 'Grand Slam unified deciding 10-point TB',
  },
  BO5_ADVANTAGE: {
    rulesetId: 'BO5_ADVANTAGE',
    bestOf: 5,
    tbTarget: 7,
    finalSetRule: 'ADVANTAGE',
    finalSetTbTarget: null,
    finalSetTbAtGames: null,
    noAdScoring: false,
    setTargetGames: 6,
    finalSetFormat: 'SET',
    validFrom: '1970-01-01',
    validTo: '2022-04-30',
    source: 'Historical advantage final set',
  },
  FAST4: {
    rulesetId: 'FAST4',
    bestOf: 3,
    tbTarget: 5,
    finalSetRule: 'TB',
    finalSetTbTarget: 5,
    finalSetTbAtGames: 3,
    noAdScoring: true,
    setTargetGames: 4,
    finalSetFormat: 'SET',
    validFrom: '2015-01-01',
    validTo: null,
    source: 'Fast4 exhibition format',
  },
  LAVER_CUP: {
    rulesetId: 'LAVER_CUP',
    bestOf: 3,
    tbTarget: 7,
    finalSetRule: 'TB',
    finalSetTbTarget: 10,
    finalSetTbAtGames: 6,
    noAdScoring: false,
    setTargetGames: 6,
    finalSetFormat: 'MATCH_TB10',
    validFrom: '2017-01-01',
    validTo: null,
    source: 'Laver Cup deciding 10-point match tie-break',
  },
} as const satisfies Record<string, Ruleset>;

export function resolveRuleset(
  bestOf: 3 | 5,
  tournamentLevel?: string,
  tournamentId?: string
): Ruleset {
  if (tournamentId && tournamentId.toUpperCase().includes('LAVER')) {
    return RULESETS.LAVER_CUP;
  }
  if (bestOf === 5) {
    return tournamentLevel === 'G' ? RULESETS.BO5_TB7_FINALTB10 : RULESETS.BO5_TB7_FINALTB7;
  }
  return RULESETS.BO3_TB7_FINALTB7;
}

/** Unified ATENAS RivalTier (Vol. 3 §3.16) */
export type AtenasRivalTier = 'T10' | 'T20' | 'T50' | 'T100' | 'T100P';

export const ATENAS_RIVAL_TIER_LABELS: Record<AtenasRivalTier, string> = {
  T10: 'Top 1–10',
  T20: 'Top 11–20',
  T50: 'Top 21–50',
  T100: 'Top 51–100',
  T100P: '100+ / sin ranking',
};

/** 8 new ADN Dinámico context indicators (Vol. 4 §4.7, total catalog 53 -> 61) */
export interface AdnDynamicIndicatorMeta {
  code: string;
  statsMetricId: string;
  key: string;
  label: string;
  formula: string;
  readingRule: string;
  nullCondition: string;
  range: string;
  status: 'NEW';
  weightStatus: 'LABEL_ONLY' | 'ACTIVE';
}

export const ADN_DYNAMIC_INDICATORS: ReadonlyArray<AdnDynamicIndicatorMeta> = [
  {
    code: 'A1',
    statsMetricId: 'ADN_REGIME_R',
    key: 'adnRegimeR',
    label: 'Índice de régimen (R)',
    formula: '(EWMA₅ − EWMA₂₀) / σ₂₀',
    readingRule: '> +0.5 ascenso · entre −0.5 y +0.5 meseta · < −0.5 declive (salida ±0.35)',
    nullCondition: 'Menos de 10 partidos',
    range: '-3 a 3 (R_c ∈ [-1, 1])',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A2',
    statsMetricId: 'ADN_VOLATILITY_V',
    key: 'adnVolatility',
    label: 'Volatilidad conductual (V)',
    formula: 'σ / μ (últimos 10)',
    readingRule: 'Alto = perfil errático; ensancha la banda σ sin mover la media',
    nullCondition: 'Media < 1 o menos de 6 partidos',
    range: '0–1.5',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A3',
    statsMetricId: 'ADN_WINDOW_BIAS',
    key: 'adnMuAdj',
    label: 'Sesgo de ventana (μ_adj)',
    formula: '(n·μ_ventana + k·μ_prior) / (n + k)',
    readingRule: 'Con muestra chica manda el prior; con muestra grande, la ventana',
    nullCondition: 'Sin prior del circuito',
    range: 'Según métrica',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A4',
    statsMetricId: 'ADN_MATCHUP',
    key: 'adnMatchupFactor',
    label: 'Acoplamiento de estilos (Matchup)',
    formula: 'clip(A_rival^α, 0.85, 1.15)',
    readingRule: '> 1 el rival concede más de lo habitual; < 1 concede menos',
    nullCondition: 'Rival con muestra insuficiente',
    range: '0.85x–1.15x',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A5',
    statsMetricId: 'ADN_FATIGUE_F',
    key: 'adnFatigueF',
    label: 'Fatiga acumulada (F)',
    formula: 'Σ Carga·e^(−λ·días), λ = 0.30',
    readingRule: 'Por encima de lo habitual del propio jugador (F_z > 0) penaliza suave',
    nullCondition: 'Sin marca de fecha/hora válida',
    range: '0–12h eq.',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A6',
    statsMetricId: 'ADN_STEP_RESPONSE',
    key: 'adnStepResponse',
    label: 'Step response (SR)',
    formula: 'μ(primeros 1–2 tras escalón) − μ_base',
    readingRule: 'Negativo = arranque frío; cerca de 0 = estabiliza rápido',
    nullCondition: 'Sin escalón real o < 3 escalones',
    range: 'Según métrica',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A7',
    statsMetricId: 'ADN_MU_PROJ',
    key: 'adnMuProj',
    label: 'Media proyectada (μ_proj)',
    formula: 'μ_adj · FactorMatchup · (1 + C), C ∈ [−12%, +12%]',
    readingRule: 'Alimenta la distribución exacta o Binomial Negativa contra la línea',
    nullCondition: 'Sin μ_adj disponible',
    range: 'Según métrica',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
  {
    code: 'A8',
    statsMetricId: 'ADN_SIGMA_PROJ',
    key: 'adnSigmaProj',
    label: 'Dispersión proyectada (σ_proj)',
    formula: 'σ_base · (1 + min(0.25, γ_V·V_z + γ_F·F_c))',
    readingRule: 'Solo ensancha la incertidumbre hasta un tope de +25%',
    nullCondition: 'Sin dispersión base',
    range: 'Según métrica',
    status: 'NEW',
    weightStatus: 'LABEL_ONLY',
  },
];

export const ROUND_ORDER_MAP: Record<string, number> = {
  Q1: 1,
  Q2: 2,
  Q3: 3,
  RR: 10,
  R128: 20,
  R64: 30,
  R32: 40,
  R16: 50,
  QF: 60,
  SF: 70,
  BR: 75,
  F: 80,
};
