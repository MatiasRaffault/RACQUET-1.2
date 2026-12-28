import {
  ELITE_LOAD_CEILING,
  type CompetitiveLoadData,
  type LoadWindowMatchSummary,
} from './competitiveLoadData';

export type LoadLedgerFilter = 'all' | 'tb' | 'g25' | 'rest36';

export interface CalendarDaySlot {
  /** 1..windowDays where windowDays is the most recent match day. */
  dayNumber: number;
  label: string; // "D1" .. "D14" / "D30"
  matches: CalendarMatchTile[];
}

export interface CalendarMatchTile {
  match: LoadWindowMatchSummary;
  dayNumber: number; // 1..windowDays
  dayLabel: string; // "D14"
  shortOpponent: string; // "Ruud"
  compactOpponent: string; // "C. Ruud"
  gamesTone: 'soft' | 'sky' | 'coral';
}

export interface DoubleBarComparisonItem {
  key: 'sets' | 'games' | 'tb' | 'rest';
  label: string;
  playerVal: number;
  baselineVal: number;
  playerText: string;
  baselineText: string;
  deltaText: string;
  tone: 'sky' | 'emerald' | 'coral';
  maxVal: number;
  playerPct: number;
  baselinePct: number;
}

export interface LedgerFilterCounts {
  all: number;
  tb: number;
  g25: number;
  rest36: number;
}

export interface LedgerSummaryTotals {
  count: number;
  sets: number;
  games: number;
  tiebreaks: number;
  totalMinutes: number;
  totalHoursText: string;
  avgRestHours: number | null;
}

const DAY_MS = 86_400_000;

/** Extracts clean player surname for compact card titles and calendar cells. */
export function getLastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  return parts[parts.length - 1];
}

/** Formats "Casper Ruud" -> "C. Ruud" for compact table rows. */
export function getCompactPlayerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return fullName;
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
}

/** Computes exact unrounded decimal ICC v2 value (1 decimal) for the live formula readout. */
export function computeIccDecimal(
  data: Pick<CompetitiveLoadData, 'matchesCount' | 'gamesPlayed' | 'tiebreaksPlayed' | 'avgRestHours'> &
    Partial<Pick<CompetitiveLoadData, 'accumulatedLoad' | 'congestionFactor'>>
): string {
  if (data.matchesCount === 0) return '0.0';
  if (typeof data.accumulatedLoad === 'number' && typeof data.congestionFactor === 'number') {
    const raw = ((data.accumulatedLoad * data.congestionFactor) / ELITE_LOAD_CEILING) * 100;
    return Math.min(100, raw).toFixed(1);
  }
  const estEqHours =
    data.gamesPlayed * 0.075 +
    data.tiebreaksPlayed * 0.25 +
    0.015 * Math.max(0, data.gamesPlayed - 18 * data.matchesCount);
  const fCong =
    data.matchesCount >= 2
      ? Math.min(1.35, 1 + 0.35 * Math.max(0, (48 - (data.avgRestHours || 48)) / 48))
      : 1.0;
  return Math.min(100, ((estEqHours * fCong) / ELITE_LOAD_CEILING) * 100).toFixed(1);
}

/** Maps a match into its day bucket (1..windowDays) anchored to the latest match in the window. */
export function buildCalendarSlots(
  windowMatches: LoadWindowMatchSummary[],
  windowDays: number
): { slots: CalendarDaySlot[]; tiles: CalendarMatchTile[]; dayByMatchId: Record<string, number> } {
  const dayByMatchId: Record<string, number> = {};
  const slotMap = new Map<number, CalendarMatchTile[]>();

  for (let d = 1; d <= windowDays; d++) {
    slotMap.set(d, []);
  }

  if (windowMatches.length === 0) {
    const slots: CalendarDaySlot[] = Array.from({ length: windowDays }, (_, idx) => ({
      dayNumber: idx + 1,
      label: `D${idx + 1}`,
      matches: [],
    }));
    return { slots, tiles: [], dayByMatchId };
  }

  const refTs = windowMatches.reduce((mx, m) => (m.timestamp > mx ? m.timestamp : mx), -Infinity);
  const chrono = windowMatches.slice().sort((a, b) => a.timestamp - b.timestamp);
  const tiles: CalendarMatchTile[] = [];

  for (const m of chrono) {
    const daysAgo = Math.round((refTs - m.timestamp) / DAY_MS);
    const dayNumber = Math.min(windowDays, Math.max(1, windowDays - daysAgo));
    const gamesTone: CalendarMatchTile['gamesTone'] =
      m.gamesPlayed >= 27 ? 'coral' : m.gamesPlayed >= 20 ? 'sky' : 'soft';

    const tile: CalendarMatchTile = {
      match: m,
      dayNumber,
      dayLabel: `D${dayNumber}`,
      shortOpponent: getLastName(m.opponentName),
      compactOpponent: getCompactPlayerName(m.opponentName),
      gamesTone,
    };

    dayByMatchId[m.matchId] = dayNumber;
    slotMap.get(dayNumber)?.push(tile);
    tiles.push(tile);
  }

  const slots: CalendarDaySlot[] = Array.from({ length: windowDays }, (_, idx) => {
    const dayNumber = idx + 1;
    return {
      dayNumber,
      label: `D${dayNumber}`,
      matches: slotMap.get(dayNumber) ?? [],
    };
  });

  return { slots, tiles, dayByMatchId };
}

function formatSignedNumber(diff: number, suffix = ''): string {
  const rounded = Math.round(diff * 10) / 10;
  const formatted = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
  return `${rounded > 0 ? `+${formatted}` : formatted}${suffix}`;
}

