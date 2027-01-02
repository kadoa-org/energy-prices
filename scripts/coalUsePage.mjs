// The coal insight: page data and CSV from the fixed yearly series in src/coalUse.mjs, which is not part of the energy
// export. Rerun its build_data.py when the Energy Institute publishes a new year, each June.
import { COAL_COUNTRIES, COAL_SHARES, COAL_STUDY, COAL_WORLD } from '../src/coalUse.mjs';

const { first, last } = COAL_STUDY;
export const COAL_SLUG = 'china-share-of-world-coal-use';
export const COAL_TITLE = `China's share of world coal use since ${first}`;
export const COAL_SUMMARY = `Coal use in China against all other countries each year from ${first} to ${last}, use per person, who burned the most since ${COAL_STUDY.shareFirst}, and what China uses its coal for.`;
export const coalPage = { title: COAL_TITLE, coal: { study: COAL_STUDY, world: COAL_WORLD, countries: COAL_COUNTRIES, shares: COAL_SHARES } };
export const coalCsv = ['country,year,coal_use_twh,share_of_world_pct,mwh_per_person',
  ...[COAL_WORLD, ...COAL_COUNTRIES].flatMap((c) => c.twh.map((v, i) => (v === null ? null : [c.name, first + i, v, ((v / COAL_WORLD.twh[i]) * 100).toFixed(2), c.mwh[i]].join(','))).filter(Boolean))].join('\n') + '\n';
