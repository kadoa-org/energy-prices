// Renders every route to static HTML with its title, description, structured data and sitemap. The page's data is
// not inlined: the HTML names the data folder and the browser fetches the page file before hydrating, so a state page
// is a few kilobytes of HTML instead of carrying twenty years of monthly figures twice.
import { countLeads } from '../src/GenerationMap.jsx';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { createServer } from 'vite';
import { SITE, cents, dateLabel, money, monthLabel, pctLabel } from '../src/model.mjs';
import { areaName, countryDescription, countryTitle, europeSentence, fit, fuelDescription, fuelTitle, homeSentence, stateDescription, stateTitle, utilityDescription, utilityTitle } from '../src/headline.mjs';
import { carRange } from '../src/cars.mjs';

const root = resolve(import.meta.dirname, '..'); const dist = join(root, 'dist/energy-prices');
const template = await readFile(join(dist, 'index.html'), 'utf8');
// Data comes from the local build when present, otherwise from the published run on the CDN (Vercel builds).
const CDN = process.env.BUNNY_CDN_BASE || 'https://kadoa-datasets.b-cdn.net';
const local = join(root, 'public/data');
let dataPath = '/energy-prices/data'; let load; let runId = 'local';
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
  }
  dataPath = `${CDN}${pointer.base}`; runId = pointer.runId;
  console.log(`Building from published run ${pointer.runId} (${pointer.lastWeek})`);
  load = async (name) => { const r = await fetch(`${dataPath}/${name}.json`); if (!r.ok) throw new Error(`Cannot read ${name}: HTTP ${r.status}`); return r.json(); };
}
const routes = await load('routes');
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const absolute = (p) => (p.startsWith('http') ? p : SITE + p);
const NAME = 'Energy Price Monitor';
const ORG = { '@type': 'Organization', name: 'Kadoa', url: SITE };
// The day of the newest figure on a page: its last survey week or month, the newest filing or decision, or the day an
// insight went live. It is the page's date in the sitemap; pages without figures have none.
function lastChange(page) {
  const c = page.common, newest = (...dates) => dates.filter(Boolean).sort().at(-1) ?? null;
  switch (page.kind) {
    case 'home': case 'fuels': return c.lastWeek;
    case 'fuel': return newest(...page.lines.map((l) => l.summary.date), page.survey?.summary.date, ...(page.surveys ?? []).map((r) => r.date));
    case 'state': return page.state.month;
    case 'europe': return newest(page.eu.electricity.date, page.eu.petrol?.date);
    case 'country': return newest(page.country.electricity.date, page.country.petrol?.date);
    case 'utility': return page.utility.month;
    case 'electricity': case 'electricityMap': return page.us.month;
    case 'rateCases': return newest(...page.cases.flatMap((x) => [x.filed, x.decided]));
    case 'insight': return page.published;
    case 'insights': return newest(...page.insights.map((i) => i.published));
    default: return null;
  }
}
// The title, description, canonical address and structured data of a page. Titles follow what people search ("gas prices",
// "heating oil prices", "electricity prices in Texas") and carry the current figure and its date.
function seo(page, path) {
  const c = page.common; const updated = lastChange(page); let canonical = `${SITE}${path}`;
  const crumbs = [{ name: NAME, url: `${SITE}/energy-prices` }];
  const dataset = (name, description, extra) => ({ '@context': 'https://schema.org', '@type': 'Dataset', name, description, url: canonical, spatialCoverage: 'United States', license: 'https://www.usa.gov/government-works', creator: ORG, ...(updated ? { dateModified: updated } : {}), ...extra });
  // The link previews come from scripts/ogInsights.mjs and ogMap.mjs, published beside the page data.
  const image = `${absolute(dataPath)}/${page.kind === 'insight' ? `og-${page.slug}` : page.kind === 'electricityMap' ? 'og-electricity-map' : ['europe', 'country'].includes(page.kind) ? 'og-europe' : 'og-image'}.png`;
  let title, description, ld;
  if (page.kind === 'home') {
    const h = page.headlines;
    title = 'Energy Prices in the US and Europe: Gas, Diesel, Electricity';
    description = fit(155, `${homeSentence(h)} Home electricity cost ${cents(h.electricity.price12)} a kWh. By region and state.`);
    ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: canonical, description, publisher: ORG, dateModified: updated }];
  } else if (page.kind === 'fuels') {
    title = 'US Fuel Prices: Gas, Diesel, Heating Oil, Propane and Crude';
    const at = (slug) => money(page.cards.find((x) => x.slug === slug).summary.value);
    description = fit(155, `US averages in the week of ${dateLabel(page.cards[0].summary.date)}: gas ${at('gasoline')}, diesel ${at('diesel')} a gallon. Heating oil ${at('heating-oil')} and propane ${at('propane')} in their latest survey.`);
    crumbs.push({ name: 'Fuel prices', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.cards.length, itemListElement: page.cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.title, url: `${SITE}/energy-prices/fuel/${c.slug}` })) }];
  } else if (page.kind === 'fuel') {
    const f = page.fuel; const loc = page.location; const s = page.lines[0].summary; const isUS = !loc.slug;
    title = fuelTitle(page); description = fuelDescription(page);
    crumbs.push({ name: 'Fuel prices', url: `${SITE}/energy-prices/fuel` }, { name: f.name, url: `${SITE}/energy-prices/fuel/${f.slug}` });
    if (!isUS) crumbs.push({ name: areaName(loc), url: canonical });
    ld = [dataset(isUS ? `US ${f.name.toLowerCase()} prices, weekly` : `${f.name} prices in ${areaName(loc)}, weekly`, description, { temporalCoverage: `${page.lines[0].points[0][0]}/${s.date}`, spatialCoverage: isUS ? 'United States' : `${areaName(loc)}, United States`, isBasedOn: 'https://www.eia.gov/petroleum/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fuel-${f.slug}.csv` }] })];
  } else if (page.kind === 'electricity') {
    title = fit(60, `Electricity Prices by State: ${cents(page.us.price12)} per kWh US Average`);
    description = fit(155, `US homes paid ${cents(page.us.price12)} a kWh and ${money(page.us.bill12, 0)} a month on average over the 12 months to ${monthLabel(page.us.month)}. Price, bill and use by state, from EIA.`);
    crumbs.push({ name: 'Electricity', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.states.length, itemListElement: page.states.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: `Electricity prices in ${s.name}`, url: `${SITE}/energy-prices/electricity/${s.slug}` })) }];
  } else if (page.kind === 'electricityMap') {
    title = 'Map of Electricity Prices by State Since 2019';
    description = fit(155, `US home electricity prices rose ${Math.round(page.us.priceSince2019)}% from 2019 to the 12 months to ${monthLabel(page.us.month)}, against ${Math.round(page.electricityCpi.change)}% inflation. Map of every state, from EIA.`);
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: 'Map', url: canonical });
    ld = [dataset('Residential electricity prices by US state since 2019', description, { temporalCoverage: `2019-01/${page.us.month.slice(0, 7)}`, spatialCoverage: 'United States', isBasedOn: 'https://www.eia.gov/electricity/' })];
  } else if (page.kind === 'state') {
    const s = page.state;
    title = stateTitle(s); description = stateDescription(s, page.us);
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: s.name, url: canonical });
    ld = [dataset(`${s.name} residential electricity prices`, description, { temporalCoverage: `${page.history.price[0][0]}/${s.month}`, spatialCoverage: `${s.name}, United States`, isBasedOn: 'https://www.eia.gov/electricity/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/electricity-${s.slug}.csv` }] })];
  } else if (page.kind === 'utility') {
    const u = page.utility; const st = page.state;
    title = utilityTitle(u, st); description = utilityDescription(u, st);
    crumbs.push({ name: 'Electricity', url: `${SITE}/energy-prices/electricity` }, { name: st.name, url: `${SITE}/energy-prices/electricity/${st.slug}` }, { name: u.name, url: canonical });
    ld = [dataset(`${u.name} residential electricity prices, ${st.name}`, description, { temporalCoverage: `${page.history.price[0][0]}/${u.month}`, spatialCoverage: `${st.name}, United States`, isBasedOn: 'https://www.eia.gov/electricity/data/eia861m/', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/utility-${st.slug}-${u.slug}.csv` }] })];
  } else if (page.kind === 'rateCases') {
    const open = page.cases.filter((c) => c.status === 'pending');
    title = `Utility Rate Cases: ${open.length} Open Electric and Gas Requests`;
    description = fit(155, `${open.length} open electric and gas rate cases in ${page.states.map((x) => x.name).join(', ')}: what utilities asked for, and what regulators approved.`, `${open.length} open electric and gas rate cases in ${page.states.length} states: what utilities asked for, and what regulators approved.`);
    crumbs.push({ name: 'Rate cases', url: canonical });
    ld = [dataset('US utility rate cases', description, { spatialCoverage: 'United States', distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/rate-cases.csv` }] })];
  } else if (page.kind === 'insights') {
    title = 'Energy Price Insights: Charts and Analysis';
    description = `${page.insights.length} analyses of energy prices and supply from EIA, BLS, Census and Eurostat data: fuel costs, power prices, exports and emissions.`;
    crumbs.push({ name: 'Insights', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical, numberOfItems: page.insights.length, itemListElement: page.insights.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.title, url: `${SITE}/energy-prices/insights/${i.slug}` })) }];
  } else if (page.unavailable) {
    title = fit(60, page.title); description = `${page.title}. The data behind this chart is not available at the moment.`;
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: page.title, url: canonical });
    ld = [];
  } else if (page.kind === 'insight' && page.slug === 'car-fuel-costs') {
    const c = page.cars, range = carRange(c.rows, c.milesYear / 12), far = range[0], near = range.at(-1), mi = (r) => Math.round(r.miles).toLocaleString('en-US');
    const name = (r) => (r.fuel === 'electric' ? `${r.make} ${r.model} charged at home` : `${r.fuel} ${r.make} ${r.model}`);
    title = 'Fuel Cost per Month in the Best-Selling US Cars';
    description = fit(155, `$100 of fuel takes a ${name(far)} ${mi(far)} miles and a ${name(near)} ${mi(near)}. Best-selling US cars compared, at EIA prices of ${dateLabel(c.week)}.`, `How far $100 of fuel goes in the best-selling US cars: ${mi(near)} to ${mi(far)} miles at EIA prices of ${dateLabel(c.week)}, home charging included.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Car fuel costs', url: canonical });
    ld = [dataset(`Monthly fuel cost of the ${c.lists.top} best-selling US car models and ${c.lists.electric} best-selling electric models, by version`, description, { temporalCoverage: c.week, isBasedOn: ['https://www.fueleconomy.gov/feg/download.shtml', 'https://www.eia.gov/petroleum/gasdiesel/', 'https://www.fhwa.dot.gov/policyinformation/statistics/2024/vm1.cfm', 'https://www.coxautoinc.com/insights/q3-2026-ev-sales-report-commentary'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/car-fuel-costs.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'gold-top-export') {
    const g = page.gold, l = g.latest, b = (v) => `$${(v / 1000).toFixed(1)}B`;
    title = 'US Gold Exports Against Crude Oil and Pharmaceuticals';
    // The 12-month totals carry the headline, so the description quotes them, not the latest single month.
    const t = g.totals?.at(-1);
    description = fit(155, t && `US exports in the 12 months to ${monthLabel(`${t.month}-01`)}: gold ${b(t.gold)}, crude oil ${b(t.crude)}, pharmaceuticals ${b(t.pharma)}. Monthly Census data.`, `US exports in ${monthLabel(`${l.month}-01`)}: gold ${b(l.gold)}, crude oil ${b(l.crude)}, pharmaceuticals ${b(l.pharma)}. Census data.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Gold exports', url: canonical });
    ld = [dataset(`US exports of gold, crude oil, pharmaceuticals and aircraft engines, monthly since ${g.rows[0].month.slice(0, 4)}`, description, { temporalCoverage: `${g.rows[0].month}/${l.month}`, isBasedOn: ['https://www.census.gov/foreign-trade/Press-Release/current_press_release/index.html'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/gold-top-export.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'largest-electricity-source-by-state') {
    const g = page.generation, p = g.study, now = countLeads(g.states, g.keys, g.periods.length - 1), then = countLeads(g.states, g.keys, 0);
    title = 'Largest Source of Electricity in Each US State';
    description = fit(155, `Natural gas is the largest source of electricity in ${now.gas} states and coal in ${now.coal}, down from ${then.coal} in ${p.first}. Map and full mix by state, from EIA data.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Largest electricity source by state', url: canonical });
    ld = [dataset(`Electricity generation by source and US state, yearly since ${p.first}`, description, { temporalCoverage: `${p.first}/${p.through}`, isBasedOn: [p.annual, p.monthly, p.seds], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${page.slug}.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'electricity-use-per-person-by-state') {
    const { study: p, states } = page.use, use = (code) => Math.round(states.find((s) => s.code === code).rows.at(-1).reduce((a, v) => a + v, 0) / 100) * 100, n = (v) => v.toLocaleString('en-US');
    title = 'Electricity Use per Person by State Since 1960';
    description = fit(155, `North Dakota used ${n(use('ND'))} kWh of electricity per person in ${p.last} and California ${n(use('CA'))}. Every state since ${p.first}, split into homes, businesses and industry.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Electricity use per person', url: canonical });
    ld = [dataset(`Electricity use per person by US state, yearly since ${p.first}`, description, { temporalCoverage: `${p.first}/${p.last}`, isBasedOn: [p.seds, p.eia861, p.census], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${page.slug}.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'europe-power-prices-by-hour') {
    const e = page.power, top = [...e.countries].filter((c) => c.below[e.thisYear]).sort((x, y) => y.below[e.thisYear] - x.below[e.thisYear])[0];
    title = 'Electricity Prices in Europe by Hour: Map by Country';
    description = fit(155, `Map of wholesale electricity prices in ${e.countries.length} European countries, hour by hour. ${top.name} had ${top.below[e.thisYear]} hours below zero in ${e.thisYear}.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Electricity prices in Europe by hour', url: canonical });
    ld = [dataset('Hours with wholesale electricity prices below zero in European countries, by year', description, { spatialCoverage: 'Europe', license: 'https://creativecommons.org/licenses/by/4.0/', temporalCoverage: `${e.years[0]}-01-01/${e.through}`, isBasedOn: ['https://ember-energy.org/data/european-wholesale-electricity-price-data', 'https://www.smard.de/en'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${page.slug}.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'china-share-of-world-coal-use') {
    const { study: p, world, countries } = page.coal, china = countries.find((c) => c.name === 'China').twh, share = (i) => Math.round((china.at(i) / world.twh.at(i)) * 100);
    title = `China's Share of World Coal Use Since ${p.first}`;
    description = fit(155, `China burned ${share(-1)}% of the world's coal in ${p.last}, up from ${share(0)}% in ${p.first}. Coal use by country and per person, and what China uses it for.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: "China's share of world coal use", url: canonical });
    ld = [dataset(`Coal use by country, yearly since ${p.first}`, description, { spatialCoverage: 'World', license: 'https://creativecommons.org/licenses/by/4.0/', temporalCoverage: `${p.first}/${p.last}`, isBasedOn: [p.coal, p.population, p.co2, p.embedded, p.ieaReport], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${page.slug}.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'full-tank-share-of-pay') {
    const t = page.tank, at = (code) => `${t.rows.find((r) => r.code === code).gas.share.toFixed(1)}%`;
    title = 'Cost of a Full Tank of Gas as a Share of Pay, by Country';
    description = fit(155, `A 60-liter tank of gas takes ${at('US')} of average monthly take-home pay in the US and ${at('EU27_2020')} in the EU. Gas and diesel in 28 countries.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Full tank as a share of pay', url: canonical });
    ld = [dataset('Cost of a full tank of fuel as a share of monthly take-home pay, US and EU countries', description, { temporalCoverage: `${t.from}/${t.to}`, isBasedOn: ['https://www.eia.gov/petroleum/gasdiesel/', 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en', t.study.eurostatPage, t.study.oecdPage], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/full-tank-share-of-pay.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'nuclear-power-by-country') {
    const n = page.nuclear, p = n.study, at = (name, y) => { const c = n.countries.find((r) => r.name === name); return c.twh[y - c.first]; };
    const d = (name) => Math.round(at(name, p.last) - at(name, n.base));
    title = fit(60, page.title, 'Nuclear Power Generation by Country');
    description = fit(155, `From ${n.base} to ${p.last}, China added ${d('China')} TWh of nuclear power while Japan lost ${-d('Japan')} and Germany ${-d('Germany')}. Every country since ${p.first}, from Ember.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Nuclear power by country', url: canonical });
    ld = [dataset(`Nuclear power generation by country, yearly since ${p.first}`, description, { temporalCoverage: `${p.first}/${p.last}`, isBasedOn: [p.emberPage, p.eiaPage], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/nuclear-power-by-country.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'eu-oil-gas-imports') {
    const { crude, gas } = page.imports, c = crude.rows.at(-1).share, g = gas.rows.at(-1).share, p = (v) => `${Math.round(v)}%`;
    const c21 = crude.rows.find((r) => r.month === '2021-12').share;
    title = 'EU Oil and Gas Imports by Country of Origin';
    description = fit(155, `Russia's share of EU crude oil imports fell from ${p(c21.RU)} in 2021 to ${p(c.RU)} in the 12 months to ${monthLabel(`${crude.latest}-01`)}. Norway now supplies ${p(g.NO)} of the gas.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'EU oil and gas imports', url: canonical });
    ld = [dataset('EU imports of crude oil and natural gas by country of origin, monthly', description, { temporalCoverage: `${crude.rows[0].month}/${gas.latest > crude.latest ? gas.latest : crude.latest}`, isBasedOn: ['https://ec.europa.eu/eurostat/databrowser/view/nrg_ti_oilm/default/table', 'https://ec.europa.eu/eurostat/databrowser/view/nrg_ti_gasm/default/table'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/eu-oil-gas-imports.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'data-center-grid-costs') {
    const g = page.grid, a = g.all, pc = (v) => `${Math.round(v)}%`;
    // Its home is the US Datacenter Tracker; this copy names that page as canonical and stays out of the sitemap.
    canonical = page.home;
    title = fit(60, page.title);
    description = fit(155, `Data centers drove ${pc(a.dataCenters.causedShare)} of the cost of new grid projects four US grids approved in ${g.year} and are charged ${pc(a.dataCenters.billedShare)}, from a Nature Energy study.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Data center grid costs', url: canonical });
    ld = [dataset(`Cost of new US grid projects by whose demand drove it and who is charged, ${g.year}`, description, { temporalCoverage: String(g.year), isBasedOn: [g.study.url, g.study.data], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/data-center-grid-costs.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'world-energy-by-source') {
    const u = page.useful, p = u.study, idx = (k) => u.keys.indexOf(k) + 1, total = (r) => r.slice(1).reduce((a, v) => a + v, 0);
    const fossil = (r) => (r[idx('coal')] + r[idx('oil')] + r[idx('gas')]) / total(r), pc = (v) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
    const now = u.history.at(-1), first = u.history[0][0], ends = u.scenarios.map((s) => fossil(s.rows.at(-1))), endYear = u.scenarios[0].rows.at(-1)[0];
    title = fit(60, page.title, 'World Energy Mix Since 1880');
    description = fit(155, `Fossil fuels supplied an estimated ${pc(fossil(now))} of world useful energy in ${p.estimateYear} and solar ${pc(now[idx('solar')] / total(now))}. Every source since ${first}, and scenarios to ${endYear}.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'World energy by source', url: canonical });
    ld = [dataset(`World useful energy by source, ${first} to ${p.estimateYear}, and scenarios to ${endYear}`, description, { temporalCoverage: `${first}/${endYear}`, isBasedOn: [p.owid, p.iea, p.bp, p.way, p.ember, p.gcb], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/world-energy-by-source.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'energy-inflation-2026') {
    const c = page.cpi, by = Object.fromEntries(c.rows.map((r) => [r.month, r])), nov = by['2026-11'], mar = by['2026-03'];
    title = 'US Inflation With and Without Energy, November 2026';
    description = fit(155, `US consumer prices fell ${Math.abs(nov.all).toFixed(1)}% in November 2026 as gasoline dropped ${Math.abs(nov.gasoline).toFixed(1)}%, and rose ${nov.less.toFixed(1)}% without energy. Monthly BLS data for 2026.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Energy and inflation in 2026', url: canonical });
    ld = [dataset('US consumer price changes with and without energy, monthly, 2026', description, { temporalCoverage: `${c.rows[0].month}/${c.end}`, isBasedOn: ['https://www.bls.gov/cpi/', 'https://www.eia.gov/petroleum/gasdiesel/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/energy-inflation-2026.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'fossil-co2-2026') {
    const c = page.co2, rows = c.rows, now = rows.at(-1), prev = rows.at(-2), by = Object.fromEntries(rows.map(([y, , v]) => [y, v]));
    const fuel = (name) => c.fuels.find((f) => f.name === name).change;
    title = `Global Fossil CO2 Emissions ${now[0]}: ${pctLabel(now[2])} Projected`;
    description = fit(155, `Global fossil CO2 emissions are projected at ${now[1].toFixed(1)} billion tonnes in ${now[0]}, ${pctLabel(now[2])} on ${prev[0]}. Oil ${pctLabel(fuel('Oil'))}, coal ${pctLabel(fuel('Coal'))}. Yearly since ${rows[0][0]}.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Fossil CO2 emissions', url: canonical });
    ld = [dataset(`Global fossil CO2 emissions, yearly since ${rows[0][0]}`, description, { temporalCoverage: `${rows[0][0]}/${now[0]}`, isBasedOn: [c.study.url, c.study.data], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fossil-co2-2026.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'pjm-power-prices') {
    const p = page.pjm, top = p.rows.slice(0, 4).map((r) => `${r.name} ${pctLabel(r.change)}`).join(', ');
    title = 'PJM Capacity Prices and Home Electricity Prices';
    description = fit(155, `Home electricity prices in the year to May 2026: ${pctLabel(p.groups.choice.change)} in PJM states with retail choice, ${pctLabel(p.groups.others.change)} off the PJM grid, ${pctLabel(p.us)} across the US.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'PJM power prices', url: canonical });
    ld = [dataset('US home electricity price change by state, PJM capacity year 2025/26', description, { temporalCoverage: `${p.start.slice(0, 7)}/${p.yearEnd.slice(0, 7)}`, isBasedOn: ['https://www.eia.gov/electricity/monthly/', 'https://www.pjm.com/markets-and-operations/rpm'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/pjm-power-prices.csv` }] })];
  } else if (page.kind === 'insight' && page.slug === 'investor-owned-utilities') {
    const o = page.ownership, first = o.rows[0].year;
    title = 'Electricity Prices: Investor-Owned and Public Utilities';
    description = fit(155, `Home electricity prices from ${o.base} to ${o.latest}: investor-owned utilities ${pctLabel(o.change.iou)}, public ones ${pctLabel(o.change.public)}, co-ops ${pctLabel(o.change.coop)}, inflation ${pctLabel(o.inflation)}.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Prices by utility owner', url: canonical });
    ld = [dataset(`US home electricity prices by utility ownership, annual since ${first}`, description, { temporalCoverage: `${first}/${o.latest}`, isBasedOn: ['https://www.eia.gov/electricity/data/eia861/', 'https://www.bls.gov/cpi/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/investor-owned-utilities.csv` }] })];
  } else if (page.kind === 'insight') {
    const l = page.work.latest;
    title = 'Minutes of Work to Buy a Gallon of Gas or Diesel';
    description = fit(155, `A gallon of diesel took ${l.dieselMinutes.toFixed(1)} minutes of average US hourly pay in ${monthLabel(`${l.month}-01`)}, regular gas ${l.gasMinutes.toFixed(1)}. Monthly since 1994, from EIA and BLS.`);
    crumbs.push({ name: 'Insights', url: `${SITE}/energy-prices/insights` }, { name: 'Minutes of work per gallon', url: canonical });
    ld = [dataset('Minutes of work per gallon of US diesel and gasoline, monthly since 1994', description, { temporalCoverage: `${page.work.rows[0].month}/${l.month}`, isBasedOn: ['https://www.eia.gov/petroleum/gasdiesel/', 'https://www.bls.gov/ces/'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/fuel-minutes-of-work.csv` }] })];
  } else if (page.kind === 'europe' || page.kind === 'country') {
    const c = page.country, name = c ? `Energy prices in ${c.name}` : 'Energy prices in Europe by country', file = c ? `europe-${c.slug}` : 'europe';
    title = c ? countryTitle(c) : 'Energy Prices in Europe by Country: Map and Ranking';
    description = c ? countryDescription(c, page.eu) : fit(155, `${europeSentence(page)} Map by country.`, europeSentence(page));
    crumbs.push({ name: 'Europe', url: `${SITE}/energy-prices/europe` }, ...(c ? [{ name: c.name, url: canonical }] : []));
    ld = [dataset(name, description, { spatialCoverage: c ? c.name : 'Europe', license: 'https://creativecommons.org/licenses/by/4.0/', isBasedOn: ['https://ec.europa.eu/eurostat/databrowser/view/nrg_pc_204/default/table', 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en'], distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${absolute(dataPath)}/downloads/${file}.csv` }] })];
  } else if (page.kind === 'notfound') {
    title = 'Page Not Found: Energy Price Monitor'; description = 'This address has no page. Find gas, diesel, heating oil and electricity prices in the US and Europe here.'; ld = [];
  } else {
    title = 'About the Energy Price Data: Sources and Methods';
    description = 'Where the energy prices come from (EIA, BLS, Eurostat, Ember, state agencies), how changes are calculated, and how to download the data.';
    crumbs.push({ name: 'About the data', url: canonical });
    ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, description }];
  }
  if (crumbs.length > 1) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: cr.url })) });
  if (page.kind === 'insight') ld.unshift({ '@context': 'https://schema.org', '@type': 'Article', headline: page.title, description, url: canonical, mainEntityOfPage: canonical, image: [image], datePublished: page.published, author: ORG, publisher: ORG });
  return { title: fit(60, title), description: fit(155, description), canonical, ld, image };
}
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom' });
try {
  const { render } = await server.ssrLoadModule('/src/render.jsx');
  const entries = [], feed = [];
  const write = async (page, path, files, { index = true } = {}) => {
    const { title, description, canonical, ld, image } = seo(page, path), known = page.kind !== 'notfound';
    const head = `<meta name="data-base" content="${esc(dataPath)}"/>${known ? '' : '<meta name="page-kind" content="notfound"/>'}<meta property="og:type" content="${page.kind === 'insight' ? 'article' : 'website'}"/><meta property="og:site_name" content="${NAME}"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(description)}"/>${known ? `<meta property="og:url" content="${canonical}"/>` : ''}<meta property="og:image" content="${esc(image)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${esc(image)}"/><meta name="robots" content="${index ? 'index,follow,max-image-preview:large' : 'noindex,follow'}"/><script defer src="/energy-prices/visit.js"></script>${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replaceAll('<', '\\u003c')}</script>`).join('')}`;
    const html = template.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`).replace(/<meta name="description" content="[^"]*"\s*\/>/, () => `<meta name="description" content="${esc(description)}"/>`).replace(/<link rel="canonical" href="[^"]*"\s*\/>/, () => (known ? `<link rel="canonical" href="${canonical}"/>` : '')).replace('</head>', () => `${head}</head>`).replace('<div id="root"></div>', () => `<div id="root">${render(page)}</div>`);
    for (const f of files) { await mkdir(dirname(f), { recursive: true }); await writeFile(f, html); }
    return { description, canonical, image };
  };
  for (const route of routes) {
    const page = await load(route.key); page.common = { ...page.common, dataPath };
    const dir = join(dist, route.path.replace(/^\/energy-prices\/?/, ''));
    const out = await write(page, route.path, [join(dir, 'index.html'), ...(route.key === 'home' ? [] : [`${dir}.html`])], { index: !route.noindex });
    // A page whose home is another site (its canonical address) is listed there, not in this sitemap or feed.
    const own = out.canonical === `${SITE}${route.path}`;
    if (own && !route.noindex) entries.push({ path: route.path, lastmod: lastChange(page) });
    if (own && page.kind === 'insight') feed.push({ slug: page.slug, url: out.canonical, title: page.title, description: out.description, image: out.image, format: page.format, published: page.published });
  }
  // Vercel answers an address without a page with this file and status 404.
  await write({ kind: 'notfound', key: null, common: { dataPath } }, '/energy-prices/404', [join(root, 'dist/404.html')], { index: false });
  // The insight feed kadoa.com/insights reads, newest first.
  feed.sort((a, b) => b.published.localeCompare(a.published));
  await writeFile(join(dist, 'insights.json'), `${JSON.stringify({ version: 1, site: { key: 'energy-prices', name: NAME, url: `${SITE}/energy-prices` }, items: feed }, null, 2)}\n`);
  // What this build shows, for the daily health check: compare runId and lastWeek with the published run.
  const { common } = await load('home');
  await writeFile(join(dist, 'build.json'), `${JSON.stringify({ runId, lastWeek: common.lastWeek, lastMonth: common.lastMonth, dataGeneratedAt: common.generatedAt, sourceRun: common.sourceRun, builtAt: new Date().toISOString(), pages: routes.length, indexed: entries.length })}\n`);
  // Only pages meant for search, each with the day of its newest figure. A page without figures has no date.
  await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((r) => `  <url><loc>${SITE}${r.path}</loc>${r.lastmod ? `<lastmod>${r.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/energy-prices/sitemap.xml\n`);
  console.log(`Prerendered ${routes.length} pages (${entries.length} in the sitemap)`);
} finally { await server.close(); }
