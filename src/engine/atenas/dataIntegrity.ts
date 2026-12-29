import type { MatchStatus, PlayerMatchStats } from '../../types/rapid';
import { RULESETS, type Ruleset } from './constants';

export type DatePrecision = 'timestamp' | 'day' | 'tournamentStart' | 'week' | 'unknown';

export interface DataIssue {
  rule: string;
  severity: 'hard' | 'soft';
  detail: string;
}

export type ServiceGamesInfo =
  | { kind: 'observed'; a: number; b: number }
  | { kind: 'bounded'; a: [number, number]; b: [number, number] }
  | { kind: 'unknown'; reason: string };

export interface ParsedSetScore {
  a: number;
  b: number;
  tb?: { a: number; b: number };
}

export interface IntegrityInput {
  playerA: PlayerMatchStats;
  playerB: PlayerMatchStats;
  sets: ParsedSetScore[];
  status: MatchStatus;
  winner?: 'A' | 'B';
  ruleset?: Ruleset;
  durationMinutes?: number | null;
  totalPointsPlayed?: number | null;
}

export interface IntegrityResult {
  valid: boolean;
  quarantined: boolean;
  issues: DataIssue[];
}

/** Parse set score string like "6-4 7-6(5)" into structured partials */
export function parseSetScores(score: string): ParsedSetScore[] {
  if (!score) return [];
  const sets: ParsedSetScore[] = [];
  const tokens = score.trim().split(/\s+/);
  for (const tok of tokens) {
    const m = tok.match(/^(\d+)-(\d+)(?:\((\d+)\))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (m[3] !== undefined) {
      const loserTb = Number(m[3]);
      sets.push({
        a,
        b,
        tb: a > b ? { a: Math.max(7, loserTb + 2), b: loserTb } : { a: loserTb, b: Math.max(7, loserTb + 2) },
      });
    } else {
      sets.push({ a, b });
    }
  }
  return sets;
}

/**
 * Derive honest serviceGames bounds (Vol. 1 §1.5, D-11 fix).
 * Never uses JS/Python inconsistent round(totalGames / 2).
 */
export function deriveServiceGamesInfo(
  observedA: number | null | undefined,
  observedB: number | null | undefined,
  sets: ParsedSetScore[]
): ServiceGamesInfo {
  if (
    typeof observedA === 'number' &&
    Number.isFinite(observedA) &&
    observedA >= 0 &&
    typeof observedB === 'number' &&
    Number.isFinite(observedB) &&
    observedB >= 0
  ) {
    return { kind: 'observed', a: observedA, b: observedB };
  }

  if (sets.length === 0) {
    return { kind: 'unknown', reason: 'SERVICE_GAMES_UNKNOWN' };
  }

  let loA = 0;
  let hiA = 0;
  let loB = 0;
  let hiB = 0;

  for (const s of sets) {
    const isTb = Boolean(s.tb) || (s.a === 7 && s.b === 6) || (s.a === 6 && s.b === 7);
    if (isTb) {
      // Regular games = 12; tie-break is NOT a service game
      loA += 6;
      hiA += 6;
      loB += 6;
      hiB += 6;
    } else {
      const g = s.a + s.b;
      const lo = Math.floor(g / 2);
      const hi = Math.ceil(g / 2);
      loA += lo;
      hiA += hi;
      loB += lo;
      hiB += hi;
    }
  }

  return { kind: 'bounded', a: [loA, hiA], b: [loB, hiB] };
}

/** Hold% interval when SvGms is bounded [lo, hi] (Vol. 1 §1.5). */
export function computeBoundedHoldInterval(
  bpFaced: number,
  bpSaved: number,
  svGmsBound: [number, number]
): { lo: number; hi: number; point: number | null } {
  const breaksConceded = Math.max(0, bpFaced - bpSaved);
  const [gLo, gHi] = svGmsBound;
  if (gLo <= 0) return { lo: 0, hi: 1, point: null };
  const lo = Math.max(0, Math.min(1, 1 - breaksConceded / gLo));
  const hi = Math.max(0, Math.min(1, 1 - breaksConceded / gHi));
  return {
    lo,
    hi,
    point: hi - lo <= 0.02 ? (lo + hi) / 2 : null,
  };
}

function isValidSetScore(s: ParsedSetScore, ruleset: Ruleset, isFinalSet: boolean, isRetired: boolean): boolean {
  const hi = Math.max(s.a, s.b);
  const lo = Math.min(s.a, s.b);
  if (hi < 0 || lo < 0) return false;
  if (isRetired) return true;

  if (isFinalSet && ruleset.finalSetFormat === 'MATCH_TB10') {
    return hi >= 10 && hi - lo >= 2;
  }

  const target = ruleset.setTargetGames; // 6 or 4
  if (isFinalSet && ruleset.finalSetRule === 'ADVANTAGE') {
    return (hi === target && lo <= target - 2) || (hi > target && hi - lo === 2);
  }

  const tbAt = isFinalSet && ruleset.finalSetTbAtGames !== null ? ruleset.finalSetTbAtGames : target;
  if (tbAt === target) {
    if (hi === target && lo <= target - 2) return true;
    if (hi === target + 1 && (lo === target - 1 || lo === target)) return true;
    return false;
  }
  // e.g. finalSetTbAtGames = 12 (historic Wimbledon)
  if (hi === target && lo <= target - 2) return true;
  if (hi > target && hi <= tbAt && hi - lo === 2) return true;
  if (hi === tbAt + 1 && lo === tbAt) return true;
  return false;
}

/**
 * Pure boxscore integrity validator implementing all 12 ATENAS rules (IR-01 .. IR-12, Vol. 1 §1.4).
 * Hard rules quarantine the record; soft rules keep it flagged in issues.
 */
export function validateMatchIntegrity(input: IntegrityInput): IntegrityResult {
  const issues: DataIssue[] = [];
  const ruleset = input.ruleset ?? RULESETS.BO3_TB7_FINALTB7;
  const isRetired = input.status === 'Retired';
  const isWalkover = input.status === 'Walkover' || input.status === 'Cancelled';

  const checkPlayer = (label: 'A' | 'B', ps: PlayerMatchStats) => {
    const svpt = ps.servicePoints;
    const firstIn = ps.firstServesIn;
    const firstWon = ps.firstServePointsWon;
    const secondWon = ps.secondServePointsWon;
    const df = ps.doubleFaults;
    const aces = ps.aces;
    const bpS = ps.breakPointsSaved;
    const bpF = ps.breakPointsFaced;
    const svGms = ps.serviceGamesObserved;

    if (svpt !== null && firstIn !== null && df !== null) {
      const secondServes = svpt - firstIn;
      // IR-01: df <= svpt - 1stIn
      if (df > secondServes) {
        issues.push({ rule: 'IR-01', severity: 'hard', detail: `${label}: df (${df}) > 2nd serves (${secondServes})` });
      }
    }
    if (svpt !== null && firstWon !== null && secondWon !== null && aces !== null) {
      // IR-02: ace <= 1stWon + 2ndWon <= svpt
      const won = firstWon + secondWon;
      if (aces > won || won > svpt) {
        issues.push({ rule: 'IR-02', severity: 'hard', detail: `${label}: ace (${aces}) <= won (${won}) <= svpt (${svpt}) violated` });
      }
    }
    if (firstWon !== null && firstIn !== null && firstWon > firstIn) {
      // IR-03: 1stWon <= 1stIn
      issues.push({ rule: 'IR-03', severity: 'hard', detail: `${label}: 1stWon (${firstWon}) > 1stIn (${firstIn})` });
    }
    if (secondWon !== null && svpt !== null && firstIn !== null && secondWon > svpt - firstIn) {
      // IR-04: 2ndWon <= svpt - 1stIn
      issues.push({ rule: 'IR-04', severity: 'hard', detail: `${label}: 2ndWon (${secondWon}) > 2nd serves (${svpt - firstIn})` });
    }
    if (bpS !== null && bpF !== null && bpS > bpF) {
      // IR-05: bpS <= bpF
      issues.push({ rule: 'IR-05', severity: 'hard', detail: `${label}: bpS (${bpS}) > bpF (${bpF})` });
    }
    if (bpF !== null && bpS !== null && svGms !== null && bpF - bpS > svGms) {
      // IR-06: bpF - bpS <= SvGms
      issues.push({ rule: 'IR-06', severity: 'hard', detail: `${label}: breaks conceded (${bpF - bpS}) > SvGms (${svGms})` });
    }
  };

  checkPlayer('A', input.playerA);
  checkPlayer('B', input.playerB);

  const svGmsA = input.playerA.serviceGamesObserved;
  const svGmsB = input.playerB.serviceGamesObserved;
  const nSets = input.sets.length;
  const tbCount = input.sets.filter(
    (s) => Boolean(s.tb) || (s.a === 7 && s.b === 6) || (s.a === 6 && s.b === 7)
  ).length;
  const totalGames = input.sets.reduce((acc, s) => acc + s.a + s.b, 0);

  if (svGmsA !== null && svGmsB !== null && nSets > 0) {
    // IR-07: |SvGms_A - SvGms_B| <= nSets
    if (Math.abs(svGmsA - svGmsB) > nSets) {
      issues.push({ rule: 'IR-07', severity: 'hard', detail: `|SvGms_A (${svGmsA}) - SvGms_B (${svGmsB})| > nSets (${nSets})` });
    }
    // IR-08 (soft): SvGms_A + SvGms_B == totalGames - tiebreaks
    if (totalGames > 0 && svGmsA + svGmsB !== totalGames - tbCount) {
      issues.push({
        rule: 'IR-08',
        severity: 'soft',
        detail: `SvGms sum (${svGmsA + svGmsB}) != totalGames (${totalGames}) - tiebreaks (${tbCount})`,
      });
    }
  }

  // IR-09 (soft): svpt_A + svpt_B == totalPointsPlayed (when provided)
  if (
    typeof input.totalPointsPlayed === 'number' &&
    input.playerA.servicePoints !== null &&
    input.playerB.servicePoints !== null
  ) {
    const sum = input.playerA.servicePoints + input.playerB.servicePoints;
    if (sum !== input.totalPointsPlayed) {
      issues.push({ rule: 'IR-09', severity: 'soft', detail: `svpt sum (${sum}) != totalPoints (${input.totalPointsPlayed})` });
    }
  }

  // IR-10: Set scores compatible with ruleset & status
  if (!isWalkover && nSets > 0) {
    const setsNeeded = Math.floor(ruleset.bestOf / 2) + 1;
    let aSets = 0;
    let bSets = 0;
    for (let i = 0; i < nSets; i++) {
      const s = input.sets[i];
      const isFinalSet = i === nSets - 1 && nSets === ruleset.bestOf;
      const isIncompleteRetired = isRetired && i === nSets - 1;
      if (!isValidSetScore(s, ruleset, isFinalSet, isIncompleteRetired)) {
        issues.push({ rule: 'IR-10', severity: 'hard', detail: `Invalid set score ${s.a}-${s.b} for ruleset ${ruleset.rulesetId}` });
      }
      if (!isIncompleteRetired) {
        if (s.a > s.b) aSets++;
        else if (s.b > s.a) bSets++;
      }
    }

    // IR-11: COMPLETED => winner fulfills format (2 sets Bo3, 3 sets Bo5)
    if (input.status === 'Finished') {
      const expectedWinnerSets = input.winner === 'A' ? aSets : input.winner === 'B' ? bSets : Math.max(aSets, bSets);
      const loserSets = input.winner === 'A' ? bSets : input.winner === 'B' ? aSets : Math.min(aSets, bSets);
      if (expectedWinnerSets !== setsNeeded || loserSets >= setsNeeded) {
        issues.push({ rule: 'IR-11', severity: 'hard', detail: `Completed match sets ${aSets}-${bSets} incompatible with bestOf=${ruleset.bestOf}` });
      }
    }
  }

  // IR-12 (soft): 15 <= minutes <= 720 (Isner-Mahut Wimbledon 2010 = 665 min)
  if (typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)) {
    if (input.durationMinutes < 15 || input.durationMinutes > 720) {
      issues.push({ rule: 'IR-12', severity: 'soft', detail: `durationMinutes (${input.durationMinutes}) outside [15, 720]` });
    }
  }

  const quarantined = issues.some((i) => i.severity === 'hard');
  return { valid: issues.length === 0, quarantined, issues };
}

