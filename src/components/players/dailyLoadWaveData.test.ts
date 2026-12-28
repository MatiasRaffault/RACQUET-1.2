import test from 'node:test';
import assert from 'node:assert/strict';
import type { LoadWindowMatchSummary } from './competitiveLoadData';
import {
  buildDailyLoadWaveModel,
  computeEffectiveHours,
  computeValleyDepth,
  detectDailyLoadScale,
  formatCrestPillText,
  formatValleyRestLabel,
} from './dailyLoadWaveData';

function makeMatch(overrides: Partial<LoadWindowMatchSummary>): LoadWindowMatchSummary {
  const baseDate = Date.UTC(2026, 11, 28, 16, 0, 0);
  return {
    matchId: 'm1',
    date: '2026-12-28',
    timestamp: baseDate,
    tournamentName: 'Six Kings Slam',
    round: 'SF',
    surface: 'Hard',
    opponentName: 'Novak Djokovic',
    score: '3-6 4-6',
    won: false,
    isRetirement: false,
    isExhibition: true,
    durationMinutes: 91,
    setsPlayed: 2,
    gamesPlayed: 19,
    tiebreaksPlayed: 0,
    bestOf: 3,
    restHoursBefore: null,
    ...overrides,
  };
}

test('detectDailyLoadScale selects 4-band Bo3 vs Bo5 thresholds and labels including Peso Crítico', () => {
  const bo3 = detectDailyLoadScale([makeMatch({ bestOf: 3 })]);
  assert.equal(bo3.hasBo5Matches, false);
  assert.equal(bo3.formatLabel, 'Bo3 · Circuito');
  assert.equal(bo3.lowMax, 1.3);
  assert.equal(bo3.midMax, 2.2);
  assert.equal(bo3.highMax, 2.8);
  assert.equal(bo3.yMax, 3.4);
  assert.equal(bo3.labels.critical, 'Peso Crítico (>2.8h)');
  assert.equal(bo3.labels.high, 'Peso Alto (2.2–2.8h)');
  assert.equal(bo3.labels.mid, 'Peso Medio (1.3–2.2h)');
  assert.equal(bo3.labels.low, 'Liviano (<1.3h)');

  const bo5 = detectDailyLoadScale([makeMatch({ bestOf: 3 }), makeMatch({ matchId: 'm2', bestOf: 5 })]);
  assert.equal(bo5.hasBo5Matches, true);
  assert.equal(bo5.formatLabel, 'Bo5 · Grand Slam');
  assert.equal(bo5.lowMax, 2.0);
  assert.equal(bo5.midMax, 3.2);
  assert.equal(bo5.highMax, 4.2);
  assert.equal(bo5.yMax, 5.0);
  assert.equal(bo5.labels.critical, 'Peso Crítico (>4.2h)');
  assert.equal(bo5.labels.high, 'Peso Alto (3.2–4.2h)');
  assert.equal(bo5.labels.mid, 'Peso Medio (2.0–3.2h)');
  assert.equal(bo5.labels.low, 'Liviano (<2.0h)');
});

test('computeEffectiveHours adds 0.25h per tiebreak and caps at yMax', () => {
  const eff = computeEffectiveHours({ durationMinutes: 98, tiebreaksPlayed: 1 }, 3.4);
  assert.ok(Math.abs(eff - (98 / 60 + 0.25)) < 1e-6);

  const capped = computeEffectiveHours({ durationMinutes: 300, tiebreaksPlayed: 3 }, 5.0);
  assert.equal(capped, 5.0);
});

test('computeValleyDepth reflects recovery hours and ICC v2 residual load decay', () => {
  // Fallback mode without previous peak load
  assert.equal(computeValleyDepth(22), 1.1);
  assert.equal(computeValleyDepth(35), 1.1);
  assert.equal(computeValleyDepth(40), 0.55);
  assert.equal(computeValleyDepth(48), 0.35);
  assert.equal(computeValleyDepth(72), 0.35);
  assert.equal(computeValleyDepth(null), 0.35);

  // ICC v2 Sec. 3.1: L_valle = max(0, L_prev - 0.045 * R)
  assert.equal(computeValleyDepth(22, 3.2), 2.21);
  assert.equal(computeValleyDepth(24, 2.5), 1.42);
  assert.equal(computeValleyDepth(48, 2.0), 0);
});

test('formatCrestPillText and formatValleyRestLabel match exact user spec', () => {
  assert.equal(
    formatCrestPillText({
      dayNumber: 14,
      lastName: 'Djokovic',
      gamesPlayed: 19,
      tiebreaksPlayed: 0,
      durationHours: 1.516,
    }),
    'D14 · Djokovic · 19g · 1.5h'
  );
  assert.equal(
    formatCrestPillText({
      dayNumber: 13,
      lastName: 'Ruud',
      gamesPlayed: 22,
      tiebreaksPlayed: 1,
      durationHours: 1.633,
    }),
    'D13 · Ruud · 22g · 1 TB · 1.6h'
  );
  assert.equal(formatValleyRestLabel(49), '49h descanso');
  assert.equal(formatValleyRestLabel(36), '36h descanso');
  assert.equal(formatValleyRestLabel(22), '22h poco descanso');
});

