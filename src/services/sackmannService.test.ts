import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMatchDedupeKey,
  buildRecordsFromSackmannCsvs,
  clearSackmannCache,
  iocToIso2,
  loadSackmannData,
  mergeLivePlayersOntoSackmann,
  parseCsvRows,
  parseSackmannScore,
} from './sackmannService';
import { sortAndFilterRankingPlayers } from '../engine/analyticsEngine';
import { getPlayerMetricSeries } from '../engine/playersModuleEngine';
import { computePlayerLoad } from '../components/players/competitiveLoadData';
import { analyzePlayerDNA } from '../engine/playerDnaAnalysis';
import { getMetricDef } from '../engine/metricsCatalog';
import type { FilterState } from '../types/rapid';

const SAMPLE_HEADER =
  'tourney_id,tourney_name,surface,draw_size,tourney_level,tourney_date,match_num,winner_id,winner_seed,winner_entry,winner_name,winner_hand,winner_ht,winner_ioc,winner_age,loser_id,loser_seed,loser_entry,loser_name,loser_hand,loser_ht,loser_ioc,loser_age,score,best_of,round,minutes,w_ace,w_df,w_svpt,w_1stIn,w_1stWon,w_2ndWon,w_SvGms,w_bpSaved,w_bpFaced,l_ace,l_df,l_svpt,l_1stIn,l_1stWon,l_2ndWon,l_SvGms,l_bpSaved,l_bpFaced,winner_rank,winner_rank_points,loser_rank,loser_rank_points';

const SAMPLE_ATP_CSV = [
  SAMPLE_HEADER,
  '2025-580,Australian Open,Hard,128,G,20250126,300,206173,1,,Jannik Sinner,R,191,ITA,23.4,100644,2,,Alexander Zverev,R,198,GER,27.7,6-3 7-6(4) 6-3,5,F,162,6,2,88,57,48,18,14,0,0,12,2,99,67,44,17,14,5,8,1,11830,2,8135',
  '2025-404,Indian Wells,Hard,96,M,20250315,299,207989,2,,Carlos Alcaraz,R,183,ESP,21.8,206173,1,,Jannik Sinner,R,191,ITA,23.6,7-6(5) 6-4,3,SF,115,4,3,74,47,36,15,11,3,4,7,1,71,44,33,13,11,2,4,3,7010,1,11330',
].join('\n');

test('parseCsvRows handles quoted fields, escaped quotes, and missing values as empty string', () => {
  const csv = 'a,b,c\n"Sinner, Jannik",10,\n"Test ""Q""",20,30';
  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].a, 'Sinner, Jannik');
  assert.equal(rows[0].b, '10');
  assert.equal(rows[0].c, '');
  assert.equal(rows[1].a, 'Test "Q"');
});

test('parseSackmannScore parses sets, games, tiebreaks, bagels, and retirements accurately', () => {
  const tb = parseSackmannScore('6-3 7-6(4) 6-3');
  assert.equal(tb.status, 'Finished');
  assert.equal(tb.setsPlayed, 3);
  assert.equal(tb.winnerGames, 19);
  assert.equal(tb.loserGames, 12);
  assert.equal(tb.totalGames, 31);
  assert.equal(tb.firstSetGames, 9);
  assert.equal(tb.tiebreaksPlayed, 1);
  assert.equal(tb.winnerStraightSets, true);

  const ret = parseSackmannScore('6-0 2-1 RET');
  assert.equal(ret.status, 'Retired');
  assert.equal(ret.winnerBagelSet, true);

  const wo = parseSackmannScore('W/O');
  assert.equal(wo.status, 'Walkover');
  assert.equal(wo.totalGames, null);
});

test('iocToIso2 converts Tennis Abstract 3-letter IOC codes to ISO-2 codes', () => {
  assert.equal(iocToIso2('ESP'), 'ES');
  assert.equal(iocToIso2('GER'), 'DE');
  assert.equal(iocToIso2('SRB'), 'RS');
  assert.equal(iocToIso2('ITA'), 'IT');
  assert.equal(iocToIso2('SUI'), 'CH');
  assert.equal(iocToIso2('NED'), 'NL');
  assert.equal(iocToIso2('BLR'), 'BY');
  assert.equal(iocToIso2(''), '');
});

