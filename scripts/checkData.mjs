// Checks the prepared data against the pipeline's export before anything is published, and the built pages against both.
//   bun scripts/checkData.mjs           data only (part of `bun run publish`)
//   bun scripts/checkData.mjs --pages   the built pages in dist too (after `bun run build`)
//   add --sources to compare the figures with the publishers' own files: EIA's bulk files and utility workbooks, BLS's
//   average prices and Connecticut's survey (downloads about 400 MB)
//   add --published to fail when an address the live run has would disappear
// Every mismatch is listed and the exit code is 1. The yearly figures are worked out here again from the monthly
// revenue, sales and customers, not taken from the data build.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { areaName, fuelSentence, missingNote } from '../src/headline.mjs';
import { addMonths, cents, dateLabel, eur, halfLabel, money, monthLabel } from '../src/model.mjs';

const AGENT = 'Kadoa datasets research bot';
const root = resolve(import.meta.dirname, '..'), data = join(root, 'public/data');
const flag = (name) => process.argv.includes(`--${name}`);
const problems = [];
const bad = (path, text) => problems.push(`${path}: ${text}`);
const load = async (name) => JSON.parse(await readFile(join(data, name), 'utf8'));
const dataset = process.env.ENERGY_DATASET_DIR;
if (!dataset) throw new Error('ENERGY_DATASET_DIR is not set');
const pointer = JSON.parse(await readFile(join(dataset, 'exports/latest.json'), 'utf8'));
const dir = join(dataset, 'exports', pointer.path), manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));
const defs = new Map(JSON.parse(await readFile(join(dir, 'series.json'), 'utf8')).map((d) => [d.id, d]));
const rows = new Map();
for await (const line of createInterface({ input: createReadStream(join(dir, manifest.files.ndjson)).pipe(createGunzip()), crlfDelay: Infinity })) {
  if (!line) continue;
  const o = JSON.parse(line);
  if (!rows.has(o.series_id)) rows.set(o.series_id, new Map());
  rows.get(o.series_id).set(o.date, o.value);
}
const last = (id) => [...(rows.get(id) ?? [])].sort((a, b) => a[0].localeCompare(b[0])).at(-1) ?? [];

// 1. Every page the site lists has its data, its downloads and its link preview.
const routes = await load('routes.json'), pages = [];
for (const route of routes) {
  if (!existsSync(join(data, `${route.key}.json`))) { bad(route.path, 'has no page data'); continue; }
  const page = await load(`${route.key}.json`); pages.push({ route, page });
  const file = { fuel: () => `fuel-${page.fuel.slug}`, state: () => `electricity-${page.state.slug}`, utility: () => `utility-${page.state.slug}-${page.utility.slug}`, rateCases: () => 'rate-cases', europe: () => 'europe', country: () => `europe-${page.country.slug}`, insight: () => (page.unavailable ? null : page.slug), home: () => 'energy-prices' }[page.kind]?.();
  if (file && !existsSync(join(data, `downloads/${file}.csv`))) bad(route.path, `needs downloads/${file}.csv`);
  const card = page.kind === 'insight' ? `og-${page.slug}.png` : page.kind === 'electricityMap' ? 'og-electricity-map.png' : ['europe', 'country'].includes(page.kind) ? 'og-europe.png' : 'og-image.png';
  if (!existsSync(join(data, card))) bad(route.path, `needs the link preview ${card}`);
  if (page.unavailable) console.error(`${route.path} has no data and says so`);
}
const of = (kind) => pages.filter((p) => p.page.kind === kind);
const home = of('home')[0].page;
if (home.common.sourceRun !== manifest.runId) bad('/', `data was built from ${home.common.sourceRun}, the newest export is ${manifest.runId}`);

