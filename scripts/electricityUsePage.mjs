// The electricity use insight: page data and CSV from the fixed yearly series in src/electricityUse.mjs, which is not
// part of the energy export. Rerun its build_data.py when EIA publishes a new year.
import { USE_STATES, USE_STUDY } from '../src/electricityUse.mjs';

const { first, last } = USE_STUDY;
export const USE_SLUG = 'electricity-use-per-person-by-state';
export const USE_TITLE = `Electricity use per person by state since ${first}`;
export const USE_SUMMARY = `Electricity used per person in every state, each year from ${first} to ${last}, split into homes, businesses and industry, what drove North Dakota's rise, and home use against price.`;
export const usePage = { title: USE_TITLE, use: { study: USE_STUDY, states: USE_STATES } };
export const useCsv = ['state,year,homes_kwh_per_person,businesses_kwh_per_person,industry_kwh_per_person,total_kwh_per_person',
  ...USE_STATES.flatMap((s) => s.rows.map((r, i) => [s.name, first + i, ...r, r[0] + r[1] + r[2]].join(',')))].join('\n') + '\n';
