import type {
  DataAnalyticsSubTab,
  DataBetSubTab,
  PlayerPropsMode,
  RankingStatsWindowKey,
} from '../types/rapid';

export interface GlossaryEntry {
  title: string;
  description: string;
  formulaOrRule?: string;
  marketsOrInsight?: string;
}

export interface PeriodLabelInfo {
  short: string;
  noun: string;
  tooltip: string;
}

/**
 * Helper 100% dinámico para etiquetas de período, encabezados de racha,
 * badges y tooltips de Delta (Δ). Prohibido hardcodear "U5" o "últimos 5 partidos".
 */
export function getPeriodLabel(
  period: RankingStatsWindowKey,
  matchCount?: number
): PeriodLabelInfo {
  switch (period) {
    case 'U5':
      return {
        short: 'U5',
        noun: 'últimos 5 partidos',
        tooltip: 'últimos 5 partidos',
      };
    case 'U10':
      return {
        short: 'U10',
        noun: 'últimos 10 partidos',
        tooltip: 'últimos 10 partidos',
      };
    case 'U15':
      return {
        short: 'U15',
        noun: 'últimos 15 partidos',
        tooltip: 'últimos 15 partidos',
      };
    case 'U20':
      return {
        short: 'U20',
        noun: 'últimos 20 partidos',
        tooltip: 'últimos 20 partidos',
      };
    case 'SEASON':
      return {
        short: 'Temp',
        noun:
          matchCount !== undefined
            ? `temporada actual (${matchCount} part. · 1 Ene - 31 Dic)`
            : 'temporada actual (1 Ene - 31 Dic)',
        tooltip: 'la temporada actual (1 Ene - 31 Dic)',
      };
    case 'ALL':
      return {
        short: 'Hist',
        noun:
          matchCount !== undefined
            ? `historial completo de carrera (${matchCount} part.)`
            : 'historial completo de carrera',
        tooltip: 'el historial completo de carrera',
      };
  }
}

export function getDeltaGlossary(
  period: RankingStatsWindowKey,
  matchCount?: number
): GlossaryEntry {
  const label = getPeriodLabel(period, matchCount);
  return {
    title: `Delta (${label.short}) · Racha vs Media`,
    description: `Muestra cuánto sube o baja el promedio reciente (${label.tooltip}) frente a la media base del jugador. Verde/menta = por encima; coral/rojo = por debajo.`,
    formulaOrRule: `Promedio ${label.short} − Media base de la muestra.`,
    marketsOrInsight:
      'Ayuda a detectar si el jugador llega en alza o en bajón frente a su nivel habitual antes de elegir una línea.',
  };
}

/**
 * Tabs principales: Data Bet y Data Analytics
 */
export const TAB_GLOSSARY: Record<PlayerPropsMode, GlossaryEntry> = {
  DATA_BET: {
    title: 'Data Bet (19 métricas)',
    description:
      'Enfoque orientado a mercados, líneas, props y evaluación de probabilidad/riesgo para tomar decisiones prácticas antes de un partido.',
    formulaOrRule:
      'Cruza promedios, dispersión y umbrales por ventana temporal y superficie filtrada.',
    marketsOrInsight:
      'Incluye: Aces, Dobles faltas, Quiebres, 1º Quiebre, 1º Punto, Total juegos, Juegos jugador, Hándicap, Juegos 1er set, Sets jugados, Ganará/Perderá, Gana ≥1 set, Gana 1º set, Sin perder set, Ganará a cero, Remontada, Tiebreaks y Fatiga 14d.',
  },
  DATA_ANALYTICS: {
    title: 'Data Analytics (28 métricas)',
    description:
      'Lectura técnica, táctica y de rendimiento profundo para entender cómo y por qué un jugador gana o pierde sus puntos.',
    formulaOrRule:
      'Calcula ratios normalizados por juegos, puntos y calidad de rivales con ajustes de contexto y superficie.',
    marketsOrInsight:
      'Aporta ventaja estructural con Elo, DR, SPW/RPW/TPW, % Hold/% Break, eficiencia en break points y modelos ajustados.',
  },
};

