import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTennisStatsMatchEvents } from './tennisStatsMatchService';

test('parseTennisStatsMatchEvents parses real event 1014221 (Alcaraz vs Zverev) accurately', () => {
  const realEvent = {
    id: 1014221,
    home_player1_id: 1029,
    away_player1_id: 75,
    unix_start_time: 1795367700,
    groundType: 'hard',
    tournament_name: 'Finals - Turin ATP',
    match_type: 'single',
    json_final_score: [
      { set1: { away: '6', home: '2' } },
      { set2: { away: '7', home: '6' } },
      { set2_tiebreak: { away: '9', home: '7' } },
    ],
    tournament_master_id: 7174,
    event_status: 'FINISHED',
    winner: 'away',
    home_player_names: 'Alexander Zverev',
    away_player_names: 'Carlos Alcaraz',
    match_stats: {
      match: {
        aces: { home: 4, away: 7 },
        double_faults: { home: 1, away: 3 },
        first_serve_points_won: {
          home: { pct: 54, won: 27, total: 50 },
          away: { pct: 70, won: 31, total: 44 },
        },
        second_serve_points_won: {
          home: { pct: 42, won: 8, total: 19 },
          away: { pct: 48, won: 15, total: 31 },
        },
        break_points_saved: {
          home: { won: 3, total: 7 },
          away: { won: 3, total: 5 },
        },
        service_points_won: {
          home: { pct: 51, won: 35, total: 69 },
          away: { pct: 61, won: 46, total: 75 },
        },
        service_games_won: {
          home: { pct: 60, won: 6, total: 10 },
          away: { pct: 80, won: 8, total: 10 },
        },
      },
    },
  };

  const { matches, exhibitions } = parseTennisStatsMatchEvents(75, 'ATP', [realEvent], 'Carlos Alcaraz');
  assert.equal(matches.length, 1);
  assert.equal(exhibitions.length, 0);

  const m = matches[0];
  assert.equal(m.won, true);
  assert.equal(m.wonFirstSet, true);
  assert.equal(m.wonStraightSets, true);
  assert.equal(m.tiebreaksPlayed, 1);
  assert.equal(m.score, '6-2 7-6(7)');
  assert.equal(m.playerGames, 13);
  assert.equal(m.opponentGames, 8);
  assert.equal(m.totalGames, 21);
  assert.equal(m.firstSetGames, 8);
  assert.equal(m.opponentName, 'Alexander Zverev');
  assert.equal(m.baseSurface, 'Hard');
  assert.equal(m.tournamentLevel, 'M');
  assert.equal(m.hasCompleteServeStats, true);
  assert.equal(m.playerStats.aces, 7);
  assert.equal(m.playerStats.doubleFaults, 3);
  assert.equal(m.playerStats.servicePoints, 75);
  assert.equal(m.playerStats.firstServesIn, 44);
  assert.equal(m.playerStats.firstServePointsWon, 31);
  assert.equal(m.playerStats.secondServePointsWon, 15);
  assert.equal(m.playerStats.breakPointsSaved, 3);
  assert.equal(m.playerStats.breakPointsFaced, 5);
  assert.equal(m.opponentStats.aces, 4);
  assert.equal(m.opponentStats.breakPointsFaced, 7);
  assert.equal(m.opponentStats.breakPointsSaved, 3);
});

test('parseTennisStatsMatchEvents separates exhibitions and never invents missing box scores', () => {
  const exhibition = {
    id: 1019538,
    home_player1_id: 75,
    away_player1_id: 1029,
    unix_start_time: 1798650000,
    groundType: 'hard',
    tournament_name: 'Six Kings Slam Exhibition Men',
    match_type: 'single',
    json_final_score: [
      { set1: { away: '3', home: '6' } },
      { set2: { away: '1', home: '6' } },
    ],
    event_status: 'FINISHED',
    winner: 'home',
  };

  const { matches, exhibitions } = parseTennisStatsMatchEvents(75, 'ATP', [exhibition]);
  assert.equal(matches.length, 0);
  assert.equal(exhibitions.length, 1);
  assert.equal(exhibitions[0].isExhibition, true);
  assert.equal(exhibitions[0].hasCompleteServeStats, false);
  assert.equal(exhibitions[0].playerStats.aces, null);
  assert.equal(exhibitions[0].playerStats.doubleFaults, null);
  assert.equal(exhibitions[0].won, true);
  assert.equal(exhibitions[0].score, '6-3 6-1');
});

test('parseTennisStatsMatchEvents maps historical opponent_rank_at_match, country ISO, and fallback name', () => {
  const enrichedEvent = {
    id: 2020111,
    home_player1_id: 75,
    away_player1_id: 1029,
    unix_start_time: 1795367700,
    groundType: 'clay',
    tournament_name: 'Six Kings Slam Exhibition Men',
    match_type: 'single',
    json_final_score: [
      { set1: { away: '3', home: '6' } },
      { set2: { away: '4', home: '6' } },
    ],
    event_status: 'FINISHED',
    winner: 'home',
    opponent_rank_at_match: 2,
    opponent_name: 'Alexander Zverev',
    opponent_country_iso: 'de',
  };

  const { exhibitions } = parseTennisStatsMatchEvents(75, 'ATP', [enrichedEvent]);
  assert.equal(exhibitions.length, 1);
  assert.equal(exhibitions[0].opponentRank, 2);
  assert.equal(exhibitions[0].opponentName, 'Alexander Zverev');
  assert.equal(exhibitions[0].opponentNationality, 'DE');

  const unEvent = {
    ...enrichedEvent,
    id: 2020222,
    tournament_name: 'Madrid Open',
    opponent_rank_at_match: 3,
    opponent_name: 'Aryna Sabalenka',
    opponent_country_iso: 'united-nations',
  };
  const { matches } = parseTennisStatsMatchEvents(75, 'WTA', [unEvent]);
  assert.equal(matches[0].opponentRank, 3);
  assert.equal(matches[0].opponentNationality, '');
});