// 2. Every figure a page leads with, against the export.
const used = new Map(); // series id -> [date, value] the site shows, for the comparison with the publishers' files
const show = (path, what, id, date, value) => {
  const [d, v] = last(id);
  if (d !== date || v !== value) bad(path, `${what} ${value} of ${date} is ${v} of ${d} in the export (${id})`);
  used.set(id, [date, value]);
};
const near = (path, what, shown, own, digits) => { if ((shown === null) !== (own === null) || (own !== null && Math.abs(shown - own) > 0.51 * 10 ** -digits)) bad(path, `${what} is ${shown}, worked out again ${own}`); };
const PRODUCT = { gasoline: 'gasoline_', diesel: 'diesel', 'heating-oil': 'heating_oil', propane: 'propane', 'crude-oil': 'crude_' };
const GRADE = { Regular: 'gasoline_regular', Midgrade: 'gasoline_midgrade', Premium: 'gasoline_premium', 'WTI, Cushing': 'crude_wti', 'Brent, Europe': 'crude_brent' };
const fuels = new Map();
for (const { route, page } of of('fuel')) {
  fuels.set(`${page.fuel.slug}/${page.location.slug ?? ''}`, page);
  for (const l of page.lines) {
    const d = defs.get(l.id);
    show(route.path, l.grade, l.id, l.summary.date, l.summary.value);
    if (d.source !== 'eia-pet' || d.frequency !== 'W') bad(route.path, `${l.grade} comes from ${d.source}, ${d.frequency}`);
    if (!d.product.startsWith(PRODUCT[page.fuel.slug]) || (GRADE[l.grade] && d.product !== GRADE[l.grade])) bad(route.path, `${l.grade} is ${d.product}`);
    if (d.unit !== (page.fuel.spot ? 'USD/bbl' : 'USD/gal') || page.fuel.unit !== (page.fuel.spot ? 'a barrel' : 'a gallon')) bad(route.path, `unit ${page.fuel.unit} for ${d.unit}`);
    if (d.geoName !== page.location.name) bad(route.path, `place ${page.location.name} for ${d.geoName}`);
  }
  for (const r of page.surveys ?? []) show(route.path, `${r.publisher}, ${r.region}`, r.id, r.date, r.price);
  for (const r of page.monthly?.rows ?? []) { show(route.path, r.area, r.id, page.monthly.month, r.price); if (defs.get(r.id).source !== 'bls-ap') bad(route.path, `${r.area} is not a BLS price`); }
}
// The other places that quote the same prices agree with the fuel's own page.
const agree = (path, slug, area, value, date) => { const s = fuels.get(`${slug}/${area ?? ''}`)?.lines[0].summary; if (!s || s.value !== value || s.date !== date) bad(path, `${slug} ${area ?? 'US'} ${value} of ${date}, its own page ${s?.value} of ${s?.date}`); };
for (const [key, page] of fuels) for (const r of page.compare) agree(`/fuel/${key}`, page.fuel.slug, r.slug, r.grades[page.lines[0].grade].value, r.grades[page.lines[0].grade].date);
for (const c of of('fuels')[0].page.cards) agree('/fuel', c.slug, null, c.summary.value, c.summary.date);
for (const slug of ['gasoline', 'diesel']) {
  agree('/', slug, null, home.headlines[slug].value, home.headlines[slug].date);
}
const { staples } = of('fuels')[0].page;
for (const s of staples.items) show('/fuel', s.name, s.seriesId, `${staples.month}-01`, s.price);

