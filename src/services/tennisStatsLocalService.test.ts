import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTennisStatsSnapshot, UNRANKED_SENTINEL } from './tennisStatsLocalService';

test('parseTennisStatsSnapshot parses real public/data/tennisstats.json with zero fabricated stats', () => {
  const raw = JSON.parse(fs.readFileSync('public/data/tennisstats.json', 'utf8'));
  const snap = parseTennisStatsSnapshot(raw);

  assert.equal(snap.tournamentCount, 13);
  assert.equal(snap.matchCount, 76);
  assert.equal(snap.singlesMatchCount, 50);
  assert.equal(snap.liveMatchCount, 7);

  const atpPlayers = snap.players.filter((p) => p.identity.tour === 'ATP');
  const wtaPlayers = snap.players.filter((p) => p.identity.tour === 'WTA');
  assert.ok(atpPlayers.length >= 50, `expected >=50 ATP players, got ${atpPlayers.length}`);
  assert.ok(wtaPlayers.length >= 40, `expected >=40 WTA players, got ${wtaPlayers.length}`);

  const shelton = atpPlayers.find((p) => p.identity.officialName === 'Ben Shelton');
  assert.ok(shelton, 'expected Ben Shelton in ATP players');
  assert.equal(shelton.identity.latestRank, 4);
  assert.equal(shelton.identity.nationality, 'US');
  assert.equal(shelton.identity.formPointsLast12, 71.2);
  assert.equal(shelton.matches.length, 1);
  assert.equal(shelton.matches[0].hasCompleteServeStats, false);
  assert.equal(shelton.matches[0].playerStats.aces, null);
  assert.equal(shelton.matches[0].playerStats.doubleFaults, null);
  assert.equal(shelton.matches[0].durationMinutes, null);

  const gauff = wtaPlayers.find((p) => p.identity.officialName === 'Coco Gauff');
  assert.ok(gauff, 'expected Coco Gauff in WTA players');
  assert.equal(gauff.identity.latestRank, 4);
  assert.equal(gauff.identity.nationality, 'US');
  assert.equal(gauff.identity.formPointsLast12, 75.4);

  // Unranked players use sentinel instead of inventing a rank
  const unranked = snap.players.filter((p) => p.identity.latestRank === UNRANKED_SENTINEL);
  assert.ok(unranked.length > 0, 'expected unranked players to keep sentinel');

  // Featured matches sorted LIVE first
  assert.equal(snap.featuredMatches[0].status, 'live');
  assert.ok(snap.news.length >= 2);
});

test('parseTennisStatsSnapshot handles empty overview safely', () => {
  const snap = parseTennisStatsSnapshot({ updatedAt: '2026-12-31T00:00:00.000Z', overview: { data: [] } });
  assert.equal(snap.players.length, 0);
  assert.equal(snap.tournaments.length, 0);
  assert.equal(snap.featuredMatches.length, 0);
  assert.equal(snap.matchCount, 0);
});

test('parseTennisStatsSnapshot throws on invalid root payload', () => {
  assert.throws(() => parseTennisStatsSnapshot(null), /formato JSON válido/);
});
