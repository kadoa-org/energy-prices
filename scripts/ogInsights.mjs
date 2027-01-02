// Link previews for every energy insight and the card the other pages share, from the built page data, with the shared layout in og-insight.mjs. Each
// image goes next to the page data as og-<slug>.png, so it is published with the run it describes.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderOgImages } from './og-insight.mjs';
import { carRange } from '../src/cars.mjs';
import { cents, dateLabel, money, monthLabel } from '../src/model.mjs';

const root = resolve(import.meta.dirname, '..');
const data = join(root, 'public/data');
const load = (slug) => { const f = join(data, `insights/${slug}.json`); const page = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; return page?.unavailable ? null : page; };
// The site's series colours (SERIES_COLOURS in LineChart.jsx) and the PJM chart's colours (PJM_COLOURS in App.jsx).
const BLUE = '#154275', ORANGE = '#c84c04', TEAL = '#28a197', LIGHT = '#eeae86', GREY = '#c3c6c8';
const pct = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const images = [];

const grid = load('data-center-grid-costs');
if (grid) {
  const a = grid.grid.all, pc = (v) => `${Math.round(v)}%`;
  images.push({
    out: join(data, 'og-data-center-grid-costs.png'), title: 'Data centers raise energy burdens most in rural areas', source: 'Feng and You, Nature Energy',
    key: `Rise in the share of households spending over 6% of income on energy, ${grid.grid.year}.`,
    figures: grid.grid.burden.byArea.filter((r) => r.group !== 'Suburban').map((r) => ({ value: `+${r.increase.toFixed(1)}`, label: `in every 100 ${r.group.toLowerCase()} households`, colour: r.group === 'Rural' ? ORANGE : BLUE })),
  });
}
const world = load('world-energy-by-source');
if (world) {
  // Solar's share now, and the fossil share at the two ends of the IEA's range.
  const u = world.useful, p = u.study, idx = (k) => u.keys.indexOf(k) + 1, total = (r) => r.slice(1).reduce((a, v) => a + v, 0);
  const fossil = (r) => (r[idx('coal')] + r[idx('oil')] + r[idx('gas')]) / total(r), pc = (v) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
  const now = u.history.at(-1);
  const iea = (id) => u.scenarios.find((s) => s.id === id), endYear = u.scenarios[0].rows.at(-1)[0];
  images.push({
    out: join(data, 'og-world-energy-by-source.png'), title: world.title, source: 'Our World in Data, IEA, bp, Way et al.',
    key: `Solar's share of world useful energy now, and the fossil share in ${endYear} in IEA scenarios.`,
    figures: [
      { value: pc(now[idx('solar')] / total(now)), label: `of useful energy from solar, ${p.estimateYear} estimate`, colour: ORANGE },
      { value: pc(fossil(iea('iea-cps').rows.at(-1))), label: `fossil fuels in ${endYear}, IEA current policies`, colour: BLUE },
      { value: pc(fossil(iea('iea-nze').rows.at(-1))), label: `fossil fuels in ${endYear}, IEA net zero`, colour: BLUE },
    ],
  });
}
const cpi = load('energy-inflation-2026');
if (cpi) {
  // November with and without energy, and the gasoline fall behind the gap.
  const nov = cpi.cpi.rows.find((r) => r.month === '2026-11'), signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%`;
  images.push({
    out: join(data, 'og-energy-inflation-2026.png'), title: cpi.title, source: 'BLS consumer price index',
    key: 'Change in US consumer prices in November 2026, seasonally adjusted.',
    figures: [['All prices', nov.all, BLUE], ['Without energy', nov.less, '#6f777b'], ['Gasoline', nov.gasoline, ORANGE]].map(([label, v, colour]) => ({ value: signed(v), label, colour })),
  });
}
const co2 = load('fossil-co2-2026');
if (co2) {
  // The projected fall against the two biggest recent ones.
  const by = Object.fromEntries(co2.co2.rows.map(([y, , c]) => [y, c])), now = co2.co2.study.projectionYear;
  const fall = (v) => `−${Math.abs(v).toFixed(1)}%`;
  images.push({
    out: join(data, 'og-fossil-co2-2026.png'), title: co2.title, source: 'Global Carbon Budget 2026',
    key: 'Change in global fossil CO2 emissions on the year before.',
    figures: [[`${now}, projected`, by[now], ORANGE], ['2009, financial crisis', by[2009], BLUE], ['2020, Covid', by[2020], BLUE]].map(([label, v, colour]) => ({ value: fall(v), label, colour })),
  });
}
const cars = load('car-fuel-costs');
if (cars) {
  // The furthest and shortest runs on $100, with the furthest hybrid between them.
  const c = cars.cars, range = carRange(c.rows, c.milesYear / 12), hybrid = range.find((r) => r.fuel === 'hybrid');
  const run = (r) => ({ value: Math.round(r.miles).toLocaleString('en-US'), label: `${r.make} ${r.model}, ${r.fuel}`, colour: { electric: BLUE, hybrid: TEAL, diesel: ORANGE, gas: '#6f777b' }[r.fuel] });
  images.push({
    out: join(data, 'og-car-fuel-costs.png'), title: cars.title, source: 'EPA, EIA',
    key: 'Miles on $100 of fuel or home charging at this week\'s prices.',
    figures: [range[0], ...(hybrid && hybrid !== range[0] ? [hybrid] : []), range.at(-1)].map(run),
  });
}
const pjm = load('pjm-power-prices');
if (pjm) {
  const p = pjm.pjm;
  images.push({
    out: join(data, 'og-pjm-power-prices.png'), title: pjm.title, source: 'EIA, PJM',
    key: `Change in home electricity price over a year: states <b style="color:${ORANGE}">on the PJM grid</b> or <b style="color:#a85a2a">partly on it</b>. US ${pct(p.us)}.`,
    rows: p.rows.map((r) => ({ label: r.name, value: r.change, text: pct(r.change), colour: { pjm: ORANGE, partial: LIGHT, other: GREY }[r.group], strong: r.group === 'pjm' })),
  });
}
const iou = load('investor-owned-utilities');
if (iou) {
  const o = iou.ownership, last = o.rows.at(-1);
  images.push({
    out: join(data, 'og-investor-owned-utilities.png'), title: iou.title, source: 'EIA annual survey of utilities',
    key: `Average home price per kilowatt-hour in ${o.latest}.`,
    figures: [{ value: `${last.price.iou.toFixed(1)}¢`, label: 'Investor-owned', colour: ORANGE }, { value: `${last.price.public.toFixed(1)}¢`, label: 'Public utilities', colour: BLUE }, { value: `${last.price.coop.toFixed(1)}¢`, label: 'Co-ops', colour: TEAL }],
  });
}
const gold = load('gold-top-export');
if (gold) {
  const t = gold.gold.totals.at(-1), b = (v) => `$${(v / 1000).toFixed(1)}B`;
  images.push({
    out: join(data, 'og-gold-top-export.png'), title: gold.title, source: 'US Census Bureau',
    key: `US exports over the 12 months to ${month(t.month)}.`,
    rows: [['Gold', t.gold, ORANGE, true], ['Crude oil', t.crude, BLUE], ['Pharmaceuticals', t.pharma, TEAL], ['Aircraft engines', t.engines, GREY]].map(([label, value, colour, strong]) => ({ label, value, text: b(value), colour, strong })),
  });
}
const eu = load('eu-oil-gas-imports');
if (eu) {
  const c = eu.imports.crude.rows.at(-1).share;
  images.push({
    out: join(data, 'og-eu-oil-gas-imports.png'), title: eu.title, source: 'Eurostat',
    key: `Share of EU crude oil imports from outside the EU, 12 months to ${month(eu.imports.crude.latest)}.`,
    rows: [['United States', c.US, BLUE], ['Norway', c.NO, TEAL], ['Kazakhstan', c.KZ, GREY], ['Russia', c.RU, ORANGE, true]].map(([label, value, colour, strong]) => ({ label, value, text: `${Math.round(value)}%`, colour, strong })),
  });
}
const fuel = load('fuel-minutes-of-work');
if (fuel) {
  const l = fuel.work.latest;
  images.push({
    out: join(data, 'og-fuel-minutes-of-work.png'), title: fuel.title, source: 'EIA, BLS',
    key: `Minutes of average US hourly pay to buy a gallon, ${month(l.month)}.`,
    figures: [{ value: `${l.dieselMinutes.toFixed(1)} min`, label: 'Diesel', colour: ORANGE }, { value: `${l.gasMinutes.toFixed(1)} min`, label: 'Regular gas', colour: BLUE }],
  });
}
const nuclear = load('nuclear-power-by-country');
if (nuclear) {
  const n = nuclear.nuclear, p = n.study, at = (name, y) => { const c = n.countries.find((r) => r.name === name); return c.twh[y - c.first]; };
  const d = (name) => Math.round(at(name, p.last) - at(name, n.base)), signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v)} TWh`;
  images.push({
    out: join(data, 'og-nuclear-power-by-country.png'), title: nuclear.title, source: 'Ember',
    key: `Change in nuclear power generation, ${n.base} to ${p.last}.`,
    figures: [['China', BLUE], ['Japan', ORANGE], ['Germany', ORANGE]].map(([name, colour]) => ({ value: signed(d(name)), label: name, colour })),
  });
}
const usage = load('electricity-use-per-person-by-state');
if (usage) {
  const { states, study: p } = usage.use, sum = (s) => s.rows.at(-1).reduce((a, v) => a + v, 0);
  images.push({
    out: join(data, 'og-electricity-use-per-person-by-state.png'), title: usage.title, source: 'EIA, Census Bureau',
    key: `kWh per person in ${p.last}: homes, businesses and industry.`,
    rows: states.filter((s) => ['ND', 'WY', 'LA', 'TX', 'US', 'FL', 'NY', 'CA'].includes(s.code)).sort((a, b) => sum(b) - sum(a)).map((s) => ({ label: s.code === 'US' ? 'US average' : s.name, value: sum(s), text: sum(s).toLocaleString('en-US'), colour: { ND: ORANGE, US: '#8a9195' }[s.code] ?? BLUE, strong: s.code === 'ND' })),
  });
}
const coal = load('china-share-of-world-coal-use');
if (coal) {
  const { countries, world, study: p } = coal.coal, total = world.twh.at(-1);
  images.push({
    out: join(data, 'og-china-share-of-world-coal-use.png'), title: coal.title, source: 'Energy Institute via Our World in Data',
    key: `Share of the world's coal use in ${p.last}.`,
    rows: countries.slice(0, 7).map((c) => ({ label: c.name, value: c.twh.at(-1), text: `${((c.twh.at(-1) / total) * 100).toFixed(c.name === 'China' ? 0 : 1)}%`, colour: c.name === 'China' ? ORANGE : BLUE, strong: c.name === 'China' })),
  });
}
const tank = load('full-tank-share-of-pay');
if (tank) {
  // The US, the EU average, the lowest and highest EU countries and the four largest, in the page's order.
  const t = tank.tank, eu = t.rows.filter((r) => r.code !== 'US' && r.code !== 'EU27_2020');
  const shown = new Set(['US', 'EU27_2020', 'DE', 'FR', 'IT', 'ES', eu[0].code, eu.at(-1).code]);
  images.push({
    out: join(data, 'og-full-tank-share-of-pay.png'), title: tank.title, source: 'EIA, European Commission, Eurostat, OECD',
    key: `Cost of 60 liters of gas as a share of average monthly take-home pay, four weeks to ${dateLabel(t.to)}.`,
    rows: t.rows.filter((r) => shown.has(r.code)).map((r) => ({ label: r.name, value: r.gas.share, text: `${r.gas.share.toFixed(1)}%`, colour: { US: ORANGE, EU27_2020: '#8a9195' }[r.code] ?? BLUE, strong: r.code === 'US' })),
  });
}
// The card every other page shares, with this week's US prices.
const { headlines: h } = JSON.parse(readFileSync(join(data, 'home.json'), 'utf8'));
images.push({
  out: join(data, 'og-image.png'), title: 'Energy prices', source: 'EIA',
  key: `US averages, week of ${dateLabel(h.gasoline.date)}. Electricity: 12 months to ${monthLabel(h.electricity.date)}.`,
  figures: [{ value: money(h.gasoline.value), label: 'Regular gas, a gallon', colour: BLUE }, { value: money(h.diesel.value), label: 'Diesel, a gallon', colour: ORANGE }, { value: cents(h.electricity.price12), label: 'Home electricity, a kWh', colour: TEAL }],
});
// An insight without data still has its address, so it gets a card with its title.
for (const { slug, title } of JSON.parse(readFileSync(join(data, 'insights.json'), 'utf8')).insights) {
  const out = join(data, `og-${slug}.png`);
  if (!images.some((i) => i.out === out) && !existsSync(out)) images.push({ out, title, source: 'Energy Price Monitor' });
}
// Headless Chrome fails to render a page now and then, so each image gets three tries.
for (const image of images) for (let attempt = 1; ; attempt++) {
  try { renderOgImages({ name: 'Energy Price Monitor', icon: '⚡', url: 'kadoa.com/energy-prices' }, [image]); break; } catch (error) { if (attempt === 3) throw error; }
}