/**
 * Sub-tabs de Data Bet (4) y Data Analytics (4)
 */
export const SUBTAB_GLOSSARY: Record<DataBetSubTab | DataAnalyticsSubTab, GlossaryEntry> = {
  // Data Bet
  RESUMEN_BET: {
    title: 'Resumen Bet',
    description:
      'Vista rápida con los indicadores más consultados para evaluar un partido de un vistazo sin cambiar de pestaña.',
    formulaOrRule:
      'Agrupa promedios directos y frecuencias de la ventana activa (período, superficie y torneo).',
    marketsOrInsight:
      'Aces, Gan %, Hándicap, 1º Quiebre, Tiebreaks/partido y Fatiga 14d.',
  },
  SAQUE_QUIEBRE: {
    title: 'Saque y Quiebre',
    description:
      'Concentra las métricas de servicio directo y ruptura del saque rival para analizar quién domina el intercambio inicial.',
    formulaOrRule:
      'Calcula medias por partido de aces, dobles faltas, quiebres y porcentajes de 1º quiebre, 1º punto y % Hold.',
    marketsOrInsight:
      'Ideal para props de Aces, Dobles Faltas, Over/Under de quiebres y 1º quiebre del partido.',
  },
  JUEGOS_HANDICAP: {
    title: 'Juegos y Hándicap',
    description:
      'Reúne el volumen de games y la diferencia habitual en el marcador para medir si el jugador juega partidos cortos o largos.',
    formulaOrRule:
      'Promedia games totales, games propios, diferencial (ganados − perdidos) y games del 1º set.',
    marketsOrInsight:
      'Pensada para líneas de Total de Juegos (Over/Under), Juegos del Jugador, Hándicap y 1º Set.',
  },
  SETS_RESULTADOS: {
    title: 'Sets y Resultados',
    description:
      'Resume resultados por partido y patrones de sets: cómo arranca, si suele cerrar en sets corridos o si remonta partidos.',
    formulaOrRule:
      'Porcentajes binarios sobre partidos oficiales finalizados en la muestra seleccionada.',
    marketsOrInsight:
      'Clave para Moneyline, Gana ≥1 set (+1.5 sets), Gana 1º set, 2-0 / Sin perder set, set 6-0 y Remontada.',
  },

  // Data Analytics
  CORE: {
    title: 'Core (Base de Dominio)',
    description:
      'Indicadores centrales que miden el nivel real y el equilibrio global entre saque, resto y sostenimiento de games.',
    formulaOrRule:
      'Elo ajustado por superficie más ratios normalizados sobre el total de puntos y games disputados.',
    marketsOrInsight:
      'Elo Sup., DR, SPW, RPW, TPW, % Hold y % Break.',
  },
  SAQUE: {
    title: 'Saque (Eficiencia Técnica)',
    description:
      'Desglosa en profundidad la precisión, potencia y dependencia del servicio sin inflarse por partidos más largos.',
    formulaOrRule:
      'Porcentajes calculados sobre puntos totales al saque (svpt), primeros válidos y segundos servicios.',
    marketsOrInsight:
      '% 1º In, % 1º Won, % 2º Won, 2º Castigo, Ace %, DF %, Ace/DF, ISN y Dep. Saque.',
  },
  RESTO: {
    title: 'Resto (Presión y Conversión)',
    description:
      'Evalúa cuánta presión genera al devolver, qué tan bien aprovecha los break points y cómo defiende los suyos.',
    formulaOrRule:
      'Compara break points generados, convertidos y salvados respecto a los games de devolución y saque.',
    marketsOrInsight:
      'BP Conv.%, BP Salv.%, BP Gen/Gm, Efic. Break y Presión BP.',
  },
  MODEL: {
    title: 'Model (Métricas Ajustadas)',
    description:
      'Métricas avanzadas corregidas por la fuerza de los rivales y comparadas contra valores esperados matemáticos.',
    formulaOrRule:
      'Pondera SPW, RPW y aces según la calidad del rival, contrasta % Hold contra cadena de Markov y mide rendimiento en puntos límite.',
    marketsOrInsight:
      'SPW Adj., RPW Adj., Hold Δ, Ace Adj. e Índ. Clutch (Fatiga Set y Saque +1 dependen de datos por set/rally).',
  },
};

