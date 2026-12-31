import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerDetailsToRecord,
  applyPlayerStatsToRecord,
  clearTennisStatsCache,
  extractRawTennisStatsId,
  formatRankingKnownAs,
  getCombinedPlayerProfile,
  getPlayerDetails,
  getPlayerList,
  getPlayerStats,
  getUpcomingMatches,
  mergePlayerListIntoRecords,
  mergePlayerRankingsIntoRecords,
  TennisStatsApiError,
} from './tennisStatsService';
import type { PlayerRecord } from '../types/rapid';

const SAMPLE_PLAYER: PlayerRecord = {
  identity: {
    playerId: 'TS:ATP:42',
    officialName: 'Ben Shelton',
    shortName: 'Shelton',
    initials: 'BS',
    nationality: 'US',
    countryName: 'United States',
    tour: 'ATP',
    hand: 'U',
    heightCm: null,
    age: 0,
    latestRank: 4,
    points: 0,
    rankDelta: 0,
    careerDistinctYears: 1,
    careerActiveYears: 1,
    jerseyPrimary: '#0F172A',
    jerseySecondary: '#008BFF',
    skinTone: '#D6A486',
    hairColor: '#1E293B',
    hairStyle: 'short',
    accentColor: '#38BDF8',
    kitBrand: 'nike',
  },
  matches: [],
};

