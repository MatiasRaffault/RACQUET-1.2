import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_PLAYERS } from '../../data/seedData';
import { computePlayerProfileData } from './playersProfileData';
import { LOCAL_PROFILE_PORTRAITS, getPlayerProfilePortrait } from '../PlayerPortrait';

test('LOCAL_PROFILE_PORTRAITS wires attached studio portraits for Zverev and Sinner', () => {
  assert.equal(
    LOCAL_PROFILE_PORTRAITS['ATP:ZVER1'],
    '/assets/aistudio/Retrato_serio_de_Alexander_Zverev-1_c0d273d6.png'
  );
  assert.equal(
    LOCAL_PROFILE_PORTRAITS['ATP:SINN1'],
    '/assets/aistudio/Jannik_Sinner__retrato_de_intensidad-2_df62a7d1.png'
  );

  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  const sinner = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:SINN1')!;
  const alcaraz = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ALCA1')!;

  const zInfo = getPlayerProfilePortrait(zverev.identity);
  const sInfo = getPlayerProfilePortrait(sinner.identity);
  const aInfo = getPlayerProfilePortrait(alcaraz.identity);

  assert.ok(zInfo?.isNewStudioPortrait);
  assert.ok(sInfo?.isNewStudioPortrait);
  assert.equal(aInfo?.isNewStudioPortrait, false);
});

test('computePlayerProfileData produces dynamic zones and 3x2 matrices without hardcoding', () => {
  const atpPlayers = ALL_PLAYERS.filter((p) => p.identity.tour === 'ATP');
  const sinner = atpPlayers.find((p) => p.identity.playerId === 'ATP:SINN1')!;
  const zverev = atpPlayers.find((p) => p.identity.playerId === 'ATP:ZVER1')!;

  const sU10 = computePlayerProfileData(sinner, atpPlayers, 'U10', 'Todas');
  const zU10 = computePlayerProfileData(zverev, atpPlayers, 'U10', 'Todas');
  const sHard = computePlayerProfileData(sinner, atpPlayers, 'ALL', 'Dura');

  assert.equal(sU10.strengthZones.length, 4);
  assert.equal(sU10.weaknessZones.length, 4);
  assert.equal(sU10.dataBetStrengths.length, 3);
  assert.equal(sU10.dataBetWeaknesses.length, 3);
  assert.equal(sU10.dataAnalyticsStrengths.length, 3);
  assert.equal(sU10.dataAnalyticsWeaknesses.length, 3);

  assert.ok(sU10.sampleSize > 0 && sU10.sampleSize <= 10);
  assert.equal(sU10.wins + sU10.losses, sU10.sampleSize);
  assert.ok(sHard.sampleSize >= sU10.sampleSize);

  // Verify player-specific data differs rather than returning hardcoded constants
  const differs =
    sU10.holdPct !== zU10.holdPct ||
    sU10.breakPct !== zU10.breakPct ||
    sU10.temperament.score !== zU10.temperament.score;
  assert.ok(differs, 'Expected computed profile metrics to differ across players');

  // Verify strength & weakness balance sums normalize cleanly to 100
  assert.equal(sU10.strengthBalance.leftPct + sU10.strengthBalance.rightPct, 100);
  assert.equal(sU10.weaknessBalance.leftPct + sU10.weaknessBalance.rightPct, 100);
});

test('computePlayerProfileData handles players with zero matches in filtered window safely', () => {
  const atpPlayers = ALL_PLAYERS.filter((p) => p.identity.tour === 'ATP');
  const basePlayer = atpPlayers[0];
  const emptyPlayer = { ...basePlayer, matches: [] };

  const profile = computePlayerProfileData(emptyPlayer, atpPlayers, 'U10', 'Césped');
  assert.equal(profile.sampleSize, 0);
  assert.equal(profile.wins, 0);
  assert.equal(profile.losses, 0);
  assert.equal(profile.strengthZones.length, 4);
  assert.equal(profile.dataBetStrengths.length, 3);
});