/**
 * Glosario centralizado en lenguaje simple para todas las métricas de
 * Data Bet (19) y Data Analytics (28): qué es, cómo se calcula y lectura/mercados.
 */
export const METRICS_GLOSSARY: Record<string, GlossaryEntry> = {
  // ===========================
  // DATA BET (19)
  // ===========================
  acesPerMatch: {
    title: 'Aces por partido',
    description:
      'Promedio de saques directos que el rival no logra tocar en cada partido. Mientras más alto, más puntos gratis consigue al sacar.',
    formulaOrRule: 'Total de aces ÷ partidos con registro.',
    marketsOrInsight: 'Over/Under de aces, H2H de aces y apoyo para Over de games o tie-breaks.',
  },
  doubleFaultsPerMatch: {
    title: 'Dobles faltas (DF)',
    description:
      'Promedio de veces que falla ambos saques seguidos y regala el punto. Valores bajos reflejan seguridad y temple.',
    formulaOrRule: 'Total de dobles faltas ÷ partidos con registro (menor es mejor).',
    marketsOrInsight: 'Mercados de Over/Under de dobles faltas y detección de riesgo al saque.',
  },
  breaksPerMatch: {
    title: 'Quiebres por partido',
    description:
      'Cantidad media de games que logra robarle al saque del rival en cada partido.',
    formulaOrRule: 'Total de quiebres concretados ÷ partidos con registro.',
    marketsOrInsight: 'Over/Under de quiebres, hándicap negativo y partidos con múltiples breaks.',
  },
  firstBreakPct: {
    title: '1º Quiebre (%)',
    description:
      'Probabilidad estimada de conseguir el primer quiebre del partido antes que el oponente.',
    formulaOrRule: 'Tasa de quiebre propia ÷ (tasa propia + tasa cedida).',
    marketsOrInsight: 'Mercado de quién logra el 1º quiebre y apuestas de momentum temprano.',
  },
  firstPointPct: {
    title: '1º Punto (%)',
    description:
      'Índice combinado que refleja la efectividad equilibrada al iniciar cada game, sumando saque y resto.',
    formulaOrRule: '0.5 × SPW + 0.5 × RPW.',
    marketsOrInsight: 'Referencia de arranque sólido para mercados de primeros games y 1º set.',
  },
  totalGamesPerMatch: {
    title: 'Total de juegos',
    description:
      'Cantidad promedio de games totales disputados por partido sumando a ambos jugadores.',
    formulaOrRule: '(Games ganados + games perdidos) ÷ partidos finalizados.',
    marketsOrInsight: 'Base directa para líneas de Over/Under de juegos del partido.',
  },
  playerGamesPerMatch: {
    title: 'Juegos del jugador',
    description:
      'Promedio de games que gana el jugador por encuentro.',
    formulaOrRule: 'Games ganados por el jugador ÷ partidos finalizados.',
    marketsOrInsight: 'Mercados de Over/Under de games individuales del jugador.',
  },
  gameHandicapAvg: {
    title: 'Hándicap promedio',
    description:
      'Diferencia media entre los games que gana y los que pierde. Positivo indica dominio; negativo, que suele ceder más games.',
    formulaOrRule: 'Promedio de (games ganados − games perdidos).',
    marketsOrInsight: 'Evaluación directa de líneas de hándicap de juegos (−3.5, +2.5, etc.).',
  },
  firstSetGamesPerMatch: {
    title: 'Juegos 1º set',
    description:
      'Cantidad promedio de games que se disputan exclusivamente en el primer parcial.',
    formulaOrRule: 'Games totales del Set 1 ÷ partidos con parciales.',
    marketsOrInsight: 'Líneas de Over/Under de juegos en el 1º set (ej. 9.5 o 10.5 games).',
  },
  totalSetsPerMatch: {
    title: 'Sets jugados',
    description:
      'Duración promedio del encuentro medida en cantidad de sets disputados.',
    formulaOrRule: 'Total de sets jugados ÷ partidos finalizados.',
    marketsOrInsight: 'Over/Under de sets (2.5) y propensión a partidos largos de 3 sets.',
  },
  winRatePct: {
    title: 'Ganará (% victorias)',
    description:
      'Frecuencia con la que gana sus partidos dentro de la ventana y superficie seleccionadas.',
    formulaOrRule: 'Victorias ÷ partidos oficiales × 100.',
    marketsOrInsight: 'Mercado de ganador del partido (Moneyline) y combinadas de favoritos.',
  },
  lossRatePct: {
    title: 'Perderá (% derrotas)',
    description:
      'Frecuencia con la que pierde sus partidos dentro de la muestra activa.',
    formulaOrRule: 'Derrotas ÷ partidos oficiales × 100.',
    marketsOrInsight: 'Identificación de bajo rendimiento o valor en el rival (underdog).',
  },
  winASetPct: {
    title: 'Gana ≥1 set',
    description:
      'Porcentaje de partidos donde logra ganar al menos un set, aunque no gane el encuentro completo.',
    formulaOrRule: 'Partidos con ≥1 set ganado ÷ partidos finalizados × 100.',
    marketsOrInsight: 'Mercado de hándicap de sets (+1.5 sets para el no favorito).',
  },
  winFirstSetPct: {
    title: 'Gana 1º set',
    description:
      'Qué tan seguido se queda con el primer set del partido.',
    formulaOrRule: 'Primeros sets ganados ÷ partidos finalizados × 100.',
    marketsOrInsight: 'Apuestas al ganador del 1º set y combinada 1º set / partido.',
  },
  winStraightSetsPct: {
    title: 'Sin perder set',
    description:
      'Frecuencia de triunfos en sets corridos sin ceder ninguno al rival.',
    formulaOrRule: 'Victorias sin ceder sets ÷ partidos finalizados × 100.',
    marketsOrInsight: 'Marcador exacto 2-0 / 3-0 y hándicap de sets −1.5.',
  },
  winBagelSetPct: {
    title: 'Ganará a cero (6-0)',
    description:
      'Porcentaje de partidos en los que consigue cerrar al menos un set por 6-0.',
    formulaOrRule: 'Partidos con ≥1 set ganado 6-0 ÷ partidos finalizados × 100.',
    marketsOrInsight: 'Mercados especiales de “Habrá un 6-0” y detección de picos de dominio.',
  },
  winFromBehindPct: {
    title: 'Remontada',
    description:
      'Frecuencia con la que da vuelta un partido luego de perder el primer set.',
    formulaOrRule: 'Victorias tras ir abajo en sets ÷ partidos finalizados × 100.',
    marketsOrInsight: 'Apuestas en vivo (live) cuando un jugador resistente pierde el 1º set.',
  },
  tiebreaksPerMatch: {
    title: 'Tiebreaks por partido',
    description:
      'Promedio de desempates (6-6) que juega por encuentro.',
    formulaOrRule: 'Tie-breaks disputados ÷ partidos finalizados.',
    marketsOrInsight: 'Mercado de “Habrá tie-break (Sí/No)” y líneas altas de Over de games.',
  },
  fatigue14dHours: {
    title: 'Fatiga acumulada (14d)',
    description:
      'Total de horas oficiales competidas en los últimos 14 días previos.',
    formulaOrRule: 'Minutos oficiales acumulados en 14 días ÷ 60.',
    marketsOrInsight: 'Alerta de desgaste físico para fades, menos velocidad de saque o 3º set.',
  },

  // ===========================
  // DATA ANALYTICS — CORE (7)
  // ===========================
  eloSurface: {
    title: 'Elo por superficie',
    description:
      'Rating de nivel real ajustado a la superficie filtrada (Hard, Clay o Grass).',
    formulaOrRule: 'Elo nuevo = Elo anterior + K × (Resultado − Resultado esperado según rival).',
    marketsOrInsight: 'Mide superioridad real más allá del ranking ATP/WTA tradicional.',
  },
  dominanceRatio: {
    title: 'Ratio de Dominancia (DR)',
    description:
      'Compara cuántos puntos gana al resto frente a cuántos pierde con su propio saque. Arriba de 1.00 domina más de lo que cede.',
    formulaOrRule: 'RPW ÷ (1 − SPW).',
    marketsOrInsight: 'Lectura estructural del dominio: >1.20 suele indicar nivel élite en la muestra.',
  },
  spwPct: {
    title: 'SPW (Puntos ganados al saque)',
    description:
      'Porcentaje total de puntos que gana cuando sirve (sumando 1º y 2º saque).',
    formulaOrRule: '(Pts 1º saque ganados + Pts 2º saque ganados) ÷ pts totales al saque × 100.',
    marketsOrInsight: 'Termómetro base de solidez al servicio para evaluar holds y tie-breaks.',
  },
  rpwPct: {
    title: 'RPW (Puntos ganados al resto)',
    description:
      'Porcentaje total de puntos que gana cuando devuelve el servicio del rival.',
    formulaOrRule: '(Pts saque rival − Pts ganados rival) ÷ pts saque rival × 100.',
    marketsOrInsight: 'Clave para anticipar presión al resto, quiebres y hándicap favorable.',
  },
  tpwPct: {
    title: 'TPW (Puntos totales ganados)',
    description:
      'Porcentaje global de puntos ganados contando saque y resto juntos.',
    formulaOrRule: '(Pts ganados saque + resto) ÷ pts totales disputados × 100.',
    marketsOrInsight: 'En tenis, sostener ≥54% suele reflejar ventaja clara sobre sus rivales.',
  },
  holdPct: {
    title: '% Hold (games sostenidos)',
    description:
      'Porcentaje de sus propios games de saque que logra sostener sin ser quebrado.',
    formulaOrRule: 'Games de saque ganados ÷ games de saque disputados × 100.',
    marketsOrInsight: 'Respalda Over de games, tie-breaks y estabilidad como sacador.',
  },
  breakPct: {
    title: '% Break (games quebrados)',
    description:
      'Porcentaje de los games de saque del rival que logra quebrar.',
    formulaOrRule: 'Quiebres concretados ÷ games al resto disputados × 100.',
    marketsOrInsight: 'Respalda mercados de quiebres, menos games del rival y 1º quiebre.',
  },

  // ===========================
  // DATA ANALYTICS — SAQUE (9)
  // ===========================
  firstServeInPct: {
    title: '% 1º In (primer saque adentro)',
    description:
      'Qué porcentaje de sus primeros servicios entra correctamente dentro del cuadro.',
    formulaOrRule: 'Primeros saques válidos ÷ puntos totales al saque × 100.',
    marketsOrInsight: 'Un % alto reduce la exposición al segundo saque y estabiliza los holds.',
  },
  firstServeWonPct1: {
    title: '% 1º Won (ganados con 1º)',
    description:
      'Efectividad para ganar el punto cada vez que mete el primer servicio.',
    formulaOrRule: 'Puntos ganados con 1º saque ÷ primeros saques válidos × 100.',
    marketsOrInsight: 'Mide cuánto daño directo produce su primer saque en la superficie actual.',
  },
  secondServeWonPct1: {
    title: '% 2º Won (ganados con 2º)',
    description:
      'Capacidad para ganar puntos cuando falla el primero y depende del segundo saque.',
    formulaOrRule: 'Puntos ganados con 2º saque ÷ segundos saques disputados × 100.',
    marketsOrInsight: 'Diferencia a los sacadores sólidos de los vulnerables ante restadores agresivos.',
  },
  secondServePenaltyPct: {
    title: '2º Castigo (Δ vs media)',
    description:
      'Diferencia en puntos ganados con segundo saque frente al promedio habitual del circuito.',
    formulaOrRule: '(% 2º Won propio − % 2º Won promedio del circuito).',
    marketsOrInsight: 'Valores negativos alertan de que el rival puede castigar fácilmente su 2º servicio.',
  },
  acePct: {
    title: 'Ace %',
    description:
      'Porción de todos sus puntos al saque que termina en ace directo (normalizado por volumen).',
    formulaOrRule: 'Aces ÷ puntos totales al saque × 100.',
    marketsOrInsight: 'Más preciso que aces/partido para comparar jugadores con distinta duración de partidos.',
  },
  dfPct: {
    title: 'DF %',
    description:
      'Proporción de puntos al saque que regala mediante dobles faltas.',
    formulaOrRule: 'Dobles faltas ÷ puntos totales al saque × 100 (menor es mejor).',
    marketsOrInsight: 'Ayuda a comparar riesgo de dobles faltas sin sesgo por partidos largos.',
  },
  aceToDfRatio: {
    title: 'Ratio Ace / DF',
    description:
      'Cuántos aces conecta por cada doble falta cometida.',
    formulaOrRule: 'Total de aces ÷ total de dobles faltas.',
    marketsOrInsight: 'Arriba de 2.0 indica un servicio muy rentable y controlado.',
  },
  netServeIndexPct: {
    title: 'ISN (Índice de Servicio Neto)',
    description:
      'Balance limpio del servicio restando las dobles faltas a los aces producidos.',
    formulaOrRule: '(Aces − dobles faltas) ÷ puntos totales al saque × 100.',
    marketsOrInsight: 'Resume cuántos puntos “netos gratis” genera el saque sin regalar errores.',
  },
  serveDependencePct: {
    title: 'Dependencia del saque',
    description:
      'Qué porcentaje de todos sus puntos ganados proviene exclusivamente de sus turnos de saque.',
    formulaOrRule: 'Puntos ganados al saque ÷ puntos totales ganados × 100.',
    marketsOrInsight: 'Valores muy altos advierten mayor fragilidad si el servicio baja su nivel ese día.',
  },

  // ===========================
  // DATA ANALYTICS — RESTO (5)
  // ===========================
  bpConvertedPct1: {
    title: 'BP Conv.%',
    description:
      'Efectividad para convertir en quiebre las oportunidades de break que genera.',
    formulaOrRule: 'Break points convertidos ÷ break points a favor × 100.',
    marketsOrInsight: 'Detecta restadores oportunistas y efectivos en momentos de presión.',
  },
  bpSavedPct: {
    title: 'BP Salv.%',
    description:
      'Porcentaje de chances de quiebre en contra que logra defender con éxito.',
    formulaOrRule: 'Break points salvados ÷ break points enfrentados × 100.',
    marketsOrInsight: 'Clave para confiar en que sostendrá games difíciles en vivo o sets parejos.',
  },
  bpGeneratedPerReturnGame: {
    title: 'BP Gen/Gm',
    description:
      'Promedio de oportunidades de quiebre generadas por cada game que juega devolviendo.',
    formulaOrRule: 'Break points a favor ÷ games al resto disputados.',
    marketsOrInsight: 'Mide presión constante sobre el saque rival, más allá de si convirtió o no.',
  },
  breakEfficiencyPct: {
    title: 'Efic. Break',
    description:
      'Tasa de conversión efectiva que relaciona quiebres totales frente a chances creadas.',
    formulaOrRule: 'Quiebres concretados ÷ break points a favor × 100.',
    marketsOrInsight: 'Ayuda a separar creación de peligro vs frialdad para cerrar el game.',
  },
  bpPressureDeltaPct: {
    title: 'Presión BP',
    description:
      'Diferencia entre su porcentaje de conversión en break points y su tasa habitual de quiebres.',
    formulaOrRule: 'BP Conv.% − % Break.',
    marketsOrInsight: 'Positivo señala mejor ejecución en bolas decisivas respecto a su ritmo normal.',
  },

  // ===========================
  // DATA ANALYTICS — MODEL (7)
  // ===========================
  spwAdjPct: {
    title: 'SPW Adj. (ajustado por rival)',
    description:
      'Puntos ganados al saque corregidos según la calidad de resto de los rivales enfrentados.',
    formulaOrRule: 'SPW ponderado por la fuerza de devolución de cada oponente.',
    marketsOrInsight: 'Evita sobrevalorar buenas cifras obtenidas contra restadores débiles.',
  },
  rpwAdjPct: {
    title: 'RPW Adj. (ajustado por rival)',
    description:
      'Puntos ganados al resto corregidos según la potencia de saque de sus oponentes.',
    formulaOrRule: 'RPW ponderado por la calidad de saque de cada oponente.',
    marketsOrInsight: 'Muestra el verdadero valor de devolución frente a rivales de jerarquía.',
  },
  holdDeltaPct: {
    title: 'Hold Δ vs esperado',
    description:
      'Diferencia entre los games de saque que realmente sostuvo y los que debería sostener según un modelo matemático.',
    formulaOrRule: 'Hold real (%) − Hold esperado por cadena de Markov según SPW.',
    marketsOrInsight: 'Positivo sugiere gran gestión en puntos clave; negativo, margen de mejora o mala racha.',
  },
  aceAdjMultiplier: {
    title: 'Ace Adj. (multiplicador)',
    description:
      'Compara cuántos aces conecta frente a los que suelen conceder habitualmente sus rivales.',
    formulaOrRule: 'Tasa de aces propia ÷ tasa de aces esperada según rivales.',
    marketsOrInsight: '>1.00x indica capacidad real para superar la línea de aces incluso ante buenos restadores.',
  },
  clutchIndexPct: {
    title: 'Índ. Clutch (presión)',
    description:
      'Evalúa si su rendimiento sube o baja en los momentos límite (break points y tie-breaks) frente a su media.',
    formulaOrRule: '% éxito en break points y tie-breaks − TPW base.',
    marketsOrInsight: 'Muy útil para partidos cerrados, tie-breaks y apuestas en vivo en momentos calientes.',
  },
  setFatiguePct: {
    title: 'Fatiga Set',
    description:
      'Mediría cuánto cae el saque entre el Set 1 y el set decisivo. No disponible sin parciales oficiales por set.',
    formulaOrRule: 'SPW Set 1 − SPW Set decisivo (requiere boxscore por set).',
    marketsOrInsight: 'Requiere estadísticas de servicio desglosadas por set (ATP/Infosys).',
  },
  servePlusOnePct: {
    title: 'Saque +1',
    description:
      'Mediría la efectividad en rallies cortos de 0 a 4 golpes tras sacar. No disponible en el feed oficial actual.',
    formulaOrRule: 'Puntos ganados en rallies de 0–4 golpes ÷ total de rallies cortos.',
    marketsOrInsight: 'Requiere datos de longitud de rally (Match Charting Project).',
  },
};