test('buildDailyLoadWaveModel handles adjacent D13/D14 Zverev matches with anti-collision and valley trough', () => {
  const dayMs = 86_400_000;
  const dec28 = Date.UTC(2026, 11, 28, 18, 0, 0);
  const ruud = makeMatch({
    matchId: 'ruud',
    date: '2026-12-27',
    timestamp: dec28 - dayMs,
    opponentName: 'Casper Ruud',
    score: '7-6(5) 6-3',
    won: true,
    durationMinutes: 98,
    gamesPlayed: 22,
    tiebreaksPlayed: 1,
    restHoursBefore: null,
  });
  const djoko = makeMatch({
    matchId: 'djoko',
    date: '2026-12-28',
    timestamp: dec28,
    opponentName: 'Novak Djokovic',
    score: '3-6 4-6',
    won: false,
    durationMinutes: 91,
    gamesPlayed: 19,
    tiebreaksPlayed: 0,
    restHoursBefore: 22,
  });

  const model = buildDailyLoadWaveModel([djoko, ruud], 14);
  assert.equal(model.crests.length, 2);
  assert.equal(model.crests[0].dayNumber, 13);
  assert.equal(model.crests[1].dayNumber, 14);
  assert.equal(model.crests[0].pillText, 'D13 · Ruud · 22g · 1 TB · 1.6h');
  assert.equal(model.crests[1].pillText, 'D14 · Djokovic · 19g · 1.5h');
  // Adjacent matches must have real vertical pixel separation (>= 27px) so pills never touch
  assert.ok(Math.abs(model.crests[0].pillAnchorYPx - model.crests[1].pillAnchorYPx) >= 27);
  // Both near the right edge must align right so pills stay inside the card
  assert.equal(model.crests[0].align, 'right');
  assert.equal(model.crests[1].align, 'right');
  // In 30D, adjacent match-day X-axis pills get nudged apart
  const model30Adj = buildDailyLoadWaveModel([djoko, ruud], 30);
  const d29 = model30Adj.axisDays.find((d) => d.dayNumber === 29);
  const d30 = model30Adj.axisDays.find((d) => d.dayNumber === 30);
  assert.ok(d29 && d30 && d29.axisNudgeXPx < 0 && d30.axisNudgeXPx > 0);
  // Valley between D13 and D14 must exist with 22h poco descanso
  assert.equal(model.valleys.length, 1);
  assert.equal(model.valleys[0].label, '22h poco descanso');
  assert.equal(model.valleys[0].isLowRest, true);
  // Bicolor stroke segments present (high-impact coral up + emerald down)
  assert.ok(model.segments.some((s) => s.color === '#F97316'));
  assert.ok(model.segments.some((s) => s.color === '#10B981'));
});

test('buildDailyLoadWaveModel handles empty window and 30D window', () => {
  const empty = buildDailyLoadWaveModel([], 14);
  assert.equal(empty.crests.length, 0);
  assert.equal(empty.segments.length, 0);
  assert.equal(empty.axisDays.length, 14);

  const dayMs = 86_400_000;
  const end = Date.UTC(2026, 11, 28, 18, 0, 0);
  const m1 = makeMatch({ matchId: 'm1', timestamp: end - 20 * dayMs, bestOf: 5, durationMinutes: 195, tiebreaksPlayed: 2, gamesPlayed: 42 });
  const m2 = makeMatch({ matchId: 'm2', timestamp: end - 10 * dayMs, bestOf: 3, durationMinutes: 110, tiebreaksPlayed: 0, gamesPlayed: 21, restHoursBefore: 230 });
  const m3 = makeMatch({ matchId: 'm3', timestamp: end, bestOf: 3, durationMinutes: 95, tiebreaksPlayed: 1, gamesPlayed: 22, restHoursBefore: 235 });

  const model30 = buildDailyLoadWaveModel([m1, m2, m3], 30);
  assert.equal(model30.scale.formatLabel, 'Bo5 · Grand Slam');
  assert.equal(model30.scale.isMixedFormats, true);
  assert.equal(model30.scale.displayBadgeLabel, 'Mixto · Bo3 + Bo5');
  assert.equal(model30.crests[0].isHighWeight, true);
  assert.equal(model30.crests[0].isBo5, true);
  assert.equal(model30.crests[1].isBo5, false);
  assert.equal(model30.formatTransitions.length, 1);
  assert.equal(model30.formatTransitions[0].label, '→ BO3');
  assert.equal(model30.axisDays.length, 30);
  assert.equal(model30.valleys.length, 2);
  assert.equal(model30.valleys[0].label, '230h descanso');

  // Explicit BO3 filter suppresses transition markers and forces Bo3 scale
  const modelBo3 = buildDailyLoadWaveModel([m2, m3], 30, 'BO3');
  assert.equal(modelBo3.scale.formatLabel, 'Bo3 · Circuito');
  assert.equal(modelBo3.scale.displayBadgeLabel, 'Bo3 · Circuito');
  assert.equal(modelBo3.formatTransitions.length, 0);
});

