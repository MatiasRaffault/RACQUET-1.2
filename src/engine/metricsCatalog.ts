import type {
  DataAnalyticsSubTab,
  DataBetSubTab,
  MetricDefinition,
  MetricSemanticTone,
  PlayerPropsMode,
  RankingStatsWindowKey,
  RapidTour,
} from '../types/rapid';
import { ADN_DYNAMIC_INDICATORS, ATENAS_CONSTANTS } from './atenas/constants';

export { ADN_DYNAMIC_INDICATORS };
export const ATENAS_TOTAL_CATALOG_COUNT = 61; // 19 Data Bet + 28 Data Analytics + 6 legacy + 8 ADN Dinámico

export const WINDOW_ELIGIBILITY: Record<
  RankingStatsWindowKey,
  { minMatches: number; minObservedSample: number; label: string; shortLabel: string; maxCount: number }
> = {
  U5: { minMatches: 5, minObservedSample: 4, label: 'U5', shortLabel: 'U5', maxCount: 5 },
  U10: { minMatches: 10, minObservedSample: 8, label: 'U10', shortLabel: 'U10', maxCount: 10 },
  U15: { minMatches: 15, minObservedSample: 12, label: 'U15', shortLabel: 'U15', maxCount: 15 },
  U20: { minMatches: 20, minObservedSample: 16, label: 'U20', shortLabel: 'U20', maxCount: 20 },
  SEASON: { minMatches: 5, minObservedSample: 5, label: 'Temporada', shortLabel: 'Temp', maxCount: 999 },
  ALL: { minMatches: 10, minObservedSample: 10, label: 'Histórico', shortLabel: 'Hist', maxCount: 9999 },
};

export const HISTORICAL_MIN_DISTINCT_YEARS = 3;

export const RANKING_BINARY_KEYS = new Set<string>([
  'winRatePct',
  'lossRatePct',
  'winASetPct',
  'winFirstSetPct',
  'winStraightSetsPct',
  'winBagelSetPct',
  'winFromBehindPct',
]);

export const DATA_BET_SUBTABS: Array<{ id: DataBetSubTab; label: string }> = [
  { id: 'RESUMEN_BET', label: 'Resumen Bet' },
  { id: 'SAQUE_QUIEBRE', label: 'Saque y Quiebre' },
  { id: 'JUEGOS_HANDICAP', label: 'Juegos y Hándicap' },
  { id: 'SETS_RESULTADOS', label: 'Sets y Resultados' },
];

export const DATA_ANALYTICS_SUBTABS: Array<{ id: DataAnalyticsSubTab; label: string }> = [
  { id: 'CORE', label: 'Core' },
  { id: 'SAQUE', label: 'Saque' },
  { id: 'RESTO', label: 'Resto' },
  { id: 'MODEL', label: 'Model' },
];

