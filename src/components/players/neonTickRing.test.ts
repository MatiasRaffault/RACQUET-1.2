import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatHitRateRingLabel,
  getHitRateRingTheme,
} from './NeonTickRing';

test('getHitRateRingTheme maps >= 65% to emerald OVER', () => {
  assert.deepEqual(getHitRateRingTheme(65), {
    color: '#10B981',
    secondaryColor: '#34D399',
    direction: 'OVER',
  });
  assert.deepEqual(getHitRateRingTheme(93.3), {
    color: '#10B981',
    secondaryColor: '#34D399',
    direction: 'OVER',
  });
  assert.deepEqual(getHitRateRingTheme(100), {
    color: '#10B981',
    secondaryColor: '#34D399',
    direction: 'OVER',
  });
});

test('getHitRateRingTheme maps [50%, 65%) to sky OVER', () => {
  assert.deepEqual(getHitRateRingTheme(50), {
    color: '#0EA5E9',
    secondaryColor: '#38BDF8',
    direction: 'OVER',
  });
  assert.deepEqual(getHitRateRingTheme(58.0), {
    color: '#0EA5E9',
    secondaryColor: '#38BDF8',
    direction: 'OVER',
  });
  assert.deepEqual(getHitRateRingTheme(64.9), {
    color: '#0EA5E9',
    secondaryColor: '#38BDF8',
    direction: 'OVER',
  });
});

test('getHitRateRingTheme maps < 50% and invalid values to coral UNDER', () => {
  assert.deepEqual(getHitRateRingTheme(49.9), {
    color: '#F43F5E',
    secondaryColor: '#FB7185',
    direction: 'UNDER',
  });
  assert.deepEqual(getHitRateRingTheme(33.3), {
    color: '#F43F5E',
    secondaryColor: '#FB7185',
    direction: 'UNDER',
  });
  assert.deepEqual(getHitRateRingTheme(0), {
    color: '#F43F5E',
    secondaryColor: '#FB7185',
    direction: 'UNDER',
  });
  assert.deepEqual(getHitRateRingTheme(Number.NaN), {
    color: '#F43F5E',
    secondaryColor: '#FB7185',
    direction: 'UNDER',
  });
});

test('formatHitRateRingLabel handles decimal values, clamping, and 100%', () => {
  assert.equal(formatHitRateRingLabel(93.33), '93.3%');
  assert.equal(formatHitRateRingLabel(58), '58.0%');
  assert.equal(formatHitRateRingLabel(0), '0.0%');
  assert.equal(formatHitRateRingLabel(-5), '0.0%');
  assert.equal(formatHitRateRingLabel(100), '100%');
  assert.equal(formatHitRateRingLabel(99.96), '100%');
  assert.equal(formatHitRateRingLabel(120), '100%');
});