// Twelve months of revenue over twelve months of sales, and the mean monthly bill. A state's withheld sales are worked
// out from its revenue and price; a utility's blank months (two at most) are left out and named on its page.
const year = (end) => Array.from({ length: 12 }, (_, i) => addMonths(end, -i));
const sum = (xs) => xs.reduce((a, v) => a + v, 0);
const stateYear = (code, end) => {
  const at = (m) => rows.get(`eia-elec:${m}.${code}-RES.M`), rev = at('REV'), price = at('PRICE'), cust = at('CUSTOMERS'), sales = at('SALES'), months = year(end);
  for (const m of ['REV', 'PRICE', 'CUSTOMERS', 'SALES']) used.set(`eia-elec:${m}.${code}-RES.M`, last(`eia-elec:${m}.${code}-RES.M`));
  return { price: (sum(months.map((m) => rev.get(m))) / sum(months.map((m) => sales.get(m) ?? (rev.get(m) * 100) / price.get(m)))) * 100, bill: sum(months.map((m) => (rev.get(m) * 1e6) / cust.get(m))) / 12 };
};
const checkState = (path, s) => {
  const own = stateYear(s.code, s.month), [newest] = last(`eia-elec:PRICE.${s.code}-RES.M`);
  if (s.month !== newest) bad(path, `month ${s.month}, the export has ${newest}`);
  near(path, 'price', s.price12, own.price, 2); near(path, 'bill', s.bill12, own.bill, 1);
};
for (const { route, page } of of('state')) checkState(route.path, page.state);
checkState('/electricity', of('electricity')[0].page.us);
for (const { route, page: { utility: u, state } } of of('utility')) {
  const get = (m) => rows.get(`eia-861m:${u.code}-${m}`), rev = get('REV'), sales = get('SALES'), cust = get('CUST'), [newest] = last(`eia-861m:${u.code}-REV`);
  for (const m of ['REV', 'SALES', 'CUST']) used.set(`eia-861m:${u.code}-${m}`, last(`eia-861m:${u.code}-${m}`));
  const d = defs.get(`eia-861m:${u.code}-REV`), has = year(newest).filter((m) => rev.has(m) && sales.has(m) && cust.has(m)), blank = year(newest).filter((m) => !has.includes(m));
  if (u.month !== newest || u.eiaName !== d.geoName || u.state !== d.state || state.code !== d.state) bad(route.path, `is ${u.eiaName}, ${u.state}, ${u.month}; the export has ${d.geoName}, ${d.state}, ${newest}`);
  if (blank.length <= 2 && JSON.stringify(u.missing) !== JSON.stringify(blank)) bad(route.path, `names ${u.missing} as missing, the export lacks ${blank}`);
  const enough = blank.length <= 2;
  near(route.path, 'price', u.price12, enough ? (sum(has.map((m) => rev.get(m))) / sum(has.map((m) => sales.get(m)))) * 100 : null, 2);
  near(route.path, 'bill', u.bill12, enough ? sum(has.map((m) => (rev.get(m) * 1000) / cust.get(m))) / has.length : null, 1);
  if (u.customers !== cust.get(last(`eia-861m:${u.code}-CUST`)[0])) bad(route.path, `${u.customers} homes`);
}
const cases = JSON.parse(await readFile(join(dir, manifest.files.rateCases), 'utf8')), shownCases = of('rateCases')[0].page.cases;
for (const c of cases) if (!shownCases.some((s) => s.caseId === c.case_id && s.service === c.service && s.status === c.status && s.requested === c.requested_revenue_musd && s.approved === c.approved_revenue_musd && s.decided === c.decision_date)) bad('/rate-cases', `${c.case_id} differs from the export`);
if (cases.length !== shownCases.length) bad('/rate-cases', `${shownCases.length} cases, the export has ${cases.length}`);

// Each country's prices are its newest in the export, and the map and the country's own page agree.
const europe = of('europe')[0]?.page, EUROPE_IDS = { electricity: 'eurostat:nrg_pc_204', gas: 'eurostat:nrg_pc_202' }, PUMP_IDS = { petrol: 'euro95', diesel: 'diesel', heatingOil: 'heating_oil' };
if (europe && of('country').length !== [...defs.keys()].filter((id) => id.startsWith('eurostat:nrg_pc_204.') && !id.endsWith('.EU27_2020')).length) bad('/europe', `${of('country').length} country pages, not one for each country in the export`);
for (const { route, page: { country: c, eu } } of of('country')) for (const [geo, figures] of [[c.code === 'GR' ? 'EL' : c.code, c], ['EU27_2020', eu]]) {
  for (const [k, table] of Object.entries(EUROPE_IDS)) if (figures[k]) show(route.path, `${geo} ${k}`, `${table}.${geo}`, figures[k].date, figures[k].value);
  for (const [k, product] of Object.entries(PUMP_IDS)) if (figures[k]) show(route.path, `${geo} ${k}`, `ec-oil:${geo}.${product}`, figures[k].date, figures[k].value);
  const row = geo === 'EU27_2020' ? null : europe.countries.find((r) => r.code === c.code);
  if (row) for (const k of ['electricity', 'gas', 'petrol', 'diesel']) if (row[k] !== null && row[k] !== c[k].value) bad(route.path, `${k} ${c[k].value}, the map has ${row[k]}`);
}