test('buildRecordsFromSackmannCsvs maps all official match stats and powers every engine', () => {
  const built = buildRecordsFromSackmannCsvs('ATP', [{ year: 2025, csv: SAMPLE_ATP_CSV }]);
  assert.equal(built.matchCount, 2);
  assert.equal(built.players.length, 3);

  const sinner = built.players.find((p) => p.identity.officialName === 'Jannik Sinner')!;
  assert.ok(sinner);
  assert.equal(sinner.identity.nationality, 'IT');
  assert.equal(sinner.matches.length, 2);

  // Verify exact raw serve stats from AO 2025 Final
  const aoFinal = sinner.matches.find((m) => m.tournamentName === 'Australian Open')!;
  assert.ok(aoFinal);
  assert.equal(aoFinal.date, '2025-01-26');
  assert.equal(aoFinal.durationMinutes, 162);
  assert.equal(aoFinal.playerStats.aces, 6);
  assert.equal(aoFinal.playerStats.doubleFaults, 2);
  assert.equal(aoFinal.playerStats.servicePoints, 88);
  assert.equal(aoFinal.playerStats.firstServesIn, 57);
  assert.equal(aoFinal.playerStats.firstServePointsWon, 48);
  assert.equal(aoFinal.playerStats.secondServePointsWon, 18);
  assert.equal(aoFinal.playerStats.serviceGamesObserved, 14);
  assert.equal(aoFinal.playerStats.breakPointsSaved, 0);
  assert.equal(aoFinal.playerStats.breakPointsFaced, 0);
  assert.equal(aoFinal.opponentStats.aces, 12);
  assert.equal(aoFinal.opponentStats.breakPointsSaved, 5);
  assert.equal(aoFinal.opponentStats.breakPointsFaced, 8);

  // Verify downstream engines consume real Sackmann matches seamlessly
  const filters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
    sortOrder: 'BEST',
  };
  const rankingRows = sortAndFilterRankingPlayers(built.players, filters);
  assert.equal(rankingRows.length, 3);
  const sinnerRow = rankingRows.find((r) => r.player.officialName === 'Jannik Sinner')!;
  assert.equal(sinnerRow.activeMetricValue, 6.5); // (6 + 7) / 2

  const series = getPlayerMetricSeries(sinner, 'acesPerMatch', 'U5', 'All', 5);
  assert.equal(series.points.length, 2);
  assert.equal(series.windowAvg, 6.5);

  const dna = analyzePlayerDNA(sinnerRow, rankingRows, getMetricDef('acesPerMatch'), filters);
  assert.equal(dna.sampleQuality.validMatches, 2);

  // ICC uses real minutes (162 min = 2.7h)
  const zverev = built.players.find((p) => p.identity.officialName === 'Alexander Zverev')!;
  const zLoad = computePlayerLoad(
    zverev,
    built.players,
    '14D',
    'MIXTO',
    new Date('2025-01-27T18:00:00Z')
  );
  assert.equal(zLoad.courtHours, 2.7);
});

test('loadSackmannData falls back to latest available year with HTTP 200 without inventing missing years', async () => {
  clearSackmannCache();
  const requestedUrls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes('atp_matches_2025.csv')) {
      return new Response(SAMPLE_ATP_CSV, { status: 200 });
    }
    return new Response('Not found', { status: 404 });
  };

  const result = await loadSackmannData({
    forceRefresh: true,
    currentYear: 2026,
    fetchImpl: fakeFetch,
  });

  assert.ok(requestedUrls.some((u) => u.includes('atp_matches_2026.csv')));
  assert.ok(requestedUrls.some((u) => u.includes('atp_matches_2025.csv')));
  assert.deepEqual(result.loadedYears.ATP, [2025]);
  assert.deepEqual(result.loadedYears.WTA, []);
  assert.equal(result.matchCount, 2);
  assert.equal(result.players.length, 3);
  assert.equal(result.fromCache, false);
});

test('mergeLivePlayersOntoSackmann deduplicates by date + players and lets live data win on collision', () => {
  const base = buildRecordsFromSackmannCsvs('ATP', [{ year: 2025, csv: SAMPLE_ATP_CSV }]).players;
  const sinnerBase = base.find((p) => p.identity.officialName === 'Jannik Sinner')!;
  const aoMatch = sinnerBase.matches.find((m) => m.tournamentName === 'Australian Open')!;

  const dedupeKeyA = buildMatchDedupeKey('2025-01-26', 'Jannik Sinner', 'Alexander Zverev');
  const dedupeKeyB = buildMatchDedupeKey('2025-01-26', 'alexander zverev', 'jannik sinner');
  assert.equal(dedupeKeyA, dedupeKeyB);

  const liveOverride = {
    ...sinnerBase,
    identity: { ...sinnerBase.identity, playerId: 'API:SINN-LIVE' },
    matches: [
      {
        ...aoMatch,
        matchId: 'LIVE:AO25-FINAL',
        playerStats: { ...aoMatch.playerStats, aces: 9 }, // live updated stat wins
      },
      {
        ...aoMatch,
        matchId: 'LIVE:NEW-MATCH',
        date: '2025-04-10',
        timestamp: Date.UTC(2025, 3, 10, 12, 0, 0),
        opponentName: 'Taylor Fritz',
        playerStats: { ...aoMatch.playerStats, aces: 11 },
      },
    ],
  };

  const merged = mergeLivePlayersOntoSackmann(base, [liveOverride]);
  const sinnerMerged = merged.find((p) => p.identity.officialName === 'Jannik Sinner')!;
  // 2 Sackmann + 1 new live match (duplicate AO Final collapsed into 1!)
  assert.equal(sinnerMerged.matches.length, 3);
  const aoMerged = sinnerMerged.matches.find((m) => m.date === '2025-01-26')!;
  assert.equal(aoMerged.matchId, 'LIVE:AO25-FINAL');
  assert.equal(aoMerged.playerStats.aces, 9);
});