/**
 * Date-free deterministic match deduplication key (Vol. 1 §1.6, D-21 fix).
 * Distinguishes two matches between the same players 10 days apart in different tournaments/rounds.
 */
export function buildMatchKeyV2(
  tourneyCanonicalId: string,
  roundOrder: number,
  playerAId: string,
  playerBId: string,
  seasonYear: number
): string {
  const [p1, p2] = playerAId < playerBId ? [playerAId, playerBId] : [playerBId, playerAId];
  return `${tourneyCanonicalId}|${roundOrder}|${p1}|${p2}|${seasonYear}`;
}

/**
 * Interval-aware hourly rest check (Vol. 1 §1.3, D-01 fix).
 * Returns null if day-level uncertainty straddles the threshold.
 */
export function evaluateRestThresholdHours(
  restDays: number,
  thresholdHours: number,
  precision: DatePrecision,
  exactHours?: number | null
): boolean | null {
  if (precision === 'timestamp' && typeof exactHours === 'number' && Number.isFinite(exactHours)) {
    return exactHours < thresholdHours;
  }
  if (precision === 'day') {
    const lo = Math.max(0, restDays * 24 - 24);
    const hi = restDays * 24 + 24;
    if (hi < thresholdHours) return true;
    if (lo >= thresholdHours) return false;
    return null; // UNKNOWN_REST: interval straddles threshold
  }
  return null;
}

/** Point-in-time guard helper (Vol. 1 §1.9) */
export function isMatchStrictlyBeforeAsOf(matchDateIso: string, asOfIso: string): boolean {
  return matchDateIso < asOfIso;
}
