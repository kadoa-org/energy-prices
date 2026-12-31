import { expect, test } from 'bun:test';
import { COUNTRIES, STATES } from '../src/areas.mjs';

test('the menus list every state with DC and every European country page', () => {
  expect(STATES).toHaveLength(51);
  expect(COUNTRIES).toHaveLength(28);
  expect(STATES.find((s) => s.label === 'District of Columbia').value).toBe('district-of-columbia');
});
