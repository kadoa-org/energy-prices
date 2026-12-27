import { expect, test } from 'bun:test';
import { TANK_LITERS, sharedWeeks, tankCosts } from '../src/fullTank.mjs';
import { MONTHLY_PAY } from '../src/takeHomePay.mjs';
import { WORLD_TANK } from '../src/worldTank.mjs';
import { bandOf, worldShare } from '../src/TankMap.jsx';

const weekly = (v, dates = ['2026-01-05', '2026-01-12']) => dates.map((d) => [d, v]);

test('a tank is 60 liters everywhere, priced per gallon in the US and per liter elsewhere', () => {
  const { costs } = tankCosts({ US: weekly(3.785411784), DE: weekly(2) }, { US: 3000, DE: 3000 }, 2);
  expect(costs.US.tank).toBeCloseTo(60);
  expect(costs.US.share).toBeCloseTo(2);
  expect(costs.DE.tank).toBeCloseTo(120);
  expect(costs.DE.share).toBeCloseTo(4);
});

test('countries are averaged over the same weeks, skipping one that a country has not reported', () => {
  const us = [['2026-01-05', 1], ['2026-01-12', 1], ['2026-01-19', 1], ['2026-01-26', 9]];
  const de = [['2026-01-05', 1], ['2026-01-19', 3]];
  expect(sharedWeeks([us, de], 2)).toEqual(['2026-01-05', '2026-01-19']);
  const r = tankCosts({ US: us, DE: de }, { US: 100, DE: 100 }, 2);
  expect([r.from, r.to]).toEqual(['2026-01-05', '2026-01-19']);
  expect(r.costs.DE.tank).toBeCloseTo(120);
});

test('too few shared weeks give no result, and missing pay is an error', () => {
  expect(tankCosts({ US: weekly(1), DE: weekly(1) }, { US: 1, DE: 1 }, 4)).toBeNull();
  expect(() => tankCosts({ US: weekly(1) }, {}, 2)).toThrow('No take-home pay');
});

test('take-home pay covers the US, the EU average and all 27 countries', () => {
  expect(Object.keys(MONTHLY_PAY).length).toBe(29);
  expect(MONTHLY_PAY.US).toBeGreaterThan(MONTHLY_PAY.EU27_2020);
});

test('every world row has a price and average pay, median pay is not above it by much, and none repeats the US or the EU', () => {
  expect(new Set(WORLD_TANK.map((r) => r.code)).size).toBe(WORLD_TANK.length);
  for (const r of WORLD_TANK) {
    expect(r.price).toBeGreaterThan(0);
    expect(MONTHLY_PAY[r.code]).toBeUndefined();
    const share = ((r.price * TANK_LITERS) / r.average.pay) * 100;
    // A currency mix-up shows as a share far outside this range (Serbia's pay is in euros, its prices in dinars).
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(300);
    if (r.median) expect(r.median.pay / r.average.pay).toBeLessThan(1.6);
  }
});

test('the largest countries are all on the map', () => {
  const codes = WORLD_TANK.map((r) => r.code);
  for (const code of ['RU', 'CA', 'CN', 'BR', 'AU', 'IN', 'ID', 'ZA', 'JP', 'GB', 'MX', 'TR', 'NG', 'PK']) expect(codes).toContain(code);
});

test('bands take their lower edge, and shares from 10% on are whole numbers', () => {
  expect(bandOf(1.99).label).toBe('Under 2%');
  expect(bandOf(2).label).toBe('2 to 5%');
  expect([worldShare(8.71), worldShare(9.96), worldShare(224.9)]).toEqual(['8.7%', '10%', '225%']);
});