// 3. What the built pages say: the title, the search description and the first sentence carry the figure, its date and place.
let read = 0;
if (flag('pages')) {
  const plain = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replace(/\s+/g, ' ');
  for (const { route, page } of pages) {
    const file = join(root, 'dist', route.path, 'index.html');
    if (!existsSync(file)) { bad(route.path, 'has no built page'); continue; }
    const html = await readFile(file, 'utf8'); read++;
    const title = plain(/<title>(.*?)<\/title>/.exec(html)[1]), description = plain(/name="description" content="([^"]*)"/.exec(html)[1]), lede = plain(/<p class="lede">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? ''), body = plain(html.slice(html.indexOf('<div id="root">')));
    if (/noindex/.test(/name="robots" content="([^"]*)"/.exec(html)[1]) !== Boolean(route.noindex)) bad(route.path, 'robots tag does not follow the index rule');
    if (page.kind !== 'insight' && /\btoday\b/i.test(`${title} ${description} ${lede}`)) bad(route.path, 'says "today" for a weekly or monthly figure');
    const says = (where, text, ...values) => { for (const v of values) if (!text.includes(v)) bad(route.path, `${where} lacks ${v}`); };
    let known = null;
    if (page.kind === 'fuel') {
      const s = page.lines[0].summary, price = money(s.value), when = dateLabel(s.date), place = page.fuel.spot ? 'WTI' : page.location.slug ? areaName(page.location) : 'US';
      says('title', title, price, place); says('description', description, price, when, place); says('first sentence', lede, price, when, place, page.fuel.unit); says('page', body, fuelSentence(page));
      if (page.fuel.spot) says('page', body, ...page.lines.map((l) => money(l.summary.value)));
      known = [...page.lines.map((l) => l.summary.value), page.usSummary.value].map((v) => money(v));
    } else if (page.kind === 'state' || page.kind === 'utility') {
      const f = page.state && page.kind === 'state' ? page.state : page.utility, figures = [cents(f.price12), monthLabel(f.month), money(f.bill12, 0), f.name];
      says('description', description, ...figures); says('first sentence', lede, ...figures);
      if (page.kind === 'state') says('title', title, cents(f.price12), f.name);
      if (missingNote(f)) says('page', body, missingNote(f));
      known = [money(f.bill12, 0)];
      const allowed = [f.price12, (page.us ?? page.state).price12].map(cents);
      for (const v of `${title} ${description}`.match(/[\d.]+¢/g) ?? []) if (!allowed.includes(v)) bad(route.path, `says ${v}, which is not its price`);
    } else if (page.kind === 'europe' || page.kind === 'country') {
      const f = page.country ?? page.eu;
      says('description', description, eur(f.electricity.value)); says('first sentence', lede, eur(f.electricity.value), halfLabel(f.electricity.date).toLowerCase()); if (page.country) says('title', title, page.country.name);
    } else if (page.kind === 'home') { says('description', description, money(home.headlines.gasoline.value), money(home.headlines.diesel.value), dateLabel(home.headlines.gasoline.date), cents(home.headlines.electricity.price12)); says('page', body, money(home.headlines.gasoline.value), money(home.headlines.diesel.value), cents(home.headlines.electricity.price12), ...(home.europe ? [eur(home.europe.cards.electricity.value)] : [])); }
    else if (page.kind === 'rateCases') says('title', title, String(page.cases.filter((c) => c.status === 'pending').length));
    if (known) for (const v of `${title} ${description}`.match(/\$[\d,.]*\d/g) ?? []) if (!known.includes(v)) bad(route.path, `says ${v}, which is not its price`);
  }
}

