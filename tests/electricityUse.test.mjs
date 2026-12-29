import { expect, test } from 'bun:test';
import { USE_STATES, USE_STUDY } from '../src/electricityUse.mjs';
import { USE_SLUG, useCsv } from '../scripts/electricityUsePage.mjs';

const get = (code) => USE_STATES.find((s) => s.code === code);
const at = (code, y) => get(code).rows[y - USE_STUDY.first].reduce((a, v) => a + v, 0);
test('every state, DC and the US has every year', () => {
  expect(USE_STATES.length).toBe(52);
  for (const s of USE_STATES) { expect(s.rows.length).toBe(USE_STUDY.last - USE_STUDY.first + 1); for (const r of s.rows) expect(r.every((v) => v >= 0) && r.length === 3).toBe(true); }
});
test("totals match EIA's published use per person", () => {
  for (const [code, year, kwh] of [['ND', 1960, 1818], ['CA', 1960, 3609], ['ND', 2024, 37522], ['CA', 2024, 6242], ['WY', 2024, 29344]]) expect(Math.abs(at(code, year) - kwh)).toBeLessThanOrEqual(2);
});
test('the download has a row per state and year', () => {
  expect(USE_SLUG).toBe('electricity-use-per-person-by-state');
  expect(useCsv.trim().split('\n').length).toBe(1 + 52 * (USE_STUDY.last - USE_STUDY.first + 1));
});
