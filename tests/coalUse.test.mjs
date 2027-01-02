import { expect, test } from 'bun:test';
import { COAL_COUNTRIES, COAL_SHARES, COAL_STUDY, COAL_WORLD } from '../src/coalUse.mjs';
import { coalCsv } from '../scripts/coalUsePage.mjs';

const { first, last, shareFirst } = COAL_STUDY, china = COAL_COUNTRIES[0];
test('every series covers every year', () => {
  for (const c of [COAL_WORLD, ...COAL_COUNTRIES]) { expect(c.twh.length).toBe(last - first + 1); expect(c.mwh.length).toBe(c.twh.length); }
  for (const s of COAL_SHARES) expect(s.share.length).toBe(last - shareFirst + 1);
});
test('China is listed first and stays above half of the world from 2011', () => {
  expect(china.name).toBe('China');
  const above = china.twh.map((v, i) => v / COAL_WORLD.twh[i] > 0.5);
  expect(first + above.indexOf(true)).toBe(2011);
  expect(above.slice(2011 - first).every(Boolean)).toBe(true);
});
test('the listed countries never add up to more than the world', () => {
  COAL_WORLD.twh.forEach((w, i) => expect(COAL_COUNTRIES.reduce((t, c) => t + (c.twh[i] ?? 0), 0)).toBeLessThanOrEqual(w));
});
test('the CSV has no empty figures', () => expect(coalCsv).not.toMatch(/null|undefined|NaN|,,/));