/** Exact 19 Data Bet metrics from PDF Section 4.3 */
export const DATA_BET_METRICS: MetricDefinition[] = [
  {
    key: 'acesPerMatch',
    statsMetricId: 'ACES',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    label: 'Aces',
    shortLabel: 'Aces',
    unitLabel: 'Aces / part.',
    format: 'num1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'Total aces / Partidos con boxscore',
    description: 'Promedio de aces conectados por partido finalizado.',
    atpBenchmark: 5.5,
    wtaBenchmark: 2.5,
    ringMax: 22,
  },
  {
    key: 'doubleFaultsPerMatch',
    statsMetricId: 'DOUBLE_FAULTS',
    mode: 'DATA_BET',
    subTab: 'SAQUE_QUIEBRE',
    label: 'Dobles faltas',
    shortLabel: 'DF',
    unitLabel: 'DF / part.',
    format: 'num1',
    sortDir: 'asc',
    formulaHint: 'Total DF / Partidos con boxscore',
    description: 'Promedio de dobles faltas cometidas por partido.',
    atpBenchmark: 2.5,
    wtaBenchmark: 3.5,
    ringMax: 8,
  },
  {
    key: 'breaksPerMatch',
    statsMetricId: 'BREAK_POINTS_CONVERTED',
    mode: 'DATA_BET',
    subTab: 'SAQUE_QUIEBRE',
    label: 'Quiebres',
    shortLabel: 'Quiebres',
    unitLabel: 'Quieb. / part.',
    format: 'num1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'Total quiebres concretados / Partidos con boxscore',
    description: 'Juegos al resto quebrados por partido.',
    atpBenchmark: 2.5,
    wtaBenchmark: 3.5,
    ringMax: 6,
  },
  {
    key: 'firstBreakPct',
    statsMetricId: 'FIRST_BREAK',
    mode: 'DATA_BET',
    subTab: 'SAQUE_QUIEBRE',
    label: '1º Quiebre',
    shortLabel: '1º Quieb.',
    unitLabel: '% 1º quiebre',
    format: 'pct',
    sortDir: 'desc',
    formulaHint: 'h_A(1−h_B) / (1−h_A·h_B) con orden de saque',
    description: 'Probabilidad exacta de lograr el primer quiebre considerando el orden de servicio.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
    atenasStatus: 'FIX',
  },
  {
    key: 'firstPointPct',
    statsMetricId: 'FIRST_POINT',
    mode: 'DATA_BET',
    subTab: 'SAQUE_QUIEBRE',
    label: '1º Punto',
    shortLabel: '1º Pto',
    unitLabel: '% 1º punto',
    format: 'pct',
    sortDir: 'desc',
    formulaHint: 'a si saca primero · 1−b si resta primero (prom. 50/50)',
    description: 'Probabilidad del primer punto del partido según quién inicia al servicio.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
    atenasStatus: 'FIX',
  },
  {
    key: 'totalGamesPerMatch',
    statsMetricId: 'TOTAL_GAMES',
    mode: 'DATA_BET',
    subTab: 'JUEGOS_HANDICAP',
    label: 'Total juegos',
    shortLabel: 'J. Partido',
    unitLabel: 'Juegos / part.',
    format: 'num1',
    sortDir: 'desc',
    formulaHint: '(Games jug. + Games rival) / Finalizados',
    description: 'Volumen total de juegos disputados por partido.',
    atpBenchmark: 21.5,
    wtaBenchmark: 20.5,
    ringMax: 36,
  },
  {
    key: 'playerGamesPerMatch',
    statsMetricId: 'PLAYER_GAMES',
    mode: 'DATA_BET',
    subTab: 'JUEGOS_HANDICAP',
    label: 'Juegos jugador',
    shortLabel: 'J. Jugador',
    unitLabel: 'J. propios / part.',
    format: 'num1',
    sortDir: 'desc',
    formulaHint: 'Total games ganados / Finalizados',
    description: 'Promedio de juegos ganados por el jugador.',
    atpBenchmark: 12.5,
    wtaBenchmark: 11.5,
    ringMax: 20,
  },
  {
    key: 'gameHandicapAvg',
    statsMetricId: 'GAME_HANDICAP',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    label: 'Hándicap',
    shortLabel: 'Hánd.',
    unitLabel: 'Hándicap prom.',
    format: 'signed',
    sortDir: 'desc',
    isHandicap: true,
    defaultVisible: true,
    formulaHint: 'Prom(Games ganados - Games perdidos)',
    description: 'Diferencial promedio de juegos a favor o en contra.',
    atpBenchmark: 0,
    wtaBenchmark: 0,
    ringMax: 10,
  },
  {
    key: 'firstSetGamesPerMatch',
    statsMetricId: 'FIRST_SET_GAMES',
    mode: 'DATA_BET',
    subTab: 'JUEGOS_HANDICAP',
    label: 'Juegos 1er set',
    shortLabel: 'J. 1º Set',
    unitLabel: 'Juegos 1º set',
    format: 'num1',
    sortDir: 'desc',
    formulaHint: 'Games totales Set 1 / Con parciales',
    description: 'Cantidad promedio de juegos en el primer set.',
    atpBenchmark: 9.5,
    wtaBenchmark: 9.5,
    ringMax: 13,
  },
  {
    key: 'totalSetsPerMatch',
    statsMetricId: 'TOTAL_SETS',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Sets jugados',
    shortLabel: 'Sets Jug.',
    unitLabel: 'Sets / part.',
    format: 'num1',
    sortDir: 'desc',
    formulaHint: 'Total sets disputados / Finalizados',
    description: 'Duración promedio en sets por encuentro.',
    atpBenchmark: 2.5,
    wtaBenchmark: 2.5,
    ringMax: 4.2,
  },
  {
    key: 'winRatePct',
    statsMetricId: 'WIN_MATCH',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    label: 'Ganará',
    shortLabel: 'Gan %',
    unitLabel: '% victorias',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    defaultVisible: true,
    formulaHint: 'Victorias / Partidos oficiales × 100',
    description: 'Porcentaje de victorias en la muestra activa.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
  },
  {
    key: 'lossRatePct',
    statsMetricId: 'LOSE_MATCH',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Perderá',
    shortLabel: 'Pérd. %',
    unitLabel: '% derrotas',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Derrotas / Oficiales × 100',
    description: 'Porcentaje de derrotas en la muestra activa.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
  },
  {
    key: 'winASetPct',
    statsMetricId: 'WIN_A_SET',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Gana ≥1 set',
    shortLabel: '≥1 Set',
    unitLabel: '% ≥1 set',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Partidos ≥1 set ganado / Finalizados × 100',
    description: 'Frecuencia con la que gana al menos un set.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
  },
  {
    key: 'winFirstSetPct',
    statsMetricId: 'WIN_FIRST_SET',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Gana 1º set',
    shortLabel: 'G. 1ºS',
    unitLabel: '% 1º set',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Primeros sets ganados / Finalizados × 100',
    description: 'Porcentaje de victorias en el primer parcial.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
  },
  {
    key: 'winStraightSetsPct',
    statsMetricId: 'WIN_STRAIGHT_SETS',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Sin perder set',
    shortLabel: 'Sin Set',
    unitLabel: '% sin ceder set',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Victorias 0 sets cedidos / Finalizados × 100',
    description: 'Frecuencia de triunfos en sets corridos.',
    atpBenchmark: 50,
    wtaBenchmark: 50,
    ringMax: 100,
  },
  {
    key: 'winBagelSetPct',
    statsMetricId: 'WIN_BAGEL_SET',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Ganará a cero',
    shortLabel: 'A Cero',
    unitLabel: '% set 6-0',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Partidos ≥1 set 6-0 ganado / Finalizados × 100',
    description: 'Porcentaje de partidos donde logra un rosco (6-0).',
    atpBenchmark: 5,
    wtaBenchmark: 8,
    ringMax: 50,
  },
  {
    key: 'winFromBehindPct',
    statsMetricId: 'WIN_FROM_BEHIND',
    mode: 'DATA_BET',
    subTab: 'SETS_RESULTADOS',
    label: 'Remontada',
    shortLabel: 'Remont.',
    unitLabel: '% remontadas',
    format: 'pct',
    sortDir: 'desc',
    isBinary: true,
    formulaHint: 'Victorias tras ir abajo en sets / Finalizados × 100',
    description: 'Victorias logradas luego de ceder el primer set.',
    atpBenchmark: 15,
    wtaBenchmark: 15,
    ringMax: 60,
  },
  {
    key: 'tiebreaksPerMatch',
    statsMetricId: 'TIEBREAKS',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    label: 'Tiebreaks',
    shortLabel: 'TB/P',
    unitLabel: 'TB / part.',
    format: 'num2',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'Tie-breaks disputados / Finalizados',
    description: 'Promedio de tie-breaks jugados por encuentro.',
    atpBenchmark: 0.5,
    wtaBenchmark: 0.5,
    ringMax: 1.6,
  },
  {
    key: 'fatigue14dHours',
    statsMetricId: 'CUMULATIVE_FATIGUE',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    label: 'Fatiga 14d',
    shortLabel: 'Fat 14d',
    unitLabel: 'Horas (14d)',
    format: 'hours',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'Suma minutos oficiales 14d previos / 60',
    description: 'Carga acumulada en cancha durante los últimos 14 días.',
    atpBenchmark: 4.5,
    wtaBenchmark: 3.5,
    ringMax: 20,
  },
];

