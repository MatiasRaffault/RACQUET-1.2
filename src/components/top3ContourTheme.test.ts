import test from 'node:test';
import assert from 'node:assert/strict';
import { getPodiumContourTheme } from './Top3ListGlowOverlay';

test('getPodiumContourTheme returns gold, silver, and bronze-mint tiers for BEST mode top 3', () => {
  const first = getPodiumContourTheme(0, false);
  const second = getPodiumContourTheme(1, false);
  const third = getPodiumContourTheme(2, false);

  assert.equal(first?.tier, 'gold');
  assert.equal(second?.tier, 'silver');
  assert.equal(third?.tier, 'bronze');
  assert.ok(first && second && third);
  assert.notEqual(first.beamHex, second.beamHex);
  assert.notEqual(second.beamHex, third.beamHex);
});

test('getPodiumContourTheme returns worst warning tiers for WORST mode top 3', () => {
  const first = getPodiumContourTheme(0, true);
  const second = getPodiumContourTheme(1, true);
  const third = getPodiumContourTheme(2, true);

  assert.equal(first?.tier, 'worst1');
  assert.equal(second?.tier, 'worst2');
  assert.equal(third?.tier, 'worst3');
});

test('getPodiumContourTheme returns null for rows outside top 3', () => {
  assert.equal(getPodiumContourTheme(-1, false), null);
  assert.equal(getPodiumContourTheme(3, false), null);
  assert.equal(getPodiumContourTheme(10, true), null);
});