/** Builds Option B1 double-bar comparison items with exact metric-specific color polarity. */
export function buildDoubleBarComparisons(data: CompetitiveLoadData): DoubleBarComparisonItem[] {
  const makeRow = (
    key: DoubleBarComparisonItem['key'],
    label: string,
    playerVal: number,
    baselineVal: number,
    playerText: string,
    baselineText: string,
    deltaText: string,
    tone: DoubleBarComparisonItem['tone']
  ): DoubleBarComparisonItem => {
    const maxVal = Math.max(playerVal, baselineVal, 1);
    return {
      key,
      label,
      playerVal,
      baselineVal,
      playerText,
      baselineText,
      deltaText,
      tone,
      maxVal,
      playerPct: playerVal > 0 ? Math.max(6, Math.round((playerVal / maxVal) * 100)) : 0,
      baselinePct: baselineVal > 0 ? Math.max(6, Math.round((baselineVal / maxVal) * 100)) : 0,
    };
  };

  const setsDevPct =
    data.baseline.setsPlayed > 0
      ? ((data.setsPlayed - data.baseline.setsPlayed) / data.baseline.setsPlayed) * 100
      : 0;
  const setsTone: DoubleBarComparisonItem['tone'] = setsDevPct > 15 ? 'coral' : 'sky';

  const gamesDevPct =
    data.baseline.gamesPlayed > 0
      ? ((data.gamesPlayed - data.baseline.gamesPlayed) / data.baseline.gamesPlayed) * 100
      : 0;
  const gamesTone: DoubleBarComparisonItem['tone'] = gamesDevPct > 15 ? 'coral' : 'sky';

  const tbTone: DoubleBarComparisonItem['tone'] =
    data.tiebreaksPlayed <= data.baseline.tiebreaksPlayed ? 'emerald' : 'coral';

  const restTone: DoubleBarComparisonItem['tone'] =
    data.avgRestHours >= data.baseline.avgRestHours ? 'emerald' : 'coral';

  return [
    makeRow(
      'sets',
      'Sets',
      data.setsPlayed,
      data.baseline.setsPlayed,
      `${data.setsPlayed}`,
      `${data.baseline.setsPlayed}`,
      formatSignedNumber(data.setsPlayed - data.baseline.setsPlayed),
      setsTone
    ),
    makeRow(
      'games',
      'Games',
      data.gamesPlayed,
      data.baseline.gamesPlayed,
      `${data.gamesPlayed}`,
      `${data.baseline.gamesPlayed}`,
      formatSignedNumber(data.gamesPlayed - data.baseline.gamesPlayed),
      gamesTone
    ),
    makeRow(
      'tb',
      'Tiebreaks',
      data.tiebreaksPlayed,
      data.baseline.tiebreaksPlayed,
      `${data.tiebreaksPlayed}`,
      `${data.baseline.tiebreaksPlayed}`,
      formatSignedNumber(data.tiebreaksPlayed - data.baseline.tiebreaksPlayed),
      tbTone
    ),
    makeRow(
      'rest',
      'Descanso',
      data.avgRestHours,
      data.baseline.avgRestHours,
      `${data.avgRestHours}h`,
      `${data.baseline.avgRestHours}h`,
      formatSignedNumber(data.avgRestHours - data.baseline.avgRestHours, 'h'),
      restTone
    ),
  ];
}

export function matchPassesLedgerFilter(
  match: LoadWindowMatchSummary,
  filter: LoadLedgerFilter
): boolean {
  if (filter === 'tb') return match.tiebreaksPlayed > 0;
  if (filter === 'g25') return match.gamesPlayed >= 25;
  if (filter === 'rest36') return match.restHoursBefore !== null && match.restHoursBefore < 36;
  return true;
}

export function computeLedgerFilterCounts(matches: LoadWindowMatchSummary[]): LedgerFilterCounts {
  return {
    all: matches.length,
    tb: matches.filter((m) => matchPassesLedgerFilter(m, 'tb')).length,
    g25: matches.filter((m) => matchPassesLedgerFilter(m, 'g25')).length,
    rest36: matches.filter((m) => matchPassesLedgerFilter(m, 'rest36')).length,
  };
}

export function computeLedgerTotals(
  matches: LoadWindowMatchSummary[],
  override?: { courtHours?: number; avgRestHours?: number | null; isUnfiltered?: boolean }
): LedgerSummaryTotals {
  let sets = 0;
  let games = 0;
  let tiebreaks = 0;
  let totalMinutes = 0;
  let restSum = 0;
  let restCount = 0;

  for (const m of matches) {
    sets += m.setsPlayed;
    games += m.gamesPlayed;
    tiebreaks += m.tiebreaksPlayed;
    totalMinutes += m.durationMinutes;
    if (m.restHoursBefore !== null) {
      restSum += m.restHoursBefore;
      restCount++;
    }
  }

  const totalHoursText =
    override?.isUnfiltered && typeof override.courtHours === 'number'
      ? `${override.courtHours.toFixed(1)}h`
      : `${(Math.round((totalMinutes / 60) * 10) / 10).toFixed(1)}h`;

  const avgRestHours =
    override?.isUnfiltered && override.avgRestHours !== undefined
      ? override.avgRestHours
      : restCount > 0
      ? Math.round(restSum / restCount)
      : null;

  return {
    count: matches.length,
    sets,
    games,
    tiebreaks,
    totalMinutes,
    totalHoursText,
    avgRestHours,
  };
}