/** Exact 28 Data Analytics metrics from PDF Section 4.4 */
export const DATA_ANALYTICS_METRICS: MetricDefinition[] = [
  // CORE (7)
  {
    key: 'eloSurface',
    statsMetricId: 'ANALYTICS_ELO_SURFACE',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: 'Elo Sup.',
    shortLabel: 'Elo Sup.',
    unitLabel: 'Rating Elo',
    format: 'int',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'E_self = 1/(1+10^((R_opp−R_self)/400)); K(n)=24+16·e^(−n/20)',
    description: 'Rating Elo unificado ajustado a la superficie filtrada (escala K continua).',
    atpBenchmark: 1800,
    wtaBenchmark: 1750,
    ringMax: 2300,
    atenasStatus: 'FIX',
  },
  {
    key: 'dominanceRatio',
    statsMetricId: 'ANALYTICS_DR',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: 'DR',
    shortLabel: 'DR',
    unitLabel: 'Ratio RPW/(1-SPW)',
    format: 'num2',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'RPW / (1 - SPW)',
    description: 'Ratio de dominancia entre resto y puntos perdidos al saque.',
    atpBenchmark: 1.1,
    wtaBenchmark: 1.1,
    ringMax: 1.8,
  },
  {
    key: 'spwPct',
    statsMetricId: 'ANALYTICS_SPW',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: 'SPW',
    shortLabel: 'SPW',
    unitLabel: '% pts saque',
    format: 'pct1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: '(1stWon + 2ndWon) / svpt × 100',
    description: 'Porcentaje total de puntos ganados con el servicio.',
    atpBenchmark: 65,
    wtaBenchmark: 58,
    ringMax: 85,
  },
  {
    key: 'rpwPct',
    statsMetricId: 'ANALYTICS_RPW',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: 'RPW',
    shortLabel: 'RPW',
    unitLabel: '% pts resto',
    format: 'pct1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: '(oppSvpt - oppSvWon) / oppSvpt × 100',
    description: 'Porcentaje total de puntos ganados al resto.',
    atpBenchmark: 38,
    wtaBenchmark: 44,
    ringMax: 58,
  },
  {
    key: 'tpwPct',
    statsMetricId: 'ANALYTICS_TPW',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: 'TPW',
    shortLabel: 'TPW',
    unitLabel: '% pts totales',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: '(svWon + retWon) / (svpt + oppSvpt) × 100',
    description: 'Porcentaje global de puntos ganados.',
    atpBenchmark: 52,
    wtaBenchmark: 52,
    ringMax: 65,
  },
  {
    key: 'holdPct',
    statsMetricId: 'ANALYTICS_HOLD_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: '% Hold',
    shortLabel: '% Hold',
    unitLabel: '% holds',
    format: 'pct1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'clamp(1 - (bpFaced - bpSaved) / SvGms, 0, 1) × 100',
    description: 'Porcentaje de juegos de servicio sostenidos.',
    atpBenchmark: 82.5,
    wtaBenchmark: 72.5,
    ringMax: 100,
  },
  {
    key: 'breakPct',
    statsMetricId: 'ANALYTICS_BREAK_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    label: '% Break',
    shortLabel: '% Break',
    unitLabel: '% breaks',
    format: 'pct1',
    sortDir: 'desc',
    defaultVisible: true,
    formulaHint: 'clamp((oppBpFaced - oppBpSaved) / oppSvGms, 0, 1) × 100',
    description: 'Porcentaje de juegos al resto quebrados.',
    atpBenchmark: 22.5,
    wtaBenchmark: 35,
    ringMax: 55,
  },
  // SAQUE (9)
  {
    key: 'firstServeInPct',
    statsMetricId: 'ANALYTICS_FIRST_IN_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: '% 1º In',
    shortLabel: '% 1º In',
    unitLabel: '% primeros',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: '1stIn / svpt × 100',
    description: 'Porcentaje de primeros servicios puestos en juego.',
    atpBenchmark: 62,
    wtaBenchmark: 62,
    ringMax: 80,
  },
  {
    key: 'firstServeWonPct1',
    statsMetricId: 'ANALYTICS_FIRST_WON_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: '% 1º Won',
    shortLabel: '% 1º Won',
    unitLabel: '% gan. 1º',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: '1stWon / 1stIn × 100',
    description: 'Efectividad al ganar puntos con el primer servicio.',
    atpBenchmark: 73,
    wtaBenchmark: 66,
    ringMax: 90,
  },
  {
    key: 'secondServeWonPct1',
    statsMetricId: 'ANALYTICS_SECOND_WON_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: '% 2º Won',
    shortLabel: '% 2º Won',
    unitLabel: '% gan. 2º',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: '2ndWon / (svpt - 1stIn) × 100',
    description: 'Efectividad al ganar puntos con el segundo servicio.',
    atpBenchmark: 52,
    wtaBenchmark: 46,
    ringMax: 70,
  },
  {
    key: 'secondServePenaltyPct',
    statsMetricId: 'ANALYTICS_SECOND_PUNISH',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: '2º Castigo',
    shortLabel: '2º Cast.',
    unitLabel: 'Δ vs media',
    format: 'signedPct1',
    sortDir: 'desc',
    formulaHint: '(2ndWonRate - baseline.avgSecondServeWonRate) × 100',
    description: 'Castigo o ventaja en puntos de segundo servicio frente al circuito.',
    atpBenchmark: 0,
    wtaBenchmark: 0,
    ringMax: 15,
  },
  {
    key: 'acePct',
    statsMetricId: 'ANALYTICS_ACE_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: 'Ace %',
    shortLabel: 'Ace %',
    unitLabel: '% aces',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'ace / svpt × 100',
    description: 'Proporción de aces sobre puntos totales al saque.',
    atpBenchmark: 8,
    wtaBenchmark: 4,
    ringMax: 28,
  },
  {
    key: 'dfPct',
    statsMetricId: 'ANALYTICS_DF_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: 'DF %',
    shortLabel: 'DF %',
    unitLabel: '% dobles faltas',
    format: 'pct1',
    sortDir: 'asc',
    formulaHint: 'df / svpt × 100',
    description: 'Proporción de dobles faltas sobre puntos totales al saque.',
    atpBenchmark: 3.5,
    wtaBenchmark: 5,
    ringMax: 10,
  },
  {
    key: 'aceToDfRatio',
    statsMetricId: 'ANALYTICS_ACE_DF_RATIO',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: 'Ace/DF',
    shortLabel: 'Ace/DF',
    unitLabel: 'Ratio Ace/DF',
    format: 'num2',
    sortDir: 'desc',
    formulaHint: '(ace + k) / (df + k) con k = 3',
    description: 'Relación encogida entre aces generados y dobles faltas cometidas (estable con pocas DF).',
    atpBenchmark: 2,
    wtaBenchmark: 1,
    ringMax: 9,
    atenasStatus: 'FIX',
  },
  {
    key: 'netServeIndexPct',
    statsMetricId: 'ANALYTICS_ISN',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: 'ISN',
    shortLabel: 'ISN',
    unitLabel: 'Índice neto',
    format: 'signedPct1',
    sortDir: 'desc',
    formulaHint: '(ace - df) / svpt × 100',
    description: 'Índice de Servicio Neto: ganancia limpia por aces menos dobles faltas.',
    atpBenchmark: 4,
    wtaBenchmark: 0,
    ringMax: 22,
  },
  {
    key: 'serveDependencePct',
    statsMetricId: 'ANALYTICS_SERVE_DEP',
    mode: 'DATA_ANALYTICS',
    subTab: 'SAQUE',
    label: 'Dep. Saque',
    shortLabel: 'Dep. Saq.',
    unitLabel: '% dep. saque',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'tpwServePtsWon / tpwPlayerPtsWon × 100',
    description: 'Proporción de los puntos ganados que provienen del servicio.',
    atpBenchmark: 62,
    wtaBenchmark: 56,
    ringMax: 80,
  },
  // RESTO (5)
  {
    key: 'bpConvertedPct1',
    statsMetricId: 'ANALYTICS_BP_CONV_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'RESTO',
    label: 'BP Conv.%',
    shortLabel: 'BP Conv.',
    unitLabel: '% BP conv.',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: '(oppBpFaced - oppBpSaved) / oppBpFaced × 100',
    description: 'Eficiencia al convertir oportunidades de quiebre.',
    atpBenchmark: 40,
    wtaBenchmark: 45,
    ringMax: 65,
  },
  {
    key: 'bpSavedPct',
    statsMetricId: 'ANALYTICS_BP_SAVED_PCT',
    mode: 'DATA_ANALYTICS',
    subTab: 'RESTO',
    label: 'BP Salv.%',
    shortLabel: 'BP Salv.',
    unitLabel: '% BP salv.',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'bpSaved / bpFaced × 100',
    description: 'Capacidad de salvar puntos de quiebre en contra.',
    atpBenchmark: 60,
    wtaBenchmark: 55,
    ringMax: 85,
  },
  {
    key: 'bpGeneratedPerReturnGame',
    statsMetricId: 'ANALYTICS_BP_GEN_PER_GAME',
    mode: 'DATA_ANALYTICS',
    subTab: 'RESTO',
    label: 'BP Gen/Gm',
    shortLabel: 'BP/Gm',
    unitLabel: 'BP por game',
    format: 'num2',
    sortDir: 'desc',
    formulaHint: 'oppBpFaced / oppSvGms',
    description: 'Presión ejercida generando oportunidades de quiebre por juego.',
    atpBenchmark: 0.6,
    wtaBenchmark: 0.9,
    ringMax: 1.5,
  },
  {
    key: 'breakEfficiencyPct',
    statsMetricId: 'ANALYTICS_BREAK_EFF',
    mode: 'DATA_ANALYTICS',
    subTab: 'RESTO',
    label: 'Efic. Break',
    shortLabel: 'Efic. Brk',
    unitLabel: '% efic. break',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'Alias de BP Conv.% (deprecada en modelos)',
    description: 'Alias exacto de BP Conv.% conservado solo para compatibilidad visual.',
    atpBenchmark: 40,
    wtaBenchmark: 45,
    ringMax: 65,
    atenasStatus: 'DEPRECATE',
    deprecatedBy: 'bpConvertedPct1',
  },
  {
    key: 'bpPressureDeltaPct',
    statsMetricId: 'ANALYTICS_BP_PRESSURE',
    mode: 'DATA_ANALYTICS',
    subTab: 'RESTO',
    label: 'Presión BP',
    shortLabel: 'Pres. BP',
    unitLabel: 'Δ presión BP',
    format: 'signedPct1',
    sortDir: 'desc',
    formulaHint: 'bpConvertedPct1 - breakPct',
    description: 'Diferencial de ejecución bajo presión respecto al promedio de quiebres.',
    atpBenchmark: 15,
    wtaBenchmark: 10,
    ringMax: 35,
  },
  // MODEL (7)
  {
    key: 'spwAdjPct',
    statsMetricId: 'ANALYTICS_SPW_ADJ',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'SPW Adj.',
    shortLabel: 'SPW Adj.',
    unitLabel: '% SPW ajust.',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'SPW + (RPW_rival − g_t) · aditiva (inversa Barnett-Clarke)',
    description: 'Puntos ganados al saque corregidos de forma aditiva por la fuerza de resto rival.',
    atpBenchmark: 64,
    wtaBenchmark: 56,
    ringMax: 85,
    atenasStatus: 'FIX',
  },
  {
    key: 'rpwAdjPct',
    statsMetricId: 'ANALYTICS_RPW_ADJ',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'RPW Adj.',
    shortLabel: 'RPW Adj.',
    unitLabel: '% RPW ajust.',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'RPW + (SPW_rival − f_t) · aditiva (inversa Barnett-Clarke)',
    description: 'Puntos ganados al resto corregidos de forma aditiva por la fuerza de saque rival.',
    atpBenchmark: 36,
    wtaBenchmark: 44,
    ringMax: 58,
    atenasStatus: 'FIX',
  },
  {
    key: 'holdDeltaPct',
    statsMetricId: 'ANALYTICS_HOLD_DELTA',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'Hold Δ',
    shortLabel: 'Hold Δ',
    unitLabel: 'Δ vs Markov',
    format: 'signedPct1',
    sortDir: 'desc',
    formulaHint: '(holdRate − gameHoldClosed(spw)) × 100',
    description: 'Sostenimiento de saque real menos la probabilidad exacta de hold.',
    atpBenchmark: 0,
    wtaBenchmark: 0,
    ringMax: 12,
    atenasStatus: 'KEEP',
  },
  {
    key: 'aceAdjMultiplier',
    statsMetricId: 'ANALYTICS_ACE_ADJ',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'Ace Adj.',
    shortLabel: 'Ace Adj.',
    unitLabel: 'Multiplicador',
    format: 'mult2',
    sortDir: 'desc',
    formulaHint: '(O_j + κ) / (E_j + κ) · κ = 6.25·μ_circuito',
    description: 'Multiplicador encogido de generación de aces frente a la tasa cedida por rivales.',
    atpBenchmark: 1,
    wtaBenchmark: 1,
    ringMax: 3,
    atenasStatus: 'FIX',
  },
  {
    key: 'clutchIndexPct',
    statsMetricId: 'ANALYTICS_CLUTCH_INDEX',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'Índ. Clutch',
    shortLabel: 'Clutch',
    unitLabel: 'Δ obs−esp (pp)',
    format: 'signedPct1',
    sortDir: 'desc',
    formulaHint: '(observado − esperado[SPW,RPW]) × 100 con z-score',
    description: 'Contraste estadístico en puntos de quiebre frente al rendimiento esperado al saque y resto.',
    atpBenchmark: 0,
    wtaBenchmark: 0,
    ringMax: 20,
    atenasStatus: 'FIX',
  },
  {
    key: 'setFatiguePct',
    statsMetricId: 'ANALYTICS_FATIGUE_SET',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'Fatiga Set',
    shortLabel: 'Fat. Set',
    unitLabel: 'Δ set decisivo',
    format: 'signedPct1',
    sortDir: 'asc',
    formulaHint: 'SPW Set 1 − SPW Set decisivo (null honesto)',
    description: 'No disponible sin parciales por set oficiales.',
    atpBenchmark: 0,
    wtaBenchmark: 0,
    atenasStatus: 'NULL',
    unavailableReason: 'Requiere estadísticas de servicio desglosadas por set (ATP/Infosys), no presentes en los boxscores oficiales por partido.',
  },
  {
    key: 'servePlusOnePct',
    statsMetricId: 'ANALYTICS_SERVE_PLUS_ONE',
    mode: 'DATA_ANALYTICS',
    subTab: 'MODEL',
    label: 'Saque +1',
    shortLabel: 'Saq. +1',
    unitLabel: '% rally 0-4',
    format: 'pct1',
    sortDir: 'desc',
    formulaHint: 'Pts rallies 0–4 golpes / Total rallies 0–4 (null honesto)',
    description: 'No disponible sin longitud de rally oficial.',
    atpBenchmark: 60,
    wtaBenchmark: 55,
    atenasStatus: 'NULL',
    unavailableReason: 'Requiere datos de longitud de rally 0–4 golpes (Match Charting Project), no disponibles en el feed oficial actual.',
  },
];