// 4. The same figures in the publishers' own files.
const checked = {};
if (flag('sources')) {
  const get = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(900_000) }); if (!r.ok) throw new Error(`${url} HTTP ${r.status}`); return r; };
  const tmp = await mkdtemp(join(tmpdir(), 'energy-check-'));
  const compare = (source, id, official) => {
    checked[source] = (checked[source] ?? 0) + 1;
    const [date, value] = used.get(id);
    if (!official) bad(id, `is not in the ${source} file`);
    else if (official[0] !== date || Math.abs(official[1] - value) > 1e-9 * Math.max(1, Math.abs(value))) bad(id, `site has ${value} of ${date}, ${source} file ${official[1]} of ${official[0]}`);
  };
  const ids = (source) => [...used.keys()].filter((id) => defs.get(id)?.source === source);
  try {
    for (const [name, source] of [['PET', 'eia-pet'], ['ELEC', 'eia-elec']]) {
      const zip = join(tmp, `${name}.zip`), want = new Set(ids(source).map((id) => defs.get(id).sourceSeries)), found = new Map();
      await Bun.write(zip, await get(`https://www.eia.gov/opendata/bulk/${name}.zip`));
      for await (const line of createInterface({ input: spawn('unzip', ['-p', zip]).stdout, crlfDelay: Infinity })) {
        const id = /"series_id":"([^"]+)"/.exec(line.slice(0, 200))?.[1];
        if (!want.has(id)) continue;
        // Newest first; a month EIA withholds has no number.
        const [d, v] = JSON.parse(line).data.find(([, x]) => x !== null && x !== '' && Number.isFinite(Number(x)));
        found.set(id, [`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6) || '01'}`, Number(v)]);
      }
      for (const id of ids(source)) compare(source, id, found.get(defs.get(id).sourceSeries));
    }
    const { collectUtilities } = await import(join(dataset, 'collectors/eia861m.ts')), workbook = new Map();
    for (const o of (await collectUtilities(tmp)).observations) if (!workbook.has(o.seriesId) || workbook.get(o.seriesId)[0] < o.date) workbook.set(o.seriesId, [o.date, o.value]);
    for (const id of ids('eia-861m')) compare('eia-861m', id, workbook.get(id));
    const bls = new Map();
    for (const l of (await (await get('https://download.bls.gov/pub/time.series/ap/ap.data.0.Current')).text()).split('\n').slice(1)) { const [id, y, p, v] = l.split('\t').map((x) => x.trim()); if (/^M(0\d|1[0-2])$/.test(p ?? '') && Number.isFinite(Number(v)) && v !== '-') { const d = `${y}-${p.slice(1)}-01`; if (!bls.has(id) || bls.get(id)[0] < d) bls.set(id, [d, Number(v)]); } }
    for (const id of ids('bls-ap')) compare('bls-ap', id, bls.get(defs.get(id).sourceSeries));
    const { collectCtHeating } = await import(join(dataset, 'collectors/ctHeating.ts')), ct = (await collectCtHeating()).map((r) => [r.survey_date, Number(r.average_price)]).sort((a, b) => a[0].localeCompare(b[0])).at(-1);
    for (const id of ids('state-heating-ct')) compare('state-heating-ct', id, ct);
  } finally { await rm(tmp, { recursive: true, force: true }); }
  const without = [...used.keys()].map((id) => defs.get(id).source).filter((s) => !(s in checked));
  if (without.length) console.error(`Not compared with a publisher's file: ${[...new Set(without)].map((s) => `${s} (${without.filter((x) => x === s).length})`).join(', ')}`);
}

// 5. No address the live run has disappears.
if (flag('published')) {
  const cdn = process.env.BUNNY_CDN_BASE || 'https://kadoa-datasets.b-cdn.net', live = JSON.parse(await readFile(join(root, 'data-run.json'), 'utf8'));
  const res = await fetch(`${cdn}${live.base}/routes.json`, { headers: { 'User-Agent': AGENT } });
  if (!res.ok) throw new Error(`Cannot read the live run's pages: HTTP ${res.status}`);
  const now = new Set(routes.map((r) => r.path));
  for (const r of await res.json()) if (!now.has(r.path)) bad(r.path, 'is live and would disappear; keep the page or add a redirect');
}
for (const p of problems) console.error(p);
console.log(JSON.stringify({ pages: pages.length, built: read, figures: used.size, ...(flag('sources') ? { sources: checked } : {}), problems: problems.length }));
if (problems.length) process.exitCode = 1;