/**
 * Explicaciones simples para cada rasgo del bloque ADN del Jugador / Jugadora.
 */
export const DNA_TRAIT_GLOSSARY: Record<string, GlossaryEntry> = {
  servePower: {
    title: 'Potencia de Saque / Saque Élite',
    description:
      'Mide qué tanto daño hace con su servicio (aces y puntos resueltos rápido).',
    formulaOrRule: 'Escala 0–99 según velocidad, aces y dominio del saque.',
    marketsOrInsight: 'Valores altos favorecen Over de aces, Over de games y tie-breaks.',
  },
  consistency: {
    title: 'Consistencia',
    description:
      'Indica qué tan parejo mantiene su nivel partido tras partido sin grandes altibajos.',
    formulaOrRule: 'Escala 0–99 basada en la estabilidad de sus registros recientes.',
    marketsOrInsight: 'Un perfil consistente suele ser más confiable para líneas y hándicaps.',
  },
  secondServe: {
    title: '2° Saque / 2° Saque Sólido',
    description:
      'Evalúa qué tan bien sostiene el punto cuando falla el primer servicio.',
    formulaOrRule: 'Escala 0–99 basada en puntos ganados con 2º saque y control de DF.',
    marketsOrInsight: 'Si es bajo, rivales agresivos al resto tienen mayor chance de quebrarle.',
  },
  returnStrength: {
    title: 'Fuerza al Resto',
    description:
      'Mide su capacidad para neutralizar saques rivales y fabricar quiebres.',
    formulaOrRule: 'Escala 0–99 según puntos ganados al resto y frecuencia de breaks.',
    marketsOrInsight: 'Clave para apostar a quiebres, menos games del rival o hándicap a favor.',
  },
  clutch: {
    title: 'Presión / Clutch',
    description:
      'Refleja cómo responde en puntos calientes como break points y tie-breaks.',
    formulaOrRule: 'Escala 0–99 según break points salvados/convertidos y rendimiento en TB.',
    marketsOrInsight: 'Aporta ventaja en finales apretados y mercados en vivo.',
  },
};

