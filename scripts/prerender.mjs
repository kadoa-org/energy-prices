// Renders every route to static HTML with its title, description, structured data and sitemap. The page's data is
// not inlined: the HTML names the data folder and the browser fetches the page file before hydrating, so a state page
// is a few kilobytes of HTML instead of carrying twenty years of monthly figures twice.
import { countLeads } from '../src/GenerationMap.jsx';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import { SITE, cents, dateLabel, money, monthLabel, pctLabel } from '../src/model.mjs';
import { carRange } from '../src/cars.mjs';

const root = resolve(import.meta.dirname, '..'); const dist = join(root, 'dist/energy-prices');
const template = await readFile(join(dist, 'index.html'), 'utf8');
// Data comes from the local build when present, otherwise from the published run on the CDN (Vercel builds).
const CDN = process.env.BUNNY_CDN_BASE || 'https://kadoa-datasets.b-cdn.net';
const local = join(root, 'public/data');
let dataPath = '/energy-prices/data'; let load;
if (process.env.DATA_SOURCE !== 'cdn' && existsSync(join(local, 'routes.json'))) {
  load = async (name) => JSON.parse(await readFile(join(local, `${name}.json`), 'utf8'));
} else {
  // The run to build comes from data-run.json in the repository when present: publishData writes it and the rebuild
  // commit carries it, so the build never depends on the CDN edge serving a fresh latest.json (the pull zone caches
  // it). Without it, the pointer is read from Bunny storage with a read-only key when set, otherwise from the edge.
  let pointer;
  const pinned = join(root, 'data-run.json');
  if (existsSync(pinned)) pointer = JSON.parse(await readFile(pinned, 'utf8'));
  else {
    const storageKey = process.env.BUNNY_STORAGE_READONLY_KEY;
    const pointerUrl = storageKey
      ? `https://${process.env.BUNNY_STORAGE_HOST || 'ny.storage.bunnycdn.com'}/${process.env.BUNNY_STORAGE_ZONE || 'kadoa-datasets'}/energy-prices/latest.json`
      : `${CDN}/energy-prices/latest.json?v=${Date.now()}`;
    const res = await fetch(pointerUrl, { headers: storageKey ? { AccessKey: storageKey } : { 'Cache-Control': 'no-cache' } });
    if (!res.ok) throw new Error(`Cannot read data pointer (${storageKey ? 'storage' : 'CDN'}): HTTP ${res.status}`);
    pointer = await res.json();
  } dataPath = `${CDN}${pointer.base}`;
  console.log(`Building from published run ${pointer.runId} (${pointer.lastWeek})`);
  load = async (name) => { const r = await fetch(`${dataPath}/${name}.json`); if (!r.ok) throw new Error(`Cannot read ${name}: HTTP ${r.status}`); return r.json(); };
}
const routes = await load('routes');
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const absolute = (p) => (p.startsWith('http') ? p : SITE + p);
const NAME = 'US Energy Price Monitor';
// Titles follow what people search: "gas prices today", "electricity prices in Texas", "average electric bill".
function seo(page, path) {
  const c = page.common; const updated = c.generatedAt.slice(0, 10); let canonical = `${SITE}${path}`;
  const crumbs = [{ name: NAME, url: `${SITE}/energy-prices` }];
  const dataset = (name, description, extra) => ({ '@context': 'https://schema.org', '@type': 'Dataset', name, description, url: canonical, spatialCoverage: 'United States', license: 'https://www.usa.gov/government-works', creator: { '@type': 'Organization', name: 'Kadoa', url: SITE }, dateModified: updated, ...extra });
  let title, description, ld, image = null;
  if (page.kind === 'home') {
    const h = page.headlines;
    title = 'Energy Prices Today: US Gas, Diesel and Electricity Prices';
    description = `US energy prices today: regular gasoline ${money(h.gasoline.value)} and diesel ${money(h.diesel.value)} a gallon in the week of ${dateLabel(h.gasoline.date)}, electricity ${cents(h.electricity.price12)} a kWh. Weekly EIA prices by region, electricity by state and the change since 2019.`;
    ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: canonical, description, publisher: { '@type': 'Organization', name: 'Kadoa', url: SITE }, dateModified: updated }];
  } else if (page.kind === 'fuels') {
    title = 'Fuel Prices Today: US Gasoline, Diesel, Heating Oil and Propane';
    description = `Fuel prices today: ${page.cards.map((c) => `${c.name.toLowerCase()} ${money(c.summary.value)} ${c.unit}`).join(', ')}, US averages from EIA's weekly surveys, with charts and prices by region, state and city.`;
    crumbs.push({ name: 'Fuel prices', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.cards.length, itemListElement: page.cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.title, url: `${SITE}/energy-prices/fuel/${c.slug}` })) }];
  } else if (page.kind === 'fuel') {
    const f = page.fuel; const loc = page.location; const s = page.lines[0].summary; const isUS = !loc.slug;
    const g = page.lines[0].grade; const grade = f.grades.length > 1 ? (/^[A-Z][a-z]+$/.test(g) ? ` ${g.toLowerCase()}` : ` (${g})`) : '';
    if (isUS) title = f.slug === 'crude-oil' ? 'Crude Oil Prices Today: Weekly WTI and Brent Price Chart' : `${f.seo} Prices Today: Weekly US ${f.seo} Price Chart by Region`;
    else title = `${f.seo} Prices in ${loc.name} Today: Weekly Price Chart`;
    description = isUS
      ? `${f.title} today: ${money(s.value)} ${f.unit} ${f.spot ? `${page.lines[0].grade} spot price` : `US average${grade}`} in the week of ${dateLabel(s.date)}, ${pctLabel(s.yearChange)} on a year earlier. Weekly EIA prices ${page.locations.length > 1 ? `for ${page.locations.length} areas` : `for ${f.grades.join(' and ')}`} with history and free CSV download.`
      : `${f.title} in ${loc.name} today: ${money(s.value)} ${f.unit}${grade} in the week of ${dateLabel(s.date)}${s.yearChange != null ? `, ${pctLabel(s.yearChange)} on a year earlier` : ''}, against a US average of ${money(page.usSummary.value)}. Weekly EIA prices with history and free CSV download.`;
    crumbs.push({ name: 'Fuel prices', url: `${SITE}/energy-prices/fuel` }, { name: f.name, url: `${SITE}/energy-prices/fuel/${f.slug}` });
    if (!isUS) crumbs.push({ name: loc.name, url: canonical });
    ld = [dataset(isUS ? `US ${f.name.toLowerCase()} prices, weekly` : `${f.name} prices in ${loc.name}, weekly`, description, { temporalCoverage: `${page.lines[0].points[0][0]}/${s.date}`, spatialCoverage: isUS ? 'United States' : `${loc.name}, United States`, isBasedOn: 'https://www.eia.gov/petroleum/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fuel-${f.slug}.csv.gz` }] })];
  } else if (page.kind === 'electricity') {
    title = 'Electricity Prices by State: Average Price per kWh and Monthly Bill';
    description = `Residential electricity prices by state: US average ${cents(page.us.price12)} a kWh and ${money(page.us.bill12, 0)} a month over the 12 months to ${monthLabel(page.us.month)}, with each state's price, bill, use and change since 2019, from EIA.`;
    crumbs.push({ name: 'Electricity', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.states.length, itemListElement: page.states.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: `Electricity prices in ${s.name}`, url: `${SITE}/energy-prices/electricity/${s.slug}` })) }];
  } else if (page.kind === 'electricityMap') {
    title = 'Electricity Prices by State Map: Change Since 2019 and Price per kWh';
    description = `Map of home electricity prices by US state: the US average rose ${Math.round(page.us.priceSince2019)}% since 2019 to ${cents(page.us.price12)} a kWh over the 12 months to ${monthLabel(page.us.month)}, against ${Math.round(page.electricityCpi.change)}% inflation. Each state's change and price, from EIA.`;
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: 'Map', url: canonical });
    ld = [dataset('Residential electricity prices by US state since 2019', description, { temporalCoverage: `2019-01/${page.us.month.slice(0, 7)}`, spatialCoverage: 'United States', isBasedOn: 'https://www.eia.gov/electricity/' })];
    image = `${absolute(dataPath)}/og-electricity-map.png`;
  } else if (page.kind === 'state') {
    const s = page.state;
    title = `Electricity Prices in ${s.name}: Cost per kWh and Average Bill`;
    description = `${s.name} electricity prices: ${cents(s.price12)} a kWh and an average bill of ${money(s.bill12, 0)} a month over the 12 months to ${monthLabel(s.month)}, ${pctLabel(s.price12Change)} on a year earlier. Monthly history since 2001 from EIA, against the US average.`;
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: s.name, url: canonical });
    ld = [dataset(`${s.name} residential electricity prices`, description, { temporalCoverage: `${page.history.price[0][0]}/${s.month}`, spatialCoverage: `${s.name}, United States`, isBasedOn: 'https://www.eia.gov/electricity/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/electricity-${s.slug}.csv.gz` }] })];
  } else if (page.kind === 'utility') {
    const u = page.utility; const st = page.state;
    title = `${u.name} Electricity Rates: Price per kWh and Average Bill (${st.name})`;
    description = `${u.name} electricity rates: ${cents(u.price12)} a kWh and an average bill of ${money(u.bill12, 0)} a month for ${u.customers.toLocaleString('en-US')} homes in ${st.name}, 12 months to ${monthLabel(u.month)}${u.price12Change != null ? `, ${pctLabel(u.price12Change)} on a year earlier` : ''}. Monthly history since 2019 from EIA, against the ${st.name} average.`;
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: st.name, url: `${SITE}/energy-prices/electricity/${st.slug}` }, { name: u.name, url: canonical });
    ld = [dataset(`${u.name} residential electricity prices, ${st.name}`, description, { temporalCoverage: `${page.history.price[0][0]}/${u.month}`, spatialCoverage: `${st.name}, United States`, isBasedOn: 'https://www.eia.gov/electricity/data/eia861m/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/utility-${st.slug}-${u.slug}.csv.gz` }] })];
  } else if (page.kind === 'rateCases') {
    const open = page.cases.filter((c) => c.status === 'pending');
    title = 'Utility Rate Cases: Electric and Gas Rate Increase Requests by State';
    description = `${open.length} open electric and gas rate cases in ${page.states.map((s) => s.name).join(', ')}: what each utility asked for, the expected decision, and what regulators approved in the past two years.`;
    crumbs.push({ name: 'Rate cases', url: canonical });
    ld = [dataset('US utility rate cases', description, { spatialCoverage: 'United States', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/rate-cases.csv.gz` }] })];
  } else if (page.kind === 'insights') {
    title = 'Energy Price Insights: Charts and Analysis';
    description = `Analysis built on the US Energy Price Monitor's EIA, BLS and Census data: ${page.insights.map((i) => i.title.toLowerCase()).join('; ')}.`;
    crumbs.push({ name: 'Insights', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.insights.length, itemListElement: page.insights.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.title, url: `${SITE}/energy-prices/insights/${i.slug}` })) }];
  } else if (page.kind === 'insight' && page.slug === 'car-fuel-costs') {
    const c = page.cars, range = carRange(c.rows, c.milesYear / 12), far = range[0], near = range.at(-1), mi = (r) => Math.round(r.miles).toLocaleString('en-US');
    const name = (r) => (r.fuel === 'electric' ? `${r.make} ${r.model} charged at home` : `${r.fuel} ${r.make} ${r.model}`);
    title = page.title;
    description = `Miles on $100 of gas, diesel or home charging in each version of the ${c.lists.top} best-selling US models and the ${c.lists.electric} best-selling electric ones, at this week's EIA prices. A ${name(far)} goes ${mi(far)} miles, a ${name(near)} ${mi(near)}. Plus a month's fuel cost for ${c.miles} miles. EPA ratings, diesel $${c.prices.diesel.toFixed(2)} and regular $${c.prices.regular.toFixed(2)} a gallon.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Car fuel costs', url: canonical });
    ld = [dataset(`Monthly fuel cost of the ${c.lists.top} best-selling US car models and ${c.lists.electric} best-selling electric models, by version`, description, { temporalCoverage: c.week, isBasedOn: ['https://www.fueleconomy.gov/feg/download.shtml', 'https://www.eia.gov/petroleum/gasdiesel/', 'https://www.fhwa.dot.gov/policyinformation/statistics/2024/vm1.cfm', 'https://www.coxautoinc.com/insights/q3-2026-ev-sales-report-commentary'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/car-fuel-costs.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'gold-top-export') {
    const g = page.gold, l = g.latest, b = (v) => `$${(v / 1000).toFixed(1)}B`;
    title = `${page.title}: US Gold, Oil and Pharmaceutical Exports`;
    // The 12-month totals carry the headline, so the description quotes them, not the latest single month.
    const t = g.totals?.at(-1);
    description = t
      ? `US exports by Census product category since ${monthLabel(`${g.rows[0].month}-01`)}. In the 12 months to ${monthLabel(`${t.month}-01`)}: gold ${b(t.gold)}, crude oil ${b(t.crude)}, pharmaceuticals ${b(t.pharma)}.${g.led.length ? ` Month by month, gold led in ${g.led.length} of the last 12.` : ''}`
      : `Monthly US exports by Census product category since ${monthLabel(`${g.rows[0].month}-01`)}. ${g.led.length ? `Gold led in ${g.led.length} of the last 12 months. ` : ''}In ${monthLabel(`${l.month}-01`)}: gold ${b(l.gold)}, crude oil ${b(l.crude)}, pharmaceuticals ${b(l.pharma)}.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Gold exports', url: canonical });
    ld = [dataset(`US exports of gold, crude oil, pharmaceuticals and aircraft engines, monthly since ${g.rows[0].month.slice(0, 4)}`, description, { temporalCoverage: `${g.rows[0].month}/${l.month}`, isBasedOn: ['https://www.census.gov/foreign-trade/Press-Release/current_press_release/index.html'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/gold-top-export.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'largest-electricity-source-by-state') {
    const g = page.generation, p = g.study, now = countLeads(g.states, g.keys, g.periods.length - 1), then = countLeads(g.states, g.keys, 0);
    title = page.title;
    description = `Map of the largest source of electricity in each US state, every year from ${p.first} to ${p.through.slice(0, 4)}. Natural gas leads in ${now.gas} states and coal in ${now.coal}, down from ${then.coal} in ${p.first}. Full mix by state, from EIA data.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Largest electricity source by state', url: canonical });
    ld = [dataset(`Electricity generation by source and US state, yearly since ${p.first}`, description, { temporalCoverage: `${p.first}/${p.through}`, isBasedOn: [p.annual, p.monthly, p.seds], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${page.slug}.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'nuclear-power-by-country') {
    const n = page.nuclear, p = n.study, at = (name, y) => { const c = n.countries.find((r) => r.name === name); return c.twh[y - c.first]; };
    const d = (name) => Math.round(at(name, p.last) - at(name, n.base));
    title = page.title;
    description = `Nuclear power generation by country since ${p.first}. From ${n.base} to ${p.last}, China added ${d('China')} TWh while Japan lost ${-d('Japan')} TWh and Germany ${-d('Germany')} TWh. Share of electricity from nuclear in every country, from Ember data.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Nuclear power by country', url: canonical });
    ld = [dataset(`Nuclear power generation by country, yearly since ${p.first}`, description, { temporalCoverage: `${p.first}/${p.last}`, isBasedOn: [p.emberPage, p.eiaPage], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/nuclear-power-by-country.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'eu-oil-gas-imports') {
    const { crude, gas } = page.imports, c = crude.rows.at(-1).share, g = gas.rows.at(-1).share, p = (v) => `${Math.round(v)}%`;
    const c21 = crude.rows.find((r) => r.month === '2021-12').share;
    title = `${page.title}: EU Crude Oil and Gas Imports by Country`;
    description = `Each country's share of the crude oil and gas the EU imports from outside the EU, monthly from Eurostat. Russia's share of crude went from ${p(c21.RU)} in 2021 to ${p(c.RU)} in the 12 months to ${monthLabel(`${crude.latest}-01`)}; the US ${p(c.US)}, Norway ${p(c.NO)}. Gas: Norway ${p(g.NO)}, the US ${p(g.US)}, Russia ${p(g.RU)}.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'EU oil and gas imports', url: canonical });
    ld = [dataset('EU imports of crude oil and natural gas by country of origin, monthly', description, { temporalCoverage: `${crude.rows[0].month}/${gas.latest > crude.latest ? gas.latest : crude.latest}`, isBasedOn: ['https://ec.europa.eu/eurostat/databrowser/view/nrg_ti_oilm/default/table', 'https://ec.europa.eu/eurostat/databrowser/view/nrg_ti_gasm/default/table'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/eu-oil-gas-imports.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'data-center-grid-costs') {
    const g = page.grid, a = g.all, pc = (v) => `${Math.round(v)}%`;
    // Its home is the US Datacenter Tracker; this copy names that page as canonical and stays out of the sitemap.
    canonical = page.home;
    title = page.title;
    description = `The share of rural households spending over 6% of income on energy rose ${Math.round(g.ruralGap)}% more than urban ones. Of the cost of transmission projects PJM, ERCOT, MISO and CAISO approved for new demand in ${g.year}: data centers drove ${pc(a.dataCenters.causedShare)} and are charged ${pc(a.dataCenters.billedShare)}; homes drove ${pc(a.homes.causedShare)} and are charged ${pc(a.homes.billedShare)}. By grid and PJM utility, from a Nature Energy study's source data.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Data center grid costs', url: canonical });
    ld = [dataset(`Cost of new US grid projects by whose demand drove it and who is charged, ${g.year}`, description, { temporalCoverage: String(g.year), isBasedOn: [g.study.url, g.study.data], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/data-center-grid-costs.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'world-energy-by-source') {
    const u = page.useful, p = u.study, idx = (k) => u.keys.indexOf(k) + 1, total = (r) => r.slice(1).reduce((a, v) => a + v, 0);
    const fossil = (r) => (r[idx('coal')] + r[idx('oil')] + r[idx('gas')]) / total(r), pc = (v) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
    const now = u.history.at(-1), first = u.history[0][0], ends = u.scenarios.map((s) => fossil(s.rows.at(-1))), endYear = u.scenarios[0].rows.at(-1)[0];
    title = `${page.title}: Useful Energy by Source`;
    description = `Solar supplied an estimated ${pc(now[idx('solar')] / total(now))} of world useful energy in ${p.estimateYear} and fossil fuels ${pc(fossil(now))}. In ${['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][u.scenarios.length] ?? u.scenarios.length} scenarios from the IEA, bp and Way et al., fossil fuels supply ${pc(Math.min(...ends))} to ${pc(Math.max(...ends))} in ${endYear}. Every source every year since ${first}.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'World energy by source', url: canonical });
    ld = [dataset(`World useful energy by source, ${first} to ${p.estimateYear}, and scenarios to ${endYear}`, description, { temporalCoverage: `${first}/${endYear}`, isBasedOn: [p.owid, p.iea, p.bp, p.way, p.ember, p.gcb], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/world-energy-by-source.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'energy-inflation-2026') {
    const c = page.cpi, by = Object.fromEntries(c.rows.map((r) => [r.month, r])), nov = by['2026-11'], mar = by['2026-03'];
    title = `${page.title}: Energy and the November 2026 CPI`;
    description = `US consumer prices fell ${Math.abs(nov.all).toFixed(1)}% in November 2026 as gasoline dropped ${Math.abs(nov.gasoline).toFixed(1)}%, and rose ${nov.less.toFixed(1)}% without energy. In March, after the war with Iran began, gasoline rose ${mar.gasoline.toFixed(0)}%. Monthly BLS CPI data for 2026.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Energy and inflation in 2026', url: canonical });
    ld = [dataset('US consumer price changes with and without energy, monthly, 2026', description, { temporalCoverage: `${c.rows[0].month}/${c.end}`, isBasedOn: ['https://www.bls.gov/cpi/', 'https://www.eia.gov/petroleum/gasdiesel/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/energy-inflation-2026.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'fossil-co2-2026') {
    const c = page.co2, rows = c.rows, now = rows.at(-1), prev = rows.at(-2), by = Object.fromEntries(rows.map(([y, , v]) => [y, v]));
    const fuel = (name) => c.fuels.find((f) => f.name === name).change;
    title = `${page.title}: Global Carbon Budget`;
    description = `Global fossil CO2 emissions are projected at ${now[1].toFixed(1)} billion tonnes in ${now[0]}, ${pctLabel(now[2])} on ${prev[0]}, against ${pctLabel(by[2009])} in 2009 and ${pctLabel(by[2020])} in 2020. Oil ${pctLabel(fuel('Oil'))}, coal ${pctLabel(fuel('Coal'))}. Yearly change since ${rows[0][0]} and the ${now[0]} projection by fuel and region, from the Global Carbon Budget ${now[0]}.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Fossil CO2 emissions', url: canonical });
    ld = [dataset(`Global fossil CO2 emissions, yearly since ${rows[0][0]}`, description, { temporalCoverage: `${rows[0][0]}/${now[0]}`, isBasedOn: [c.study.url, c.study.data], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fossil-co2-2026.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'pjm-power-prices') {
    const p = page.pjm, top = p.rows.slice(0, 4).map((r) => `${r.name} ${pctLabel(r.change)}`).join(', ');
    title = `${page.title}: PJM Capacity Prices and Home Electricity`;
    description = `Average home electricity price, June 2025 to May 2026 against the year before: PJM states with retail choice ${pctLabel(p.groups.choice.change)}, states off the PJM grid ${pctLabel(p.groups.others.change)}, US ${pctLabel(p.us)}. Biggest rises: ${top}. EIA data for every state.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'PJM power prices', url: canonical });
    ld = [dataset('US home electricity price change by state, PJM capacity year 2025/26', description, { temporalCoverage: `${p.start.slice(0, 7)}/${p.yearEnd.slice(0, 7)}`, isBasedOn: ['https://www.eia.gov/electricity/monthly/', 'https://www.pjm.com/markets-and-operations/rpm'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/pjm-power-prices.csv.gz` }] })];
  } else if (page.kind === 'insight' && page.slug === 'investor-owned-utilities') {
    const o = page.ownership, first = o.rows[0].year;
    title = `${page.title}: Electricity Prices by Utility Owner`;
    description = `Average home electricity price from ${o.base} to ${o.latest}: investor-owned utilities ${pctLabel(o.change.iou)}, public utilities ${pctLabel(o.change.public)}, co-ops ${pctLabel(o.change.coop)}, against ${pctLabel(o.inflation)} inflation. Investor-owned prices rose faster in ${o.faster} of ${o.states.length} states. EIA annual data by state and utility since ${first}.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Prices by utility owner', url: canonical });
    ld = [dataset(`US home electricity prices by utility ownership, annual since ${first}`, description, { temporalCoverage: `${first}/${o.latest}`, isBasedOn: ['https://www.eia.gov/electricity/data/eia861/', 'https://www.bls.gov/cpi/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/investor-owned-utilities.csv.gz` }] })];
  } else if (page.kind === 'insight') {
    const l = page.work.latest;
    title = `${page.title}: Minutes of Work per Gallon Since 1994`;
    description = `A gallon of diesel took ${l.dieselMinutes.toFixed(1)} minutes of average US hourly pay in ${monthLabel(`${l.month}-01`)} and regular gas ${l.gasMinutes.toFixed(1)}${page.work.widestGap ? ', the widest gap on record' : ''}. Monthly since 1994 from EIA prices and BLS earnings, with the 2008, 2022 and 2026 spikes.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Minutes of work per gallon', url: canonical });
    ld = [dataset('Minutes of work per gallon of US diesel and gasoline, monthly since 1994', description, { temporalCoverage: `${page.work.rows[0].month}/${l.month}`, isBasedOn: ['https://www.eia.gov/petroleum/gasdiesel/', 'https://www.bls.gov/ces/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fuel-minutes-of-work.csv.gz` }] })];
  } else {
    title = 'About the Data: Sources and Methods';
    description = 'Where the energy price data comes from (EIA, BLS, state utility commissions and energy offices), how changes are calculated, and how to download it.';
    crumbs.push({ name: 'About the data', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, description, dateModified: updated }];
  }
  if (crumbs.length > 1) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: cr.url })) });
  // Every insight has a link preview from scripts/ogInsights.mjs, published beside its page data.
  if (page.kind === 'insight') image = `${absolute(dataPath)}/og-${page.slug}.png`;
  return { title, description, canonical, ld, image };
}
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom' });
try {
  const { render } = await server.ssrLoadModule('/src/render.jsx');
  const lastmod = {}, offsite = new Set();
  for (const route of routes) {
    const page = await load(route.key); page.common = { ...page.common, dataPath };
    const body = render(page);
    const { title, description, canonical, ld, image } = seo(page, route.path);
    const head = `<meta name="data-base" content="${esc(dataPath)}"/><meta property="og:type" content="website"/><meta property="og:site_name" content="${NAME}"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(description)}"/><meta property="og:url" content="${canonical}"/>${image ? `<meta property="og:image" content="${esc(image)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${esc(image)}"/>` : '<meta name="twitter:card" content="summary"/>'}<meta name="robots" content="index,follow,max-image-preview:large"/>${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replaceAll('<', '\\u003c')}</script>`).join('')}`;
    const html = template.replace(/<title>.*?<\/title>/, `<title>${esc(`${title} | ${NAME}`)}</title>`).replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${esc(description)}"/>`).replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}"/>`).replace('</head>', `${head}</head>`).replace('<div id="root"></div>', `<div id="root">${body}</div>`);
    const dir = join(dist, route.path.replace(/^\/energy-prices\/?/, '')); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'index.html'), html); if (route.key !== 'home') await writeFile(dir + '.html', html);
    lastmod[route.path] = page.common.generatedAt.slice(0, 10);
    if (!canonical.startsWith(`${SITE}${route.path}`)) offsite.add(route.path);
  }
  const priority = (r) => (r.key === 'home' ? '1.0' : r.key === 'electricity' || r.key === 'fuel' || /^fuel\/[a-z-]+$/.test(r.key) ? '0.9' : r.key.startsWith('fuel/') ? '0.7' : r.key.split('/').length === 3 ? '0.7' : r.key.startsWith('electricity/') ? '0.8' : '0.6');
  await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.filter((r) => !offsite.has(r.path)).map((r) => `  <url><loc>${SITE}${r.path}</loc><lastmod>${lastmod[r.path]}</lastmod><changefreq>weekly</changefreq><priority>${priority(r)}</priority></url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/energy-prices/sitemap.xml\n`);
  console.log(`Prerendered ${routes.length} pages`);
} finally { await server.close(); }
