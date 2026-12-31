import { expect, test } from 'bun:test';
import { priceText } from '../src/format.mjs';
import { againstUS, fit, fuelDescription, fuelLead, fuelSentence, fuelTitle, inArea, missingNote, utilitySentence, utilityTitle } from '../src/headline.mjs';
import { blankMonths, cents, fixed, money, trailingMean, trailingPrice } from '../src/model.mjs';

const fuel = (slug, seo, extra = {}) => ({ slug, seo, unit: 'a gallon', ...extra });
const page = (f, location, value, date, yearChange, extra = {}) => ({ fuel: f, location, lines: [{ grade: 'Regular', summary: { value, date, yearChange } }], locations: [location], usSummary: { value: 4.828 }, ...extra });
const US = { slug: null, name: 'United States', type: 'us' }, NEW_ENGLAND = { slug: 'new-england', name: 'New England (PADD 1A)', type: 'padd' };

test('a half cent rounds up, as EIA rounds it', () => {
  expect([5.015, 1.005, 8.575, 5.0149].map((v) => money(v))).toEqual(['$5.02', '$1.01', '$8.58', '$5.01']);
  expect(fixed(-0.25, 1)).toBe('-0.3');
  expect(cents(16.25)).toBe('16.3¢');
  expect(priceText(0.1745, 'per kWh')).toBe('17.5¢');
  expect(money(null)).toBe('–');
});

test('a fuel page leads with its price, place and week', () => {
  const p = page(fuel('heating-oil', 'Heating Oil', { seasonal: true }), NEW_ENGLAND, 4.733, '2026-12-14', 30);
  expect(fuelSentence(p)).toBe('Heating oil averaged $4.73 a gallon in New England in the week of 14 Dec 2026, up 30% on a year earlier.');
  expect(fuelTitle(p)).toBe('Heating Oil Prices in New England: $4.73, 14 Dec 2026');
  expect(fuelDescription(p)).toContain('US average $4.83.');
  expect(fuelSentence(page(fuel('gasoline', 'Gas'), US, 3.393, '2026-12-14', 0.04))).toEndWith('in the US in the week of 14 Dec 2026, unchanged on a year earlier.');
  expect(fuelSentence(page(fuel('propane', 'Propane'), US, 2.8, '2026-12-14', null))).toEndWith('in the week of 14 Dec 2026.');
});

test('place names read as places, without EIA district codes', () => {
  expect(inArea(US)).toBe('in the US');
  expect(inArea({ slug: 'x', name: 'Rocky Mountain (PADD 4)', type: 'padd' })).toBe('in the Rocky Mountain region');
  expect(inArea({ slug: 'x', name: 'Midwest (PADD 2)', type: 'padd' })).toBe('in the Midwest');
  expect(inArea({ slug: 'x', name: 'Texas', type: 'state' })).toBe('in Texas');
});

test('titles never pass their limit, however long the utility name', () => {
  const st = { name: 'Colorado', code: 'CO' };
  for (const name of ['LADWP', 'Xcel Energy (Public Service Company of Colorado)', 'UNS Electric']) expect(utilityTitle({ name, price12: 17 }, st).length).toBeLessThanOrEqual(60);
  expect(utilityTitle({ name: 'UNS Electric', price12: 13.4 }, st)).toBe('UNS Electric Rates in Colorado: 13.4¢ per kWh');
  expect(() => fit(5, 'too long')).toThrow();
});

const months = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'].map((m) => `${m}-01`);
test('a month EIA left blank is left out and named, on both sides of a comparison', () => {
  const full = months.map((m) => [m, 10]), short = full.filter(([m]) => m !== '2026-04-01');
  expect(blankMonths([full, full], '2026-09-01')).toEqual([]);
  expect(blankMonths([full, short], '2026-09-01')).toEqual([5]);
  expect(trailingPrice(short, short.map(([m]) => [m, 40]), '2026-09-01')).toBeNull();
  expect(trailingPrice(short, short.map(([m]) => [m, 40]), '2026-09-01', [5])).toBe(25);
  // The month skipped this year is skipped in the year it is compared with, even though that year has it.
  expect(trailingMean(full.map(([m, v]) => [m, m === '2026-04-01' ? 1000 : v]), '2026-09-01', [5])).toBe(10);
  const u = { name: 'Edison', price12: 31.7, bill12: 177, month: '2026-09-01', missing: ['2026-04-01'] };
  expect(missingNote(u)).toBe('EIA has no figure for April 2026, so the 12-month figures cover the other 11 months.');
  expect(utilitySentence(u)).toContain('over 11 of the 12 months to September 2026');
});
test('with three months blank there is no yearly figure', () => {
  const list = months.slice(3).map((m) => [m, 10]);
  expect(blankMonths([list], '2026-09-01')).toEqual([]);
  expect(trailingMean(list, '2026-09-01', blankMonths([list], '2026-09-01'))).toBeNull();
});

test('a fuel page leads with its price, place and week', () => {
  expect(fuelLead(page(fuel('gasoline', 'Gas'), US, 3.393, '2026-12-14', 0.04))).toBe('Regular gas averaged $3.39 a gallon in the US in the week of 14 Dec 2026.');
  expect(againstUS(6.29, 4.79)).toBe('31% higher here');
  expect(againstUS(4.44, 4.79)).toBe('7% lower here');
  expect(againstUS(4.8, 4.79)).toBe('About the same here');
});