/**
 * Conceptos clave de la vista Top Index (Set Decay, ADN del Jugador y fallback Delta).
 */
export const UI_CONCEPT_GLOSSARY: Record<
  'delta' | 'setDecay' | 'adnJugador',
  GlossaryEntry
> = {
  delta: getDeltaGlossary('U5'),
  setDecay: {
    title: 'Set Decay (Por Set)',
    description:
      'Compara el rendimiento del jugador entre partidos cortos (Set 1 / 2 sets) y partidos largos (3+ sets) en encuentros oficiales para detectar si baja el saque o la intensidad cuando el partido se alarga.',
    formulaOrRule: 'Base 2 sets (100%) vs promedio general vs partidos de 3+ sets.',
    marketsOrInsight: 'Ayuda a anticipar caídas físicas en 3º set o remates favorables al rival en partidos largos.',
  },
  adnJugador: {
    title: 'ADN del Jugador / Jugadora',
    description:
      'Radiografía resumida del estilo de juego en cancha: separa sus 3 puntos fuertes y sus 2 puntos débiles para entender rápido cómo gana y dónde suele sufrir.',
    formulaOrRule:
      'Se basa en 5 índices normalizados (0–99): Potencia de Saque, Consistencia, 2º Saque, Fuerza al Resto y Presión/Clutch, junto con Hold %, Break % y % de 1º Saque sobre la muestra filtrada.',
    marketsOrInsight:
      'Sirve para cruzar estilos (ej. sacador élite vs restador fuerte) y contextualizar cada métrica según la muestra disponible.',
  },
};

export function getMetricGlossary(
  key: string,
  fallback?: { label: string; description: string; formulaHint?: string }
): GlossaryEntry {
  const entry = METRICS_GLOSSARY[key];
  if (entry) return entry;
  if (fallback) {
    return {
      title: fallback.label,
      description: fallback.description,
      formulaOrRule: fallback.formulaHint,
    };
  }
  return {
    title: key,
    description: 'Métrica estadística calculada con los partidos filtrados.',
  };
}