test('tennisStatsService caches responses for 15 minutes and bypasses on forceRefresh', async () => {
  clearTennisStatsCache();
  let calls = 0;
  const fakeFetch: typeof fetch = async (input) => {
    calls++;
    const url = String(input);
    assert.ok(url.startsWith('/api/tennisstats/player-list?page=1'));
    return new Response(
      JSON.stringify({ success: true, data: [{ id: 42, name: 'Ben Shelton', gender: 'men', rank: 4 }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const first = await getPlayerList(1, { fetchImpl: fakeFetch });
  const second = await getPlayerList(1, { fetchImpl: fakeFetch });
  assert.equal(calls, 1);
  assert.equal(first.data?.length, 1);
  assert.equal(second.data?.length, 1);

  await getPlayerList(1, { fetchImpl: fakeFetch, forceRefresh: true });
  assert.equal(calls, 2);
});

test('tennisStatsService detects CORS / TypeError Failed to fetch explicitly', async () => {
  clearTennisStatsCache();
  const fakeFetch: typeof fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  await assert.rejects(
    () => getUpcomingMatches({ fetchImpl: fakeFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TennisStatsApiError);
      assert.equal(err.kind, 'cors');
      assert.match(err.message, /CORS/i);
      return true;
    }
  );
});

test('tennisStatsService surfaces unconfigured server key (503) cleanly', async () => {
  clearTennisStatsCache();
  const fakeFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ ok: false, configured: false, error: 'TENNISSTATS_API_KEY no configurada' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );

  await assert.rejects(
    () => getPlayerDetails(42, { fetchImpl: fakeFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TennisStatsApiError);
      assert.equal(err.kind, 'unconfigured');
      assert.equal(err.status, 503);
      return true;
    }
  );
});

test('tennisStatsService helpers merge player-list, player-details, and player-stats accurately', async () => {
  clearTennisStatsCache();
  assert.equal(extractRawTennisStatsId('TS:ATP:42'), '42');
  assert.equal(extractRawTennisStatsId('12345'), '12345');

  const merged = mergePlayerListIntoRecords([SAMPLE_PLAYER], {
    data: [
      { id: 99, name: 'Jannik Sinner', gender: 'men', rank: 1, points: 9800, country_short: 'it', plays: 'right' },
    ],
  });
  assert.equal(merged.length, 2);
  assert.equal(merged[0].identity.officialName, 'Jannik Sinner');
  assert.equal(merged[0].identity.hand, 'R');

  const detailed = applyPlayerDetailsToRecord(SAMPLE_PLAYER, {
    data: { age: 24, height_cm: 193, plays: 'left', points: 4500 },
  });
  assert.equal(detailed.identity.age, 24);
  assert.equal(detailed.identity.heightCm, 193);
  assert.equal(detailed.identity.hand, 'L');
  assert.equal(detailed.identity.points, 4500);

  const fakeStatsFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        data: {
          match: {
            single: {
              bo3: {
                general: {
                  service_points_won: 67.5,
                  return_points_won: 39.0,
                  service_games_won: 86.0,
                  aces: 11.2,
                },
              },
            },
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const statsRes = await getPlayerStats(42, { fetchImpl: fakeStatsFetch });
  const enriched = applyPlayerStatsToRecord(detailed, statsRes);
  assert.equal(enriched.playerStatsBySurface?.All?.metrics.spwPct, 67.5);
  assert.equal(enriched.playerStatsBySurface?.All?.metrics.rpwPct, 39.0);
  // DR = 39.0 / (100 - 67.5) = 1.2
  assert.equal(enriched.playerStatsBySurface?.All?.metrics.dominanceRatio, 1.2);
});

test('mergePlayerRankingsIntoRecords maps Top 100 ATP & WTA with real player_id and guards united-nations', () => {
  assert.equal(formatRankingKnownAs('Zverev Alexander'), 'Alexander Zverev');
  assert.equal(formatRankingKnownAs('De Minaur Alex'), 'Alex De Minaur');

  const merged = mergePlayerRankingsIntoRecords(
    [],
    {
      success: true,
      data: [
        {
          player_id: 1029,
          known_as: 'Zverev Alexander',
          atp_singles_rank: 1,
          atp_singles_rank_previous: 2,
          atp_singles_elo: 2150,
          country_short: 'de',
        },
        {
          player_id: 75,
          known_as: 'Alcaraz Carlos',
          atp_singles_rank: 3,
          atp_singles_rank_previous: 3,
          atp_singles_elo: 2120,
          country_short: 'es',
        },
      ],
    },
    {
      success: true,
      data: [
        {
          player_id: 19575,
          known_as: 'Rybakina Elena',
          wta_singles_rank: 1,
          wta_singles_rank_previous: 2,
          wta_singles_elo: 2050,
          country_short: 'kz',
        },
        {
          player_id: 19573,
          known_as: 'Sabalenka Aryna',
          wta_singles_rank: 3,
          wta_singles_rank_previous: 1,
          wta_singles_elo: 2040,
          country_short: 'united-nations',
        },
      ],
    }
  );

  assert.equal(merged.length, 4);
  const atp1 = merged.find((p) => p.identity.playerId === 'TS:ATP:1029');
  assert.ok(atp1);
  assert.equal(atp1.identity.officialName, 'Alexander Zverev');
  assert.equal(atp1.identity.latestRank, 1);
  assert.equal(atp1.identity.rankDelta, 1);
  assert.equal(atp1.identity.nationality, 'DE');

  const wta3 = merged.find((p) => p.identity.playerId === 'TS:WTA:19573');
  assert.ok(wta3);
  assert.equal(wta3.identity.officialName, 'Aryna Sabalenka');
  assert.equal(wta3.identity.latestRank, 3);
  assert.equal(wta3.identity.rankDelta, -2);
  assert.equal(wta3.identity.nationality, '');
});

test('getCombinedPlayerProfile runs details and stats in parallel and caches combined result', async () => {
  clearTennisStatsCache();
  let calls = 0;
  const fakeFetch: typeof fetch = async (input) => {
    calls++;
    const url = String(input);
    if (url.includes('/player-details')) {
      return new Response(
        JSON.stringify({ success: true, data: { id: 75, player_name: 'Carlos Alcaraz' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({ success: true, data: { match: { single: {} } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const first = await getCombinedPlayerProfile(75, { fetchImpl: fakeFetch });
  const second = await getCombinedPlayerProfile(75, { fetchImpl: fakeFetch });
  assert.equal(calls, 2);
  assert.equal(first.details?.data?.player_name, 'Carlos Alcaraz');
  assert.equal(second.playerId, '75');
});

