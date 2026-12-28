import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlayerMedicalProfile } from '../../engine/medicalTelemetry';
import {
  buildRiskBreakdownData,
  buildSurfaceIncidenceData,
} from './medicalCardsData';
import type { PlayerRecord } from '../../types/rapid';

function makeMockPlayer(officialName: string, tour: 'ATP' | 'WTA' = 'ATP'): PlayerRecord {
  return {
    identity: {
      officialName,
      tour,
      countryCode: 'DE',
      rank: 1,
      points: 8000,
    },
    matches: [],
  } as unknown as PlayerRecord;
}

test('buildRiskBreakdownData maps real Zverev profile accurately without altering math', () => {
  const player = makeMockPlayer('Alexander Zverev', 'ATP');
  const profile = getPlayerMedicalProfile(player, 18);
  const data = buildRiskBreakdownData(profile);

  assert.equal(data.riskScore, profile.riskIndexPct);
  assert.equal(data.factors.length, 4);
  assert.deepEqual(
    data.factors.map((f) => f.key),
    ['recency', 'recurrence', 'load', 'surface']
  );
  assert.deepEqual(
    data.factors.map((f) => f.weightPct),
    [40, 20, 30, 10]
  );
  for (const f of data.factors) {
    assert.ok(f.percent >= 0 && f.percent <= 100);
  }
  assert.ok(data.dominantFactor.label.length > 0);
});

test('buildSurfaceIncidenceData buckets Zverev 5 events into 2 Dura indoor, 2 Arcilla, 1 Césped', () => {
  const player = makeMockPlayer('Alexander Zverev', 'ATP');
  const profile = getPlayerMedicalProfile(player, 0);
  const data = buildSurfaceIncidenceData(profile);

  assert.equal(data.totalEvents, 5);
  const hard = data.surfaces.find((s) => s.key === 'hard_indoor');
  const clay = data.surfaces.find((s) => s.key === 'clay');
  const grass = data.surfaces.find((s) => s.key === 'grass');

  assert.equal(hard?.count, 2);
  assert.equal(hard?.shortLabel, 'Dura indoor');
  assert.equal(clay?.count, 2);
  assert.equal(grass?.count, 1);
});

test('buildSurfaceIncidenceData excludes Fuera de gira and splits dual surfaces', () => {
  const sinner = getPlayerMedicalProfile(makeMockPlayer('Jannik Sinner', 'ATP'), 0);
  const sinnerData = buildSurfaceIncidenceData(sinner);
  // Sinner has 4 total events: 1 Fuera de gira (ignored), 1 Dura, 1 Arcilla, 1 Dura indoor
  assert.equal(sinnerData.totalEvents, 3);
  assert.equal(sinnerData.surfaces.find((s) => s.key === 'hard_indoor')?.count, 2);
  assert.equal(sinnerData.surfaces.find((s) => s.key === 'clay')?.count, 1);
  assert.equal(sinnerData.surfaces.find((s) => s.key === 'grass')?.count, 0);

  const alcaraz = getPlayerMedicalProfile(makeMockPlayer('Carlos Alcaraz', 'ATP'), 0);
  const alcarazData = buildSurfaceIncidenceData(alcaraz);
  // Alcaraz has 3 events: "Arcilla / Césped", "Arcilla", "Dura"
  assert.equal(alcarazData.totalEvents, 3);
  assert.equal(alcarazData.surfaces.find((s) => s.key === 'clay')?.count, 2);
  assert.equal(alcarazData.surfaces.find((s) => s.key === 'grass')?.count, 1);
  assert.equal(alcarazData.surfaces.find((s) => s.key === 'hard_indoor')?.count, 1);
});

test('handles 0-event player cleanly with BAJO RIESGO and zero surface counts', () => {
  const emptyPlayer = getPlayerMedicalProfile(makeMockPlayer('Jugador Sin Historial', 'ATP'), 0);
  const risk = buildRiskBreakdownData(emptyPlayer);
  const surf = buildSurfaceIncidenceData(emptyPlayer);

  assert.equal(risk.riskScore, 0);
  assert.equal(risk.riskLevel, 'BAJO RIESGO');
  assert.equal(risk.dominantFactor.label, 'Sin factores activos');
  assert.equal(risk.dominantFactor.pointsText, '0 pts');
  assert.equal(surf.totalEvents, 0);
  assert.ok(surf.surfaces.every((s) => s.count === 0));
});

test('eventMatchesSurfaceKey matches single, indoor, and dual surfaces and rejects off-tour', async () => {
  const { eventMatchesSurfaceKey } = await import('./medicalCardsData');
  assert.equal(eventMatchesSurfaceKey('Dura indoor', 'hard_indoor'), true);
  assert.equal(eventMatchesSurfaceKey('Dura', 'hard_indoor'), true);
  assert.equal(eventMatchesSurfaceKey('Dura / Arcilla', 'hard_indoor'), true);
  assert.equal(eventMatchesSurfaceKey('Dura / Arcilla', 'clay'), true);
  assert.equal(eventMatchesSurfaceKey('Arcilla / Césped', 'grass'), true);
  assert.equal(eventMatchesSurfaceKey('Arcilla indoor', 'clay'), true);
  assert.equal(eventMatchesSurfaceKey('Césped', 'clay'), false);
  assert.equal(eventMatchesSurfaceKey('Fuera de gira', 'hard_indoor'), false);
});
