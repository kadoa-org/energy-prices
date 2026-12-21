import { expect, test } from 'bun:test';
import { countLeads, mixOf, whole } from '../src/GenerationMap.jsx';
import { GENERATION_KEYS as K, GENERATION_PERIODS as P, GENERATION_STATES as S, GENERATION_US as US } from '../src/stateGeneration.mjs';

const row = (o, roof = 0) => [...K.map((k) => o[k] ?? 0), roof];

test('rooftop solar can decide the largest source', () => {
  const r = row({ gas: 34, solar: 40, hydro: 10 }, 15);
  expect(mixOf(r, K).top.key).toBe('solar');
  expect(mixOf(r, K, false).top.key).toBe('gas');
  expect(mixOf(r, K, false).total).toBe(69);
});

test('other never leads, and DC is not counted as a state', () => {
  const states = [{ code: 'AA', rows: [row({ other: 60, coal: 30, gas: 10 })] }, { code: 'DC', rows: [row({ gas: 5 })] }];
  expect(countLeads(states, K, 0)).toMatchObject({ coal: 1, gas: 0, other: 0 });
});

test('small shares do not round to zero', () => {
  expect(whole(0.3)).toBe('<1%');
  expect(whole(0)).toBe('0%');
});

test('every period counts 50 states and adds up to the US', () => {
  expect(S.length).toBe(51);
  P.forEach((p, i) => {
    expect(Object.values(countLeads(S, K, i)).reduce((a, b) => a + b, 0)).toBe(50);
    const sum = S.reduce((a, s) => a + mixOf(s.rows[i], K).total, 0);
    expect(Math.abs(sum / mixOf(US[i], K).total - 1)).toBeLessThan(0.002);
  });
});

test('the 2018 map matches EIA shares published at the time', () => {
  const i = P.indexOf(2018), top = (code) => mixOf(S.find((s) => s.code === code).rows[i], K, false).top;
  for (const [code, key, share] of [['WV', 'coal', 92.25], ['WA', 'hydro', 69.28], ['PA', 'nuclear', 38.76], ['SD', 'hydro', 49.67], ['HI', 'oil', 68.89], ['NV', 'gas', 67.33]]) {
    expect(top(code).key).toBe(key);
    expect(Math.abs(top(code).share - share)).toBeLessThan(1.5);
  }
});