export const ALL_METRICS: MetricDefinition[] = [...DATA_BET_METRICS, ...DATA_ANALYTICS_METRICS];

export const METRICS_BY_KEY: Record<string, MetricDefinition> = Object.fromEntries(
  ALL_METRICS.map((m) => [m.key, m])
);

export function getMetricsForMode(mode: PlayerPropsMode): MetricDefinition[] {
  return mode === 'DATA_BET' ? DATA_BET_METRICS : DATA_ANALYTICS_METRICS;
}

export function getMetricDef(key: string): MetricDefinition {
  return METRICS_BY_KEY[key] ?? DATA_BET_METRICS[0];
}

/** Exact formatting rules from PDF Section 4.2 */
export function formatRankingMetricValue(
  value: number | null | undefined,
  format: MetricDefinition['format'],
  mode: PlayerPropsMode = 'DATA_BET'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return mode === 'DATA_ANALYTICS' ? '—' : 'N/D';
  }
  switch (format) {
    case 'rank':
      return `#${Math.round(value)}`;
    case 'int':
      return `${Math.round(value)}`;
    case 'pct':
      return `${Math.round(value)}%`;
    case 'pct1':
      return `${value.toFixed(1)}%`;
    case 'signedPct1':
      return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
    case 'num1':
      return value.toFixed(1);
    case 'num2':
      return value.toFixed(2);
    case 'signed':
      return `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
    case 'hours':
      return `${value.toFixed(1)}h`;
    case 'mult2':
      return `${value.toFixed(2)}x`;
    default:
      return value.toFixed(1);
  }
}

/** Exact semantic tone thresholds from PDF Section 4.5 (differentiated ATP vs WTA) */
export function getRankingCellSemanticTone(
  metricKey: string,
  value: number | null | undefined,
  tour: RapidTour
): MetricSemanticTone {
  if (value === null || value === undefined || Number.isNaN(value)) return 'neutral';
  const isATP = tour === 'ATP';

  switch (metricKey) {
    case 'spwPct':
    case 'spwAdjPct':
      if (isATP) return value >= 67 ? 'elite' : value <= 59 ? 'neg' : 'neutral';
      return value >= 60 ? 'elite' : value <= 52 ? 'neg' : 'neutral';
    case 'rpwPct':
    case 'rpwAdjPct':
      if (isATP) return value >= 40 ? 'elite' : value <= 33 ? 'neg' : 'neutral';
      return value >= 46 ? 'elite' : value <= 39 ? 'neg' : 'neutral';
    case 'holdPct':
      if (isATP) return value >= 84 ? 'elite' : value <= 74 ? 'neg' : 'neutral';
      return value >= 74 ? 'elite' : value <= 62 ? 'neg' : 'neutral';
    case 'breakPct':
      if (isATP) return value >= 26 ? 'elite' : value <= 17 ? 'neg' : 'neutral';
      return value >= 38 ? 'elite' : value <= 28 ? 'neg' : 'neutral';
    case 'firstServeWonPct1':
      if (isATP) return value >= 75 ? 'pos' : value <= 67 ? 'warn' : 'neutral';
      return value >= 68 ? 'pos' : value <= 58 ? 'warn' : 'neutral';
    case 'secondServeWonPct1':
      if (isATP) return value >= 55 ? 'pos' : value <= 47 ? 'warn' : 'neutral';
      return value >= 49 ? 'pos' : value <= 41 ? 'warn' : 'neutral';
    case 'acePct':
      return isATP ? (value >= 12 ? 'pos' : 'neutral') : value >= 7 ? 'pos' : 'neutral';
    case 'bpSavedPct':
      if (isATP) return value >= 66 ? 'pos' : value <= 55 ? 'warn' : 'neutral';
      return value >= 60 ? 'pos' : value <= 49 ? 'warn' : 'neutral';
    case 'winRatePct':
      return value >= 60 ? 'pos' : value < 45 ? 'warn' : 'neutral';
    case 'lossRatePct':
      return value >= 55 ? 'neg' : value >= 35 ? 'warn' : 'neutral';
    case 'doubleFaultsPerMatch':
      return value >= 4.5 ? 'neg' : value >= 3.2 ? 'warn' : 'neutral';
    case 'acesPerMatch':
      return value >= (isATP ? 8.0 : 5.0) ? 'pos' : 'neutral';
    case 'breaksPerMatch':
      return value >= 3.5 ? 'pos' : 'neutral';
    case 'firstBreakPct':
      return value >= 55 ? 'pos' : value <= 42 ? 'warn' : 'neutral';
    case 'firstPointPct':
      return value >= 53 ? 'pos' : value <= 47 ? 'warn' : 'neutral';
    case 'gameHandicapAvg':
      return value > 0 ? 'pos' : value <= -2 ? 'neg' : value < 0 ? 'warn' : 'neutral';
    case 'winASetPct':
      return value >= 75 ? 'pos' : value < 55 ? 'warn' : 'neutral';
    case 'winFirstSetPct':
      return value >= 60 ? 'pos' : value < 45 ? 'warn' : 'neutral';
    case 'winStraightSetsPct':
      return value >= 45 ? 'pos' : 'neutral';
    case 'winBagelSetPct':
      return value >= 8 ? 'pos' : 'neutral';
    case 'winFromBehindPct':
      return value >= 18 ? 'pos' : 'neutral';
    case 'fatigue14dHours':
      return value >= 10.5 ? 'warn' : 'neutral';
    case 'eloSurface':
      return value >= 1950 ? 'elite' : value >= 1750 ? 'pos' : value < 1600 ? 'warn' : 'neutral';
    case 'dominanceRatio':
      return value >= 1.2 ? 'elite' : value >= 1.05 ? 'pos' : value < 0.95 ? 'neg' : 'neutral';
    case 'tpwPct':
      return value >= 53 ? 'pos' : value <= 48 ? 'neg' : 'neutral';
    case 'firstServeInPct':
      return value >= 66 ? 'pos' : value <= 56 ? 'warn' : 'neutral';
    case 'dfPct':
      return value >= 8 ? 'neg' : value >= 4.5 ? 'warn' : value <= 2.2 ? 'pos' : 'neutral';
    case 'aceToDfRatio':
      return value >= 2.5 ? 'pos' : value < 1 ? 'warn' : 'neutral';
    case 'bpConvertedPct1':
    case 'breakEfficiencyPct':
      return value >= 44 ? 'pos' : value <= 33 ? 'warn' : 'neutral';
    case 'bpGeneratedPerReturnGame':
      return value >= 0.85 ? 'pos' : value <= 0.45 ? 'warn' : 'neutral';
    case 'aceAdjMultiplier':
      return value >= 1.25 ? 'pos' : value <= 0.75 ? 'warn' : 'neutral';
    case 'secondServePenaltyPct':
    case 'netServeIndexPct':
    case 'bpPressureDeltaPct':
    case 'clutchIndexPct':
      return value >= 2 ? 'pos' : value <= -2 ? 'neg' : 'neutral';
    case 'holdDeltaPct':
      return value >= 1.5 ? 'pos' : value <= -1.5 ? 'neg' : 'neutral';
    default:
      return 'neutral';
  }
}

/**
 * ATENAS V2 population-percentile semantic tone helper (K-36, Vol. 4 §4.6).
 * Elite/pos >= P85, neg/warn <= P15 relative to the active qualified circuit x surface x window pool.
 */
export function getPercentileSemanticTone(
  percentile: number | null | undefined,
  useEliteForHigh = false
): MetricSemanticTone {
  if (percentile === null || percentile === undefined || !Number.isFinite(percentile)) return 'neutral';
  if (percentile >= ATENAS_CONSTANTS.K_36_SEMANTIC_HIGH_PCT) return useEliteForHigh ? 'elite' : 'pos';
  if (percentile <= ATENAS_CONSTANTS.K_36_SEMANTIC_LOW_PCT) return useEliteForHigh ? 'neg' : 'warn';
  return 'neutral';
}

export function getSemanticToneColorClass(tone: MetricSemanticTone): string {
  switch (tone) {
    case 'elite':
      return 'text-[#00F5B8]';
    case 'pos':
      return 'text-[#00F5B8]';
    case 'warn':
      return 'text-[#FFB84D]';
    case 'neg':
      return 'text-[#FF4D2E]';
    default:
      return 'text-[#E2E8F0]';
  }
}

export function isRankingMetricQualified(
  windowKey: RankingStatsWindowKey,
  matches: number,
  observedSample: number,
  metricKey: string,
  careerDistinctYears: number,
  isTournamentFiltered: boolean,
  isSpecificTournament: boolean
): boolean {
  const rule = WINDOW_ELIGIBILITY[windowKey];
  let minMatches = rule.minMatches;
  let minObs = rule.minObservedSample;

  if (isSpecificTournament) {
    minMatches = Math.min(minMatches, 3);
    minObs = Math.min(minObs, 3);
  } else if (isTournamentFiltered) {
    minMatches = Math.min(minMatches, 5);
    minObs = Math.min(minObs, 4);
  }

  if (windowKey === 'ALL' && careerDistinctYears < HISTORICAL_MIN_DISTINCT_YEARS) {
    return false;
  }

  if (RANKING_BINARY_KEYS.has(metricKey)) {
    return observedSample >= minMatches;
  }

  return matches >= minMatches && observedSample >= minObs;
}

export function getDefaultVisibleColumnsForSubTab(
  mode: PlayerPropsMode,
  subTab: DataBetSubTab | DataAnalyticsSubTab
): string[] {
  if (mode === 'DATA_BET') {
    switch (subTab) {
      case 'RESUMEN_BET':
        return [
          'acesPerMatch',
          'winRatePct',
          'gameHandicapAvg',
          'firstBreakPct',
          'tiebreaksPerMatch',
          'fatigue14dHours',
        ];
      case 'SAQUE_QUIEBRE':
        return [
          'acesPerMatch',
          'doubleFaultsPerMatch',
          'breaksPerMatch',
          'firstBreakPct',
          'firstPointPct',
          'holdPct',
        ];
      case 'JUEGOS_HANDICAP':
        return [
          'totalGamesPerMatch',
          'playerGamesPerMatch',
          'gameHandicapAvg',
          'firstSetGamesPerMatch',
          'tiebreaksPerMatch',
          'winRatePct',
        ];
      case 'SETS_RESULTADOS':
        return [
          'totalSetsPerMatch',
          'winRatePct',
          'winASetPct',
          'winFirstSetPct',
          'winStraightSetsPct',
          'winFromBehindPct',
        ];
    }
  } else {
    switch (subTab) {
      case 'CORE':
        return ['eloSurface', 'dominanceRatio', 'spwPct', 'rpwPct', 'holdPct', 'breakPct'];
      case 'SAQUE':
        return [
          'firstServeInPct',
          'firstServeWonPct1',
          'secondServeWonPct1',
          'acePct',
          'dfPct',
          'aceToDfRatio',
        ];
      case 'RESTO':
        return [
          'bpConvertedPct1',
          'bpSavedPct',
          'bpGeneratedPerReturnGame',
          'breakEfficiencyPct',
          'bpPressureDeltaPct',
          'rpwPct',
        ];
      case 'MODEL':
        return [
          'spwAdjPct',
          'rpwAdjPct',
          'holdDeltaPct',
          'aceAdjMultiplier',
          'clutchIndexPct',
          'eloSurface',
        ];
    }
  }
  return ['acesPerMatch', 'winRatePct', 'gameHandicapAvg', 'breaksPerMatch', 'tiebreaksPerMatch', 'fatigue14dHours'];
}
