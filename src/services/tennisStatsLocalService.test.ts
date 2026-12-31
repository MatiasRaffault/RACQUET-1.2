import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LOCAL_TENNISSTATS_URL,
  loadLocalTennisStats,
  parseTennisStatsSnapshot,
  REMOTE_TENNISSTATS_URL,
  UNRANKED_SENTINEL,
} from './tennisStatsLocalService';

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

import {
  computeRankingTop3Podium,
  sortAndFilterRankingPlayers,
} from '../engine/analyticsEngine';
import { getCategoryMetricItems } from '../engine/playersModuleEngine';

test('parseTennisStatsSnapshot handles empty overview safely', () => {
  const snap = parseTennisStatsSnapshot({ updatedAt: '2026-12-31T00:00:00.000Z', overview: { data: [] } });
  assert.equal(snap.players.length, 0);
  assert.equal(snap.tournaments.length, 0);
  assert.equal(snap.featuredMatches.length, 0);
  assert.equal(snap.matchCount, 0);
  assert.equal(snap.playerStatsCount, 0);
});

test('parseTennisStatsSnapshot maps playerStats (match.single.bo3.general + hard) and computes DR', () => {
  const sample = {
    updatedAt: '2026-12-31T05:00:00.000Z',
    overview: {
      data: [
        {
          unique_tournament_id: 99,
          name: 'United Cup ATP',
          matches: [
            {
              id: 1001,
              unix_start_time: 1798700000,
              home_player1_id: 42,
              home_player1_name: 'Ben Shelton',
              home_player1_rank: 4,
              home_player1_country_short: 'us',
              home_player1_gender: 'men',
              away_player1_id: 77,
              away_player1_name: 'Arthur Fils',
              away_player1_rank: 12,
              away_player1_country_short: 'fr',
              away_player1_gender: 'men',
              match_type: 'single',
              isfinished: 0,
              competition_json: { ground_type: 'hard', gender: 'men', category: 'ATP - Main', year: 2026 },
            },
          ],
        },
      ],
    },
    playerStats: {
      '42': {
        everything_json: JSON.stringify({
          match: {
            single: {
              bo3: {
                general: {
                  matches: 40,
                  service_points_won: 66.0,
                  return_points_won: 40.8,
                  service_games_won: 85.2,
                  return_games_won: 24.5,
                  first_serve_percent: 64.1,
                  first_serve_points_won: 75.4,
                  second_serve_points_won: 51.2,
                  aces: 9.4,
                  double_faults: 3.1,
                  break_points_saved: { saved: 68, total: 100 },
                  break_points_converted: '42/100',
                },
                hard: {
                  matches: 25,
                  service_points_won: 68.0,
                  return_points_won: 38.4,
                  aces: 10.5,
                },
              },
            },
          },
        }),
        form_json: { wins: 30, losses: 10 },
      },
      '77': {
        service_points_won: { match: { single: { bo3: { general: 0.625 } } } },
        return_points_won: { match: { single: { bo3: { general: 0.375 } } } },
        aces: { match: { single: { bo3: { general: { per_match: 5.2 } } } } },
        double_faults: { match: { single: { bo3: { general: { avg: 2.8 } } } } },
      },
    },
  };

  const snap = parseTennisStatsSnapshot(sample);
  assert.equal(snap.playerStatsCount, 2);

  const shelton = snap.players.find((p) => p.identity.officialName === 'Ben Shelton');
  assert.ok(shelton?.playerStatsBySurface?.All);
  const all = shelton.playerStatsBySurface.All.metrics;
  assert.equal(all.spwPct, 66.0);
  assert.equal(all.rpwPct, 40.8);
  assert.equal(all.holdPct, 85.2);
  assert.equal(all.breakPct, 24.5);
  assert.equal(all.firstServeInPct, 64.1);
  assert.equal(all.firstServeWonPct1, 75.4);
  assert.equal(all.secondServeWonPct1, 51.2);
  assert.equal(all.acesPerMatch, 9.4);
  assert.equal(all.doubleFaultsPerMatch, 3.1);
  assert.equal(all.bpSavedPct, 68.0);
  assert.equal(all.bpConvertedPct1, 42.0);
  assert.equal(all.winRatePct, 75);
  // DR = RPW / (100 - SPW) = 40.8 / (100 - 66.0) = 1.20
  assert.equal(all.dominanceRatio, 1.2);

  // Surface-specific node parsed
  assert.equal(shelton.playerStatsBySurface.Hard?.metrics.spwPct, 68.0);
  assert.equal(shelton.playerStatsBySurface.Hard?.metrics.dominanceRatio, 1.2);

  // Per-metric nested shape + unit-interval scaling works too
  const fils = snap.players.find((p) => p.identity.officialName === 'Arthur Fils');
  assert.ok(fils?.playerStatsBySurface?.All);
  assert.equal(fils.playerStatsBySurface.All.metrics.spwPct, 62.5);
  assert.equal(fils.playerStatsBySurface.All.metrics.rpwPct, 37.5);
  assert.equal(fils.playerStatsBySurface.All.metrics.dominanceRatio, 1.0);
  assert.equal(fils.playerStatsBySurface.All.metrics.acesPerMatch, 5.2);
  assert.equal(fils.playerStatsBySurface.All.metrics.doubleFaultsPerMatch, 2.8);

  // Top Index sorting & podium use playerStats without needing finished box-scores
  const rowsAll = sortAndFilterRankingPlayers(snap.players, {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'dominanceRatio',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    search: '',
    sortOrder: 'BEST',
  });
  assert.equal(rowsAll[0].player.officialName, 'Ben Shelton');
  assert.equal(rowsAll[0].activeMetricValue, 1.2);
  assert.equal(rowsAll[0].qualified, true);
  assert.equal(rowsAll[0].hasPlayerStatsAggregate, true);
  const podium = computeRankingTop3Podium(rowsAll);
  assert.equal(podium.length, 2);

  // Surface switch picks hard stats
  const rowsHard = sortAndFilterRankingPlayers(snap.players, {
    tour: 'ATP',
    period: 'U5',
    surface: 'Hard',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'spwPct',
    mode: 'DATA_ANALYTICS',
    subTab: 'CORE',
    search: '',
    sortOrder: 'BEST',
  });
  assert.equal(rowsHard[0].metrics.spwPct, 68.0);

  // Players sidebar displays real formatted values instead of '—'
  const items = getCategoryMetricItems(shelton, 'DATA_ANALYTICS', 'CLUTCH_PRESION', 'U15', 'All');
  const spwItem = items.find((i) => i.def.key === 'spwPct');
  const bpSavedItem = items.find((i) => i.def.key === 'bpSavedPct');
  assert.equal(spwItem?.valueFormatted, '66.0%');
  assert.equal(spwItem?.deltaFormatted, 'L12');
  assert.equal(bpSavedItem?.valueFormatted, '68.0%');
});

test('parseTennisStatsSnapshot throws on invalid root payload', () => {
  assert.throws(() => parseTennisStatsSnapshot(null), /formato JSON válido/);
});

test('loadLocalTennisStats fetches remote GitHub raw URL with cache-busting timestamp first', async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    calls.push(String(input));
    return new Response(
      JSON.stringify({ updatedAt: '2026-12-31T05:00:00.000Z', overview: { data: [] } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const snap = await loadLocalTennisStats(fakeFetch);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].startsWith(`${REMOTE_TENNISSTATS_URL}?t=`));
  assert.equal(snap.sourceOrigin, 'remote');
});

test('loadLocalTennisStats falls back to local /data/tennisstats.json when remote fails', async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.startsWith(REMOTE_TENNISSTATS_URL)) {
      return new Response('Not Found', { status: 404, statusText: 'Not Found' });
    }
    return new Response(
      JSON.stringify({ updatedAt: '2026-12-31T04:00:00.000Z', overview: { data: [] } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const snap = await loadLocalTennisStats(fakeFetch);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].startsWith(`${REMOTE_TENNISSTATS_URL}?t=`));
  assert.equal(calls[1], LOCAL_TENNISSTATS_URL);
  assert.equal(snap.sourceOrigin, 'local');
});
