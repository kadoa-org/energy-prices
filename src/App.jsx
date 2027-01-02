import React, { useEffect, useState } from 'react';
import { AboutData, AboutPage, Button, DataTable, GitHubButton, LiveBadge, NavBar, PhaseBanner, Section, SiteFooter, SiteHeader } from './kit';
import { METHODS } from './methodology';
import { ChangeTag, ChartCard, FilterSelect, KeyFigures, SectionHeading, ShowMore } from './Figures';
import LineChart, { SERIES_COLOURS } from './LineChart';
import CommandPalette from './CommandPalette';
import StateExplorer from './StateExplorer';
import OilShocks from './OilShocks';
import Co2Changes, { Co2Ranges } from './Co2Changes';
import EnergyStream, { FOSSIL, ScenarioExplorer, SOURCES, pct, spell, toRecords, total as sumOf } from './WorldEnergy';
import { LeaderCounts, LeaderTable, SOURCE, SourceMap, StateMix, countLeads, mixOf, spanLabel, terawatt, whole } from './GenerationMap';
import FuelWork from './FuelWork';
import EnergyCpi, { signed } from './EnergyCpi';
import PriceSpread from './PriceSpread';
import GapDots from './GapDots';
import PriceGaps from './PriceGaps';
import SplitBars from './SplitBars';
import ValueBars from './ValueBars';
import { TANK_GALLONS, TANK_LITERS } from './fullTank.mjs';
import TankMap, { worldShare } from './TankMap';
import { KINDS, PriceAgainstUse, PriceTable, UseBars, UseLines, UseTable, all as allUse, kwh } from './ElectricityUse.jsx';
import { CoalLines, CoalTable, PersonLines, SharePie, ShareLines, ShareTable } from './CoalUse.jsx';
import FuelDots from './FuelDots';
import PowerMap, { BelowZero, HourLines, euros, hourLabel, meanOf } from './PowerMap';
import { CountryMix, EuropeMap, EuropeRanking, MEASURES, MIX_SOURCES, MeasureSelect, STEPS, europeUrl, mixRows, show, useMeasure } from './Europe';
import CarRange from './CarRange';
import { CARS, FAST_CHARGING, FUEL_ORDER, UNITS, carCosts, carFullRange, carRange } from './cars.mjs';
import { StapleChart, StapleRanking, ValueRanking, monthTime, stapleScales } from './StaplesChart';
import { BASE, HOME, addDays, addMonths, cents, dataPath, dateLabel, eur, halfLabel, longDate, money, monthLabel, number, pctLabel, slugify } from './model.mjs';
import { priceText } from './format.mjs';
import { COUNTRIES, STATES } from './areas.mjs';
import { againstUS, areaName, electricitySentence, europeSentence, fuelLead, fuelSentence, inArea, missingNote, theCountry, utilitySentence, weekText } from './headline.mjs';

const REPO = 'https://github.com/kadoa-org/energy-prices';
const stateUrl = (slug) => `${BASE}/electricity/${slug}`;
const utilityUrl = (stateSlug, slug) => `${BASE}/electricity/${stateSlug}/${slug}`;
const OWNERSHIP = { 'Investor Owned': 'Investor-owned', Cooperative: 'Cooperative', Municipal: 'Municipal', Federal: 'Federal', State: 'State', 'Political Subdivision': 'Public power' };
const fuelUrl = (slug) => `${BASE}/fuel/${slug}`;
const FUELS = [['gasoline', 'Gasoline'], ['diesel', 'Diesel'], ['heating-oil', 'Heating oil'], ['propane', 'Propane'], ['crude-oil', 'Crude oil']];
const perGallon = (v) => money(v, v >= 100 ? 0 : 2);
function Download({ file, common, children = 'Download CSV' }) { return <a className="dk-btn" href={`${dataPath(common)}/downloads/${file}`} download>{children}</a>; }
// Everything on the site in one file: large as plain CSV, so the compressed one is offered beside it.
function AllData({ common }) { const size = common.allData; return <div className="download-row"><Download file="energy-prices.csv" common={common}>All data, CSV ({size.plainMb} MB)</Download><Download file="energy-prices.csv.gz" common={common}>All data, gzip ({size.gzipMb} MB)</Download></div>; }
function Change({ value }) {
  if (value === null || value === undefined) return <span className="dk-hint">No comparison</span>;
  const dir = value > 0 ? 'up' : value < 0 ? 'down' : '';
  return <span className={`change change--${dir}`}>{dir && <span className={`tri ${dir === 'down' ? 'tri--down' : ''}`} aria-hidden="true" />}{pctLabel(value)}</span>;
}

export function Shell({ page, children }) {
  const kind = page?.kind;
  const announce = page?.common?.announce;
  // Search opens from the header button, so it works on a phone, and from Cmd+K or Ctrl+K.
  const [search, setSearch] = useState(false);
  useEffect(() => { const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((o) => !o); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  return <><a className="skip-link" href="#main-content">Skip to content</a>
    <SiteHeader brand="⚡ Energy Price Monitor" brandHref={HOME} brandSuffix={<a href="https://www.kadoa.com" target="_blank" rel="noreferrer" className="dk-header-link">by Kadoa</a>} right={<span className="header-right"><LiveBadge>Updated weekly</LiveBadge><GitHubButton repo="kadoa-org/energy-prices" /><Button inverse onClick={() => setSearch(true)} aria-label="Search (Cmd+K)">Search <kbd className="header-kbd">⌘K</kbd></Button></span>} />
    <CommandPalette open={search} onClose={() => setSearch(false)} dataPath={dataPath(page?.common)} />
    <NavBar collapse items={[{ href: HOME, label: 'Overview', active: kind === 'home' }, { href: `${BASE}/fuel`, label: 'Fuel prices', active: kind === 'fuel' || kind === 'fuels' }, { href: `${BASE}/electricity`, label: 'Electricity', active: kind === 'electricity' || kind === 'state' || kind === 'utility' || kind === 'electricityMap' }, { href: `${BASE}/europe`, label: 'Europe', active: kind === 'europe' || kind === 'country' }, { href: `${BASE}/rate-cases`, label: 'Rate cases', active: kind === 'rateCases' }, { href: `${BASE}/insights`, label: 'Insights', active: kind === 'insights' || kind === 'insight' }, { href: `${BASE}/about`, label: 'About the data', end: true, active: kind === 'about' }]} />
    {/* The newest insight, on every page but its own; the data build decides what and until when. */}
    {announce && page.key !== announce.key && <PhaseBanner tag="New" label="Insight:" href={announce.href}>{announce.title}</PhaseBanner>}
    <main id="main-content" className="dk-container main">{children}</main><SiteFooter current="energy-prices" /></>;
}
export function Loading({ error = false }) {
  return <Shell><div role={error ? 'alert' : 'status'}>{error ? 'This page could not be loaded. Check the address or return to the overview.' : 'Loading energy prices…'}</div>{error ? <p><a href={HOME}>Return to the overview</a></p> : <div className="skeleton" aria-hidden="true"><div className="skeleton-title" /><div className="skeleton-line" /><div className="skeleton-chart" /></div>}</Shell>;
}

// ── Overview
function SinceBase({ staples, common }) {
  const items = staples.items;
  const scales = stapleScales(items);
  const from = monthTime(staples.from), to = monthTime(staples.month);
  const regionColumns = [{ key: 'name', header: 'Region', render: (r) => r.name }, ...items.map((it) => ({ key: it.name, header: it.name, align: 'right', render: (r) => (r.items[it.name] ? <><Change value={r.items[it.name].change} /><span className="cell-note">{priceText(r.items[it.name].price, it.unit)}</span></> : '–') }))];
  const columns = [
    { key: 'name', header: 'Fuel', render: (r) => (r.slug ? <a className="cell-link" href={r.slug === 'electricity' ? `${BASE}/electricity` : fuelUrl(r.slug)}>{r.name}</a> : r.name) },
    { key: 'unit', header: 'Unit', hideBelow: 'sm', render: (r) => r.unit },
    { key: 'basePrice', header: monthLabel(`${staples.from}-01`), align: 'right', render: (r) => priceText(r.basePrice, r.unit) },
    { key: 'price', header: monthLabel(`${staples.month}-01`), align: 'right', render: (r) => priceText(r.price, r.unit) },
    { key: 'change', header: 'Change', align: 'right', render: (r) => <Change value={r.change} /> },
    { key: 'yearChange', header: 'Past year', align: 'right', hideBelow: 'sm', render: (r) => <Change value={r.yearChange} /> },
  ];
  return <ChartCard
    id="since-title"
    title={`Change in US energy prices since ${staples.from.slice(0, 4)}`}
    description={`Percent change in average US prices since ${monthLabel(`${staples.from}-01`)}, from BLS.`}
    date={`Up to and including ${monthLabel(`${staples.month}-01`)}`}
    tabs={[
      { label: 'Chart', content: <ul className="staples__grid">
        {items.map((r) => <li className="staples__item" key={r.name}>
          <div className="staples__head">{r.slug ? <a href={r.slug === 'electricity' ? `${BASE}/electricity` : fuelUrl(r.slug)}>{r.name}</a> : <span className="staples__name">{r.name}</span>}<ChangeTag value={r.change} size="small" /></div>
          <span className="staples__price">{priceText(r.price, r.unit)} <span className="staples__unit">{r.unit}, from {priceText(r.basePrice, r.unit)}</span></span>
          <StapleChart item={r} scale={scales.get(r.name)} from={from} to={to} />
        </li>)}
      </ul> },
      { label: 'Against inflation', short: 'Inflation', content: <StapleRanking ranking={staples.ranking} cpi={staples.cpi} from={monthLabel(`${staples.from}-01`)} /> },
      { label: 'By region', short: 'Regions', content: <><p className="dk-hint table-intro">Change since {monthLabel(`${staples.from}-01`)}, with the latest price under it.</p><DataTable rows={staples.regions} columns={regionColumns} rowKey={(r) => r.name} /></> },
      { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={items} columns={columns} rowKey={(r) => r.name} /> },
      { label: 'Download', content: <><p className="download-intro">The BLS price and CPI series behind this chart, with every other series on the site.</p><AllData common={common} /></> },
    ]}
    footer={<p className="chart-note">Source: <a href="https://www.bls.gov/cpi/factsheets/average-prices.htm" target="_blank" rel="noreferrer">BLS average prices</a> and <a href="https://www.bls.gov/cpi/" target="_blank" rel="noreferrer">Consumer Price Index</a>, US city average. Not adjusted for inflation.</p>}
  />;
}
// A panel header holds one line; a longer name would push its chart out of line with the rest of the row.
const SHORT_NAMES = { 'District of Columbia': 'DC' };
// Every state as a small line chart of its twelve-month average price since 2019, the US first, then the largest rise
// first. One shared scale, so a steeper line is a bigger rise; a state far above the rest gets its own.
function StateTrends({ states, usTrend }) {
  const items = [{ name: 'US average', trend: usTrend }, ...[...states].sort((a, b) => (b.priceSince2019 ?? -Infinity) - (a.priceSince2019 ?? -Infinity))]
    .filter((s) => s.trend?.length > 1)
    .map((s) => ({ ...s, points: s.trend, unit: 'per kWh', baseDate: `${s.trend[0][0]}-01`, change: s.trend.at(-1)[1] }));
  if (!items.length) return null;
  const scales = stapleScales(items);
  const from = monthTime(items[0].points[0][0]), to = monthTime(items[0].points.at(-1)[0]);
  return <>
    <p className="dk-hint table-intro">Twelve-month average price, change since the 2019 average. Largest rise first.</p>
    <ul className="staples__grid">
      {items.map((r) => <li className="staples__item" key={r.name}>
        <div className="staples__head">{r.slug ? <a href={stateUrl(r.slug)} title={r.name}>{SHORT_NAMES[r.name] ?? r.name}</a> : <span className="staples__name">{r.name}</span>}<ChangeTag value={r.change} size="small" /></div>
        <span className="staples__price">{priceText(r.points.at(-1)[2], 'per kWh')} <span className="staples__unit">a kWh</span></span>
        <StapleChart item={r} scale={scales.get(r.name)} from={from} to={to} />
      </li>)}
    </ul>
  </>;
}
function StatesCard({ states, us, month, common, full = false, usTrend, cpi, usSince2019, cpiTrend }) {
  const [sort, setSort] = useState({ key: 'price12', dir: 'desc' });
  const ranked = [...states].sort((a, b) => b.price12 - a.price12);
  const value = (r, k) => (k === 'name' ? r.name : r[k] ?? -Infinity);
  const sorted = [...states].sort((a, b) => { const av = value(a, sort.key), bv = value(b, sort.key); return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
  const columns = [
    { key: 'name', header: 'State', sortable: true, render: (r) => <a className="cell-link" href={stateUrl(r.slug)}>{r.name}</a> },
    { key: 'price12', header: 'Price a kWh', align: 'right', sortable: true, render: (r) => cents(r.price12) },
    { key: 'price12Change', header: 'Past year', align: 'right', sortable: true, render: (r) => <Change value={r.price12Change} /> },
    ...(full ? [
      { key: 'priceSince2019', header: 'Since 2019', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => <Change value={r.priceSince2019} /> },
      { key: 'bill12', header: 'Monthly bill', align: 'right', sortable: true, render: (r) => money(r.bill12, 0) },
      { key: 'use12', header: 'Monthly use', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => `${number(r.use12)} kWh` },
    ] : []),
  ];
  return <ChartCard
    id="states-title"
    title="Electricity prices by state"
    description="Average price for homes over the last 12 months, in cents a kilowatt-hour."
    date={`12 months to ${monthLabel(month)}`}
    tabs={[
      cpiTrend && usTrend && { label: 'Map', hash: 'map', content: <StateExplorer states={states} usTrend={usTrend} cpiTrend={cpiTrend} href={stateUrl} views={['map']} /> },
      { label: 'Chart', content: <ShowMore total={ranked.length} initial={15} noun="states">{(n) => <ValueRanking rows={ranked.slice(0, n).map((s) => ({ name: s.name, value: s.price12, href: stateUrl(s.slug) }))} average={us.price12} averageLabel="US average" format={cents} />}</ShowMore> },
      usTrend && { label: 'Since 2019', content: <StateTrends states={states} usTrend={usTrend} /> },
      { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={sorted.length} initial={15} noun="states">{(n) => <DataTable rows={sorted.slice(0, n)} columns={columns} rowKey={(r) => r.slug} sort={sort} onSort={(key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))} />}</ShowMore> },
      { label: 'Download', content: <><p className="download-intro">Monthly residential price, average bill and use for every state, with natural gas prices.</p><AllData common={common} /></> },
    ]}
  />;
}
// A topic on the overview: the linked title, what the figure is and its date, the figure with its change, and its line
// since 2019. The whole story is on the page the title links to.
function TopicCard({ title, href, desc, value, change, points, format, axis, gapDays }) {
  return <li className="fuel-card topic-card">
    <h3 className="fuel-card__title"><a href={href}>{title}</a></h3>
    <p className="fuel-card__desc">{desc}</p>
    <p className="fuel-card__figure">{value} {change != null && <><ChangeTag value={change} size="small" /> <span className="fuel-card__note">on a year ago</span></>}</p>
    <LineChart compact series={[{ label: title, points }]} format={format} axis={axis} ticks={4} gapDays={gapDays} label={`${title} since ${points[0][0].slice(0, 4)}. ${desc} ${value}.`} />
  </li>;
}
// A map card, two rows high, with its lowest and highest place under the picture as the ends of the colour key.
function MapCard({ title, href, desc, src, width, height, low, high, alt, children }) {
  return <li className="fuel-card topic-card topic-card--map">
    <h3 className="fuel-card__title"><a href={href}>{title}</a></h3>
    <p className="fuel-card__desc">{desc}</p>
    <a className="topic-card__map" href={href} tabIndex={-1} aria-hidden="true"><img src={src} width={width} height={height} alt="" /></a>
    <p className="govuk-visually-hidden">{alt}</p>
    <div className="topic-card__key"><span><b>{low.price}</b>{low.name}</span><i aria-hidden="true">{STEPS.map((c) => <em key={c} style={{ background: c }} />)}</i><span><b>{high.price}</b>{high.name}</span></div>
    {children}
  </li>;
}
const TopicSection = ({ title, href, children }) => <section className="topic-section"><h2>{href ? <a href={href}>{title}</a> : title}</h2>{children}</section>;
function Overview({ page }) {
  const { headlines: h, us, europe: e, common } = page, maps = `${dataPath(common)}/maps`;
  const ends = (x, format) => ({ low: { name: x.low.name, price: format(x.low.value) }, high: { name: x.high.name, price: format(x.high.value) } });
  const euCard = (k, title, unit, format, home, axis) => e.cards[k] && <TopicCard title={title} href={`${europeUrl()}${k === 'electricity' ? '' : `?show=${k}`}`} desc={`EU average ${unit}, ${home ? halfLabel(e.cards[k].date).toLowerCase() : `week of ${dateLabel(e.cards[k].date)}`}.`} value={format(e.cards[k].value)} change={e.cards[k].yearChange} points={e.cards[k].points} format={format} axis={axis} gapDays={home ? 200 : 45} />;
  return <>
    <div className="title-block"><h1 className="dk-h1">Energy Price Monitor</h1><p className="lede">Fuel, electricity and gas prices in the United States and Europe, from official sources.</p></div>
    <TopicSection title="United States">
      <ul className="fuel-cards topic-cards">
        <MapCard title="Electricity by state" href={`${BASE}/electricity`} desc={`Average home price a kWh, 12 months to ${monthLabel(h.electricity.date)}.`} src={`${maps}/us.svg`} width={975} height={610} {...ends(us, cents)} alt={`Lowest in ${us.low.name}, ${cents(us.low.value)}, and highest in ${us.high.name}, ${cents(us.high.value)}.`}>
          <ol className="topic-card__list" aria-label="States with the highest prices">{us.highest.map((r) => <li key={r.slug}><a href={stateUrl(r.slug)}>{r.name}</a><span>{cents(r.value)}</span></li>)}</ol>
        </MapCard>
        <TopicCard title="Gasoline" href={fuelUrl('gasoline')} desc={`US average a gallon, regular, week of ${dateLabel(h.gasoline.date)}.`} value={perGallon(h.gasoline.value)} change={h.gasoline.yearChange} points={us.gasoline} format={perGallon} gapDays={35} />
        <TopicCard title="Diesel" href={fuelUrl('diesel')} desc={`US average a gallon, week of ${dateLabel(h.diesel.date)}.`} value={perGallon(h.diesel.value)} change={h.diesel.yearChange} points={us.diesel} format={perGallon} gapDays={35} />
        <TopicCard title="Home electricity" href={`${BASE}/electricity`} desc={`US average price a kWh, 12 months to ${monthLabel(h.electricity.date)}.`} value={cents(h.electricity.price12)} change={h.electricity.price12Change} points={us.electricity} format={cents} gapDays={45} />
        {us.heatingOil && <TopicCard title="Heating oil" href={fuelUrl('heating-oil')} desc={`US average a gallon, week of ${dateLabel(us.heatingOil.date)}. Winter only.`} value={perGallon(us.heatingOil.value)} change={us.heatingOil.yearChange} points={us.heatingOil.points} format={perGallon} gapDays={21} />}
      </ul>
    </TopicSection>
    {e && <TopicSection title="Europe">
      <ul className="fuel-cards topic-cards">
        <MapCard title="Electricity by country" href={europeUrl()} desc={`Home price a kWh with taxes, ${halfLabel(e.cards.electricity.date).toLowerCase()}.`} src={`${maps}/europe.svg`} width={1000} height={960} {...ends(e, eur)} alt={`Lowest in ${e.low.name}, ${eur(e.low.value)}, and highest in ${e.high.name}, ${eur(e.high.value)}.`} />
        {euCard('petrol', 'Petrol', 'a litre with taxes', (v) => eur(v))}
        {euCard('diesel', 'Diesel', 'a litre with taxes', (v) => eur(v))}
        {euCard('electricity', 'Home electricity', 'price a kWh with taxes', (v) => eur(v), true, (v) => eur(v, 3))}
        {euCard('gas', 'Home natural gas', 'price a kWh with taxes', (v) => eur(v, 3), true)}
      </ul>
    </TopicSection>}
    <TopicSection title="Latest insights" href={`${BASE}/insights`}>
      <ul className="insight-list">{page.insights.map((i) => <li key={i.slug}><h3 className="insight-list__title"><a href={i.href ?? `${BASE}/insights/${i.slug}`}>{i.title}</a></h3><p className="insight-list__summary">{i.summary}</p><p className="insight-list__date">{longDate(i.published)}</p></li>)}</ul>
    </TopicSection>
  </>;
}

// ── Fuel pages
// Fuel, then grade, then location, arranged as topic, breakdown and place: an index of fuels with a card each, grades
// drawn as lines of one chart, and location as an area type and area name pair ("Filter results by location") that
// moves between pages.
const RANGES = [['365', '1 year'], ['1825', '5 years'], ['all', 'All']];
// Area types in menu and table order; the US average stands on its own.
const AREA_GROUPS = [['padd', 'Regions'], ['state', 'States'], ['city', 'Cities']];
// "Regular" reads as a word in a sentence; "WTI, Cushing" keeps its capitals.
const gradeWord = (g) => (/^[A-Z][a-z]+$/.test(g) ? g.toLowerCase() : g);
// What a card says about coverage, in place of a second link to the same page.
const locationUrl = (fuelSlug, slug) => (slug ? `${BASE}/fuel/${fuelSlug}/${slug}` : fuelUrl(fuelSlug));
// The menus above the figures: each option is its own page, so choosing one opens it. An option list may be grouped.
function PageMenus({ children }) { return <div className="page-menus">{children}</div>; }
function PageMenu({ label, value, options, groups, onChange }) {
  const option = (o) => <option key={o.value} value={o.value}>{o.label}</option>;
  return <label>{label}<select value={value} onChange={(e) => onChange(e.target.value)}>
    {options?.map(option)}
    {groups?.map(([name, list]) => <optgroup key={name} label={name}>{list.map(option)}</optgroup>)}
  </select></label>;
}
const openPage = (href) => { window.location.href = href; };
// Another fuel opens for the same area where EIA surveys it there, and for the US where it does not.
async function openFuel(slug, area) {
  const url = locationUrl(slug, area);
  const found = area && await fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false);
  openPage(found ? url : fuelUrl(slug));
}
function FuelMenus({ fuel, location, locations }) {
  const option = (l) => ({ value: l.slug ?? '', label: l.slug ? areaName(l) : 'US average' });
  const groups = AREA_GROUPS.map(([type, name]) => [name, locations.filter((l) => l.type === type).map(option)]).filter(([, list]) => list.length);
  return <PageMenus>
    <PageMenu label="Fuel" value={fuel.slug} options={FUELS.map(([value, label]) => ({ value, label }))} onChange={(v) => openFuel(v, location.slug)} />
    {locations.length > 1 && <PageMenu label="Area" value={location.slug ?? ''} options={locations.filter((l) => !l.slug).map(option)} groups={groups} onChange={(v) => openPage(locationUrl(fuel.slug, v || null))} />}
  </PageMenus>;
}
function FuelIndex({ page }) {
  return <>
    <div className="title-block"><h1 className="dk-h1">Fuel prices</h1><p className="lede">{fuelSentence({ fuel: page.cards[0], location: { slug: null }, lines: [{ grade: 'Regular', summary: page.cards[0].summary }] })}</p></div>
    <ul className="fuel-cards">
      {page.cards.map((c) => <li className="fuel-card" key={c.slug}>
        <h2 className="fuel-card__title"><a href={fuelUrl(c.slug)}>{c.title}</a></h2>
        <p className="fuel-card__desc">{c.spot ? `${c.grades[0]} spot price` : `US average${c.grades.length > 1 ? `, ${gradeWord(c.grades[0])}` : ''}`}, {c.unit}. {c.spot ? 'Week to' : 'Week of'} {dateLabel(c.summary.date)}.{c.seasonal ? ' Surveyed October to March.' : ''}</p>
        <p className="fuel-card__figure">{perGallon(c.summary.value)} {c.summary.yearAgo && <><ChangeTag value={c.summary.yearChange} size="small" /> <span className="fuel-card__note">on a year ago</span></>}</p>
        <LineChart compact series={[{ label: c.name, points: c.spark }]} format={perGallon} gapDays={c.seasonal ? 21 : 35} label={`${c.title}, US average, past year.`} />
        <p className="fuel-card__more">{c.areas > 1 ? `${c.areas} areas: regions, states and cities.` : c.grades.join(' and ')}</p>
      </li>)}
    </ul>
    <SinceBase staples={page.staples} common={page.common} />
  </>;
}
// Every area and grade at once: one table per area type, opening with the US average.
function CompareAreas({ fuel, location, compare }) {
  const single = fuel.grades.length === 1, us = compare.filter((r) => r.type === 'us');
  const name = (r) => (r.slug ? areaName(r) : 'US average');
  const columns = [
    { key: 'name', header: 'Area', width: '40%', render: (r) => (r.slug === location.slug ? <strong>{name(r)}</strong> : <a className="cell-link" href={locationUrl(fuel.slug, r.slug)}>{name(r)}</a>) },
    ...(single ? [
      { key: 'price', header: 'Latest', align: 'right', width: '30%', render: (r) => perGallon(r.grades[fuel.grades[0]]?.value) },
      { key: 'year', header: 'Year change', align: 'right', width: '30%', render: (r) => <ChangeTag value={r.grades[fuel.grades[0]]?.yearChange} size="small" /> },
    ] : fuel.grades.map((g) => ({ key: g, header: g, align: 'right', width: `${60 / fuel.grades.length}%`, render: (r) => (r.grades[g] ? <><span className="cell-quote">{perGallon(r.grades[g].value)}</span><span className="cell-note"><Change value={r.grades[g].yearChange} /></span></> : '–') }))),
  ];
  const groups = AREA_GROUPS.map(([type, title]) => [title, compare.filter((r) => r.type === type)]).filter(([, rows]) => rows.length);
  return <Section title="Prices by area" hint={`Latest week, ${fuel.unit}${single ? '' : ', with the change on a year ago under each price'}.`}>
    {groups.map(([title, rows], i) => <div className="compare-group" key={title}>
      {groups.length > 1 && <h3 className="compare-group__title">{title}</h3>}
      <DataTable plain rows={i ? rows : [...us, ...rows]} columns={columns} rowKey={(r) => r.slug ?? 'us'} />
    </div>)}
  </Section>;
}
function Fuel({ page }) {
  const { fuel, location, lines, usSummary, compare, locations, common } = page;
  // The range is kept in the address (?range=all) so a link can open the long view.
  const [range, setRangeState] = useState(() => { try { const r = new URLSearchParams(window.location.search).get('range'); return RANGES.some(([v]) => v === r) ? r : '365'; } catch { return '365'; } });
  const setRange = (v) => { setRangeState(v); try { const u = new URL(window.location.href); v === '365' ? u.searchParams.delete('range') : u.searchParams.set('range', v); window.history.replaceState(null, '', u); } catch {} };
  const [visible, setVisible] = useState(26);
  const isUS = !location.slug;
  const h = lines[0].summary;
  const format = perGallon;
  const unit = fuel.unit;
  const from = range === 'all' ? null : addDays(h.date, -Number(range));
  const stale = h.date < addDays(common.lastWeek, -21);
  const byGrade = fuel.grades.length > 1 || lines.length > 1;
  // The dashed line: the first price on the chart grown with all consumer prices (CPI-U). A week takes its month's CPI
  // or the latest month before it (BLS skipped October 2025, and the newest weeks run ahead of the CPI).
  const inflation = (() => {
    // Over a year inflation barely moves the line, so it is drawn only on the five-year and full views.
    if (!page.cpi || range === '365') return null;
    const cpi = new Map(page.cpi), months = page.cpi.map(([m]) => m);
    const at = (d) => cpi.get(d.slice(0, 7)) ?? cpi.get(months.filter((m) => m < d.slice(0, 7)).at(-1));
    // The CPI file starts in 1997, so an "All" chart's line starts at the first week with a CPI month.
    const pts = lines[0].points.filter(([d]) => (!from || d >= from) && d <= h.date && d.slice(0, 7) >= months[0]);
    if (pts.length < 2 || !at(pts[0][0])) return null;
    const [, base] = pts[0], c0 = at(pts[0][0]);
    return pts.map(([d]) => [d, Number(((base * at(d)) / c0).toFixed(3))]);
  })();
  // Beyond five years a weekly line is mostly noise at chart width, so the long view plots monthly averages.
  const monthlyView = range === 'all';
  const toMonthly = (pts) => { const m = new Map(); for (const [d, v] of pts) { const k = `${d.slice(0, 7)}-15`; const a = m.get(k) ?? []; a.push(v); m.set(k, a); } return [...m].map(([k, a]) => [k, a.reduce((x, y) => x + y, 0) / a.length]); };
  const shownPoints = (pts) => (monthlyView ? toMonthly(pts) : pts);
  const series = [...lines.map((l, i) => ({ label: byGrade ? l.grade : location.name, points: shownPoints(l.points), colour: SERIES_COLOURS[i] })), inflation && { label: 'With inflation', points: inflation, compare: true }].filter(Boolean);
  // The table has a column per grade, one row per week, newest first.
  const maps = lines.map((l) => new Map(l.points));
  const dates = [...new Set(lines.flatMap((l) => l.points.map((p) => p[0])))].filter((d) => !from || d >= from).sort().reverse();
  const tableColumns = [{ key: 'date', header: 'Week of', render: (d) => dateLabel(d) }, ...lines.map((l, i) => ({ key: l.grade, header: byGrade ? l.grade : `Price ${unit}`, align: 'right', render: (d) => (maps[i].has(d) ? format(maps[i].get(d)) : '–') }))];
  // A spot price is a market price, not an average of places: WTI and Brent are named, not called the US average.
  const place = fuel.spot ? 'spot price' : isUS ? 'US average' : location.name;
  return <>
    <div className="hero detail-hero"><div><h1 className="dk-h1">{isUS ? fuel.title : `${fuel.title} ${inArea(location)}`}</h1><p className="lede">{fuelLead(page)}</p></div></div>
    <FuelMenus fuel={fuel} location={location} locations={locations} />
    <KeyFigures
      heading={fuel.spot ? lines[0].grade : isUS ? 'US average' : `${areaName(location)} average`}
      context={fuel.grades.length > 1 && !fuel.spot ? `${lines[0].grade}: ${fuel.description.replace(/^./, (c) => c.toLowerCase())}` : fuel.description}
      items={[
        { label: 'Latest price', value: format(h.value), note: `${fuel.spot ? 'Week to' : 'Week of'} ${dateLabel(h.date)}` },
        { label: 'Week change', value: h.weekAgo ? <ChangeTag value={h.weekChange} /> : '–', note: h.weekAgo ? `From ${format(h.weekAgo[1])}` : 'No survey a week earlier' },
        { label: 'Year change', value: h.yearAgo ? <ChangeTag value={h.yearChange} /> : '–', note: h.yearAgo ? `From ${format(h.yearAgo[1])}` : 'No survey a year earlier' },
        isUS || usSummary.date !== h.date
          ? { label: '12-month range', value: `${format(h.low[1])} to ${format(h.high[1])}`, note: 'Lowest and highest week' }
          : { label: 'US average', value: format(usSummary.value), note: againstUS(h.value, usSummary.value) },
      ]}
    />
    {stale && fuel.seasonal && <p className="dk-inset">EIA surveys {fuel.name.toLowerCase()} from October to March. These are the last figures of the winter of {Number(h.date.slice(0, 4)) - 1} to {h.date.slice(0, 4)}.{page.survey && <> {page.survey.publisher} also surveys in summer: {format(page.survey.summary.value)} {unit} in the week of {dateLabel(page.survey.summary.date)}.</>}</p>}
    {page.survey && stale && <StateSurvey survey={page.survey} eia={lines[0]} fuel={fuel} location={location} format={format} />}
    <ChartCard
      id="chart-title"
      title={byGrade && !fuel.spot ? 'Price history by grade' : 'Price history'}
      description={range !== '365' && inflation ? `${monthlyView ? 'Monthly averages. ' : ''}The dashed line is the first ${byGrade ? `${lines[0].grade.toLowerCase()} ` : ''}price shown, grown with inflation.` : monthlyView ? 'Monthly averages.' : undefined}
      date={`Up to and including the ${weekText(fuel, h.date)}`}
      tabs={[
        { label: 'Chart', content: <>
          <div className="chart-filters"><FilterSelect value={range} options={RANGES} onChange={(v) => { setRange(v); setVisible(26); }} /></div>
          <LineChart series={series} from={from} to={h.date} format={format} axis={(v) => (Number.isInteger(v) ? `$${v}` : money(v))} monthly={monthlyView} yTitle={`Price ${unit}`} gapDays={monthlyView ? 70 : fuel.seasonal ? 21 : 35} label={`${fuel.title}, ${place}: ${lines.map((l) => `${byGrade ? `${l.grade} ` : ''}${format(l.summary.value)}`).join(', ')} ${unit} in the week of ${dateLabel(h.date)}.`} />
        </> },
        { label: 'Tabular data', short: 'Tabular', content: <>
          <DataTable rows={dates.slice(0, visible)} columns={tableColumns} rowKey={(d) => d} empty="No weeks in this period." />
          {dates.length > visible && <div className="table-more"><Button onClick={() => setVisible((n) => n + 52)}>Show more</Button><span className="dk-hint">Showing {visible} of {number(dates.length)}</span></div>}
        </> },
        { label: 'Download', content: <><p className="download-intro">{page.monthly ? 'Every week for every area and grade EIA surveys, and monthly BLS prices by metro area since 2019, as a CSV file.' : 'Every week for every area and grade EIA surveys, as a CSV file.'}</p><Download file={`fuel-${fuel.slug}.csv`} common={common} /></> },
      ]}
      footer={<p className="chart-note">Source: <a href={fuel.slug === 'crude-oil' ? 'https://www.eia.gov/dnav/pet/pet_pri_spt_s1_w.htm' : fuel.seasonal ? 'https://www.eia.gov/petroleum/heatingoilpropane/' : 'https://www.eia.gov/petroleum/gasdiesel/'} target="_blank" rel="noreferrer">US Energy Information Administration</a>.</p>}
    />
    {page.oilHistory && <ChartCard
      id="shocks-title"
      title="More frequent energy shocks this decade"
      description="Price of crude oil since 1970, dollars a barrel, with the major shocks labelled. Not adjusted for inflation."
      date={`Up to and including the week of ${dateLabel(page.oilHistory.latest.date)}`}
      tabs={[
        { label: 'Chart', content: <OilShocks history={page.oilHistory} /> },
        { label: 'Shocks', content: <DataTable rows={page.oilHistory.shocks} columns={[{ key: 'name', header: 'Shock', render: (r) => r.name }, { key: 'date', header: 'Week', render: (r) => dateLabel(r.date) }, { key: 'value', header: 'Price a barrel', align: 'right', render: (r) => money(r.value) }]} rowKey={(r) => r.name} /> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.eia.gov/petroleum/data.php" target="_blank" rel="noreferrer">US Energy Information Administration</a>. Weekly Brent spot from May 1987; before that, the cost of imported crude to US refiners, monthly from 1974 and annual before.</p>}
    />}
    {page.survey && !stale && <StateSurvey survey={page.survey} eia={lines[0]} fuel={fuel} location={location} format={format} />}
    {page.surveys && <SurveyTable rows={page.surveys} fuel={fuel} format={format} />}
    {page.europe && <EuropeCard europe={page.europe} product={fuel.slug} common={common} />}
    {compare.length > 1 && <CompareAreas fuel={fuel} location={location} compare={compare} />}
    {page.monthly && <MonthlyAreas monthly={page.monthly} />}
  </>;
}
// A state's own survey beside EIA's. EIA stops in March; the state keeps going, some once or twice a month in summer, so
// the summer is only here.
function StateSurvey({ survey, eia, fuel, location, format }) {
  const from = addDays(survey.summary.date, -400);
  const series = [{ label: survey.publisher, points: survey.points, colour: SERIES_COLOURS[0] }, { label: 'EIA', points: eia.points, colour: SERIES_COLOURS[1] }];
  const columns = [
    { key: 'region', header: 'Region', render: (r) => r.region },
    { key: 'price', header: `Price ${fuel.unit}`, align: 'right', render: (r) => format(r.price) },
    { key: 'weekChange', header: 'Past week', align: 'right', render: (r) => <Change value={r.weekChange} /> },
  ];
  return <ChartCard
    id="survey-title"
    title={`${fuel.name} in ${location.name}, state survey`}
    description={`${survey.publisher} also surveys outside the heating season, less often in some states. EIA surveys from October to March.`}
    date={`Up to and including the week of ${dateLabel(survey.summary.date)}`}
    tabs={[
      { label: 'Chart', content: <LineChart series={series} from={from} to={survey.summary.date} format={format} yTitle={`Price ${fuel.unit}`} gapDays={45} label={`${fuel.name} in ${location.name}: ${format(survey.summary.value)} ${fuel.unit} in the week of ${dateLabel(survey.summary.date)}, from ${survey.publisher}.`} /> },
      survey.regions.length > 0 && { label: 'By region', short: 'Regions', content: <DataTable rows={survey.regions} columns={columns} rowKey={(r) => r.id} /> },
    ]}
    footer={<p className="chart-note">Source: {survey.publisher}, collected with Kadoa. EIA figures from the US Energy Information Administration.</p>}
  />;
}
function SurveyTable({ rows, fuel, format }) {
  const columns = [
    { key: 'region', header: 'Area', render: (r) => <>{r.statewide ? STATE_NAMES[r.state] ?? r.state : r.region}<span className="cell-note">{r.statewide ? 'Statewide' : STATE_NAMES[r.state] ?? r.state}</span></> },
    { key: 'price', header: `Price ${fuel.unit}`, align: 'right', render: (r) => format(r.price) },
    { key: 'date', header: 'Week of', align: 'right', render: (r) => dateLabel(r.date) },
    { key: 'weekChange', header: 'Past week', align: 'right', hideBelow: 'sm', render: (r) => <Change value={r.weekChange} /> },
    { key: 'publisher', header: 'Survey', hideBelow: 'sm', render: (r) => r.publisher },
  ];
  return <Section title="State surveys" hint={`${[...new Set(rows.map((r) => r.publisher))].length} states also run their own ${fuel.name.toLowerCase()} survey, by region. Each row shows its latest week.`}>
    <DataTable plain rows={rows} columns={columns} rowKey={(r) => r.id} />
    <p className="chart-note">Source: state energy offices, collected with Kadoa.</p>
  </Section>;
}
const STATE_NAMES = { CT: 'Connecticut', MA: 'Massachusetts', ME: 'Maine', NY: 'New York' };

// BLS monthly averages for the metro areas and census divisions EIA's weekly survey leaves out.
function MonthlyAreas({ monthly }) {
  const [sort, setSort] = useState({ key: 'price', dir: 'desc' });
  const rows = [...monthly.rows].sort((a, b) => ((a[sort.key] ?? -Infinity) > (b[sort.key] ?? -Infinity) ? 1 : -1) * (sort.dir === 'asc' ? 1 : -1));
  const TYPE = { us: 'US', region: 'Region', division: 'Division', metro: 'Metro area' };
  const columns = [
    { key: 'area', header: 'Area', sortable: true, render: (r) => <>{r.area}<span className="cell-note">{TYPE[r.areaType]}</span></> },
    { key: 'price', header: 'Price a gallon', align: 'right', sortable: true, render: (r) => perGallon(r.price) },
    { key: 'yearChange', header: 'Past year', align: 'right', sortable: true, render: (r) => <Change value={r.yearChange} /> },
    { key: 'since2019', header: 'Since Aug 2019', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => <Change value={r.since2019} /> },
  ];
  return <Section title="Gas prices by metro area" hint={`Monthly average price in ${monthLabel(monthly.month)}, from the BLS consumer price survey.`}>
    <DataTable plain rows={rows} columns={columns} rowKey={(r) => r.id} sort={sort} onSort={(key) => setSort((x) => ({ key, dir: x.key === key && x.dir === 'desc' ? 'asc' : 'desc' }))} />
  </Section>;
}

// ── Electricity
function Electricity({ page }) {
  const ranked = [...page.states].sort((a, b) => b.price12 - a.price12);
  return <>
    <div className="title-block"><h1 className="dk-h1">Electricity prices by state</h1><p className="lede">{electricitySentence('the US', page.us)}</p></div>
    <PageMenus><PageMenu label="State" value="" options={[{ value: '', label: 'US average' }, ...STATES]} onChange={(v) => openPage(stateUrl(v))} /></PageMenus>
    <KeyFigures
      heading={`12 months to ${monthLabel(page.us.month)}`} context="A full year, because bills rise and fall with the weather."
      items={[
        { label: 'US average price', value: `${cents(page.us.price12)} a kWh`, note: <><ChangeTag value={page.us.price12Change} size="small" /> on a year ago</> },
        { label: 'US average bill', value: `${money(page.us.bill12, 0)} a month`, note: <><ChangeTag value={page.us.bill12Change} size="small" /> on a year ago</> },
        { label: 'Highest price', value: <a href={stateUrl(ranked[0].slug)}>{ranked[0].name}</a>, note: `${cents(ranked[0].price12)} a kWh` },
        { label: 'Lowest price', value: <a href={stateUrl(ranked.at(-1).slug)}>{ranked.at(-1).name}</a>, note: `${cents(ranked.at(-1).price12)} a kWh` },
      ]}
    />
    {page.usHistory && <>
      <HistoryCard id="us-price-title" title="US electricity price" description="Average residential price a kilowatt-hour, by month, with the 12-month average." end={page.us.month} state={page.usHistory.price} stateName="Monthly" us={page.usHistory.price12} compareLabel="12-month average" format={(v) => `${v.toFixed(2)}¢`} axis={(v) => `${v}¢`} yTitle="Cents a kWh" columns="Cents a kWh" common={page.common} note={<>Source: <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA Electric Power Monthly</a>. Revenue over kilowatt-hours sold, including fixed charges.</>} downloadText="Every series on this site, including monthly US and state electricity figures." />
      <HistoryCard id="us-bill-title" title="Average monthly electricity bill" description="What an average home pays a month, with the 12-month average." end={page.us.month} state={page.usHistory.bill} stateName="Monthly" us={page.usHistory.bill12} compareLabel="12-month average" format={(v) => money(v, 0)} yTitle="Dollars a month" columns="Bill" common={page.common} note={<>Source: <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA Electric Power Monthly</a>.</>} downloadText="Every series on this site, including monthly US and state electricity figures." />
    </>}
    <StatesCard states={page.states} us={page.us} month={page.us.month} common={page.common} full usTrend={page.us.trend} cpi={page.electricityCpi} usSince2019={page.us.priceSince2019} cpiTrend={page.electricityCpiTrend} />
    <UtilityChangeCard utilities={page.largest} us={page.us} cpi={page.electricityCpi} common={page.common} />
    {page.europe && <EuropeCard europe={page.europe} product="electricity" common={page.common} />}
    <UtilitiesTable title="Prices at the largest utilities" hint={`The ${page.largest.length} utilities serving 250,000 homes or more, of ${number(page.utilityCount)} tracked. Past 12 months.`} utilities={page.largest} showState />
  </>;
}
// The largest utilities ranked by how much their home price rose since 2019, against the US average over the same
// months: a state average hides the spread (New York's +58% blends NYSEG's +120% and LIPA's +36%), and a reader wants
// to know whether their own utility is unusual. Inflation is in the description, as on the state map.
function UtilityChangeCard({ utilities, us, cpi, common }) {
  const rows = utilities.filter((u) => u.priceSince2019 != null).sort((a, b) => b.priceSince2019 - a.priceSince2019);
  const name = (u) => `${u.name} (${u.state})`;
  return <ChartCard
    id="utility-change-title" title="Price change at the largest utilities since 2019"
    description={`Change in the average home price per kWh, past 12 months against 2019, for the ${rows.length} utilities serving 250,000 homes or more. The US average rose ${Math.round(us.priceSince2019)}%${cpi ? `, against ${Math.round(cpi.change)}% inflation` : ''}.`}
    date={`12 months to ${monthLabel(us.month)}`}
    tabs={[
      { label: 'Chart', content: <ShowMore total={rows.length} initial={15} noun="utilities">{(n) => <ValueRanking rows={rows.slice(0, n).map((u) => ({ name: name(u), value: u.priceSince2019, href: utilityUrl(u.stateSlug, u.slug) }))} average={us.priceSince2019} averageLabel="US average" format={pctLabel} />}</ShowMore> },
      { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={rows.length} initial={15} noun="utilities">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(u) => u.code} columns={[
        { key: 'name', header: 'Utility', render: (u) => <><a className="cell-link" href={utilityUrl(u.stateSlug, u.slug)}>{u.name}</a><span className="cell-note">{u.state}, {OWNERSHIP[u.ownership] ?? u.ownership}</span></> },
        { key: 'since', header: 'Since 2019', align: 'right', render: (u) => pctLabel(u.priceSince2019) },
        { key: 'price', header: 'Price a kWh', align: 'right', render: (u) => cents(u.price12) },
      ]} />}</ShowMore> },
      { label: 'Download', content: <><p className="download-intro">Every series on this site, including monthly revenue, sales and customers for each utility.</p><AllData common={common} /></> },
    ]}
    footer={<p className="chart-note">Source: <a href="https://www.eia.gov/electricity/data/eia861m/" target="_blank" rel="noreferrer">EIA-861M</a> monthly utility sales and revenue; US average from <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA Electric Power Monthly</a>. In states with retail choice, the price for homes that buy their power from the utility.</p>}
  />;
}
// Europe for comparison, one card per product or one with a product select. Each row is the change in a country's
// price since its 2019 average; the US is the dashed line, measured over the same half year (electricity, gas) or the
// same four weeks (petrol, diesel). Prices stay in each currency and unit, not converted.
const EUROPE_PRODUCTS = {
  electricity: { label: 'Electricity', noun: 'home electricity', unitEU: 'a kWh', unitUS: 'a kWh', usPrice: (v) => cents(v), euPrice: (v) => `€${v.toFixed(2)}`, source: <><a href="https://ec.europa.eu/eurostat/databrowser/view/nrg_pc_204/default/table" target="_blank" rel="noreferrer">Eurostat</a> household electricity prices, all taxes included, 2,500 to 4,999 kWh a year; US from <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA Electric Power Monthly</a></> },
  gas: { label: 'Natural gas', noun: 'home natural gas', unitEU: 'a kWh', unitUS: 'a thousand cubic feet', usPrice: (v) => money(v), euPrice: (v) => `€${v.toFixed(3)}`, source: <><a href="https://ec.europa.eu/eurostat/databrowser/view/nrg_pc_202/default/table" target="_blank" rel="noreferrer">Eurostat</a> household gas prices, all taxes included, 20 to 199 GJ a year; US residential price from <a href="https://www.eia.gov/naturalgas/monthly/" target="_blank" rel="noreferrer">EIA Natural Gas Monthly</a></> },
  gasoline: { label: 'Petrol', noun: 'pump petrol', unitEU: 'a litre', unitUS: 'a gallon', usPrice: (v) => money(v), euPrice: (v) => `€${v.toFixed(2)}`, source: <>European Commission <a href="https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" target="_blank" rel="noreferrer">Weekly Oil Bulletin</a>, Euro-super 95 with taxes; US regular gasoline from <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">EIA</a>. Euro-super 95 is a grade above US regular</> },
  diesel: { label: 'Diesel', noun: 'pump diesel', unitEU: 'a litre', unitUS: 'a gallon', usPrice: (v) => money(v), euPrice: (v) => `€${v.toFixed(2)}`, source: <>European Commission <a href="https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" target="_blank" rel="noreferrer">Weekly Oil Bulletin</a>, automotive diesel with taxes; US on-highway diesel from <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">EIA</a></> },
};
const periodLabel = (p) => (p.kind === 'half' ? halfLabel(p.from) : `Average of the 4 weeks from ${dateLabel(p.from)} to ${dateLabel(p.to)}`);
const countryUrl = (c) => europeUrl(c.code === 'EU27_2020' ? null : slugify(c.name));
function EuropeCard({ europe, product: fixed, common, id = 'europe-title' }) {
  const available = Object.keys(EUROPE_PRODUCTS).filter((k) => (fixed ? k === fixed : europe[k]));
  const [product, setProduct] = useState(available[0]);
  const data = fixed ? europe : europe[product];
  const spec = EUROPE_PRODUCTS[product];
  if (!data || !spec) return null;
  const rows = [...data.countries].sort((a, b) => b.since2019 - a.since2019);
  const tableRows = [{ code: 'US', name: 'United States', since2019: data.us.since2019, price: `${spec.usPrice(data.us.price)} ${spec.unitUS}` }, ...rows.map((c) => ({ ...c, price: `${spec.euPrice(c.price)} ${spec.unitEU}` }))];
  const picker = !fixed && available.length > 1 && <div className="chart-filters"><FilterSelect label="Energy" value={product} options={available.map((k) => [k, EUROPE_PRODUCTS[k].label])} onChange={setProduct} /></div>;
  return <ChartCard
    id={id} title={fixed ? 'How the US compares with Europe' : 'Price change since 2019, US and Europe'}
    description={`Change in the price of ${spec.noun} since 2019 in the EU and its members, against the US over the same period.`}
    date={periodLabel(data.period)}
    tabs={[
      { label: 'Chart', content: <>{picker}<ShowMore total={rows.length} initial={15} noun="countries">{(n) => <ValueRanking rows={rows.slice(0, n).map((c) => ({ name: c.name, value: c.since2019, href: countryUrl(c) }))} average={data.us.since2019} averageLabel="United States" format={pctLabel} />}</ShowMore></> },
      { label: 'Tabular data', short: 'Tabular', content: <>{picker}<DataTable rows={tableRows} rowKey={(r) => r.code} columns={[
        { key: 'name', header: 'Country', render: (r) => (r.code === 'US' ? r.name : <a className="cell-link" href={countryUrl(r)}>{r.name}</a>) },
        { key: 'since2019', header: 'Since 2019', align: 'right', render: (r) => pctLabel(r.since2019) },
        { key: 'price', header: 'Price', align: 'right', render: (r) => r.price },
      ]} /></> },
      { label: 'Download', content: <><p className="download-intro">Every series on this site, including the European prices.</p><AllData common={common} /></> },
    ]}
    footer={<p className="chart-note">Source: {spec.source}. Europe in euros, the US in dollars. Not adjusted for inflation.</p>}
  />;
}
function UtilitiesTable({ title, hint, utilities, stateSlug, showState = false }) {
  const [sort, setSort] = useState({ key: showState ? 'price12' : 'customers', dir: 'desc' });
  const value = (r, k) => (k === 'name' ? r.name : r[k] ?? -Infinity);
  const rows = [...utilities].sort((a, b) => { const av = value(a, sort.key), bv = value(b, sort.key); return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
  const columns = [
    { key: 'name', header: 'Utility', sortable: true, render: (r) => <><a className="cell-link" href={utilityUrl(stateSlug ?? r.stateSlug, r.slug)}>{r.name}</a><span className="cell-note">{showState ? `${r.state}, ` : ''}{OWNERSHIP[r.ownership] ?? r.ownership}</span></> },
    { key: 'price12', header: 'Price a kWh', align: 'right', sortable: true, render: (r) => <>{cents(r.price12)}{r.missing?.length > 0 && <span className="cell-note">{12 - r.missing.length} of 12 months</span>}</> },
    { key: 'price12Change', header: 'Past year', align: 'right', sortable: true, render: (r) => <Change value={r.price12Change} /> },
    { key: 'bill12', header: 'Monthly bill', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => money(r.bill12, 0) },
    { key: 'customers', header: 'Homes', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => number(r.customers) },
  ];
  return <Section title={title} hint={hint}>
    <DataTable plain rows={rows} columns={columns} rowKey={(r) => r.code} sort={sort} onSort={(key) => setSort((x) => ({ key, dir: x.key === key && x.dir === 'desc' ? 'asc' : 'desc' }))} />
  </Section>;
}
// A share below this means most homes in the state buy from someone the table cannot list, and the page says so.
const CHOICE_COVERAGE = 0.6;
function coverageNote(coverage, stateName) {
  if (coverage == null) return '';
  const share = `${Math.round(coverage * 100)}%`;
  return coverage < CHOICE_COVERAGE
    ? `These utilities serve ${share} of homes in ${stateName}. Most of the rest buy power from a retail supplier or a town program, which EIA does not list by name.`
    : `These utilities serve ${share} of homes in ${stateName}; smaller utilities serve the rest.`;
}
const STATE_RANGES = [['1825', '5 years'], ['3650', '10 years'], ['all', 'All']];
// A place against its reference (a state against the US, a utility against its state), measure by measure: the
// twelve-month figures the headlines use, and the latest month beside them, because other sites quote the latest
// month and a reader comparing the two should see both.
function VersusTable({ left, right, rows }) {
  const columns = [
    { key: 'label', header: '', render: (r) => r.label },
    { key: 'left', header: left, align: 'right', render: (r) => r.left },
    { key: 'right', header: right, align: 'right', render: (r) => r.right },
  ];
  return <Section title={`${left} vs ${right === 'US' ? 'the US' : right}`}>
    <DataTable rows={rows.filter(Boolean)} columns={columns} rowKey={(r) => r.label} plain />
  </Section>;
}
const changeOrDash = (v) => (v == null ? '–' : <Change value={v} />);
function HistoryCard({ id, title, description, end, state, stateName, us, format, axis, yTitle, columns, file, common, note, compareLabel = 'US average', downloadText }) {
  const [range, setRange] = useState('1825');
  const from = range === 'all' ? null : addDays(end, -Number(range));
  const rows = [...state].filter(([d]) => !from || d >= from).reverse();
  return <ChartCard
    id={id} title={title} description={description} date={`Up to and including ${monthLabel(end)}`}
    tabs={[
      { label: 'Chart', content: <>
        <div className="chart-filters"><FilterSelect value={range} options={STATE_RANGES} onChange={setRange} /></div>
        <LineChart series={[{ label: compareLabel, points: us, compare: true }, { label: stateName, points: state }]} from={from} to={end} format={format} axis={axis} yTitle={yTitle} monthly gapDays={45} label={`${title}, ${stateName}, with the ${compareLabel}.`} />
      </> },
      { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={rows.length} initial={24} step={60} noun="months">{(n) => <DataTable rows={rows.slice(0, n)} columns={[{ key: 'd', header: 'Month', render: (r) => monthLabel(r[0]) }, { key: 'v', header: columns, align: 'right', render: (r) => format(r[1]) }]} rowKey={(r) => r[0]} />}</ShowMore> },
      { label: 'Download', content: <><p className="download-intro">{downloadText ?? `Monthly price, bill, use and natural gas price for ${stateName}, as a CSV file.`}</p>{file ? <Download file={file} common={common} /> : <AllData common={common} />}</> },
    ]}
    footer={<p className="chart-note">{note}</p>}
  />;
}
function State({ page }) {
  const { state: s, us, common, history, usHistory } = page;
  const source = <>Source: <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA Electric Power Monthly</a>.</>;
  const file = `electricity-${s.slug}.csv`;
  return <>
    <div className="hero detail-hero"><div><h1 className="dk-h1">Electricity prices in {s.name}</h1><p className="lede">{electricitySentence(s.name, s)}</p></div></div>
    <PageMenus><PageMenu label="State" value={s.slug} options={[{ value: '', label: 'US average' }, ...STATES]} onChange={(v) => openPage(v ? stateUrl(v) : `${BASE}/electricity`)} /></PageMenus>
    <KeyFigures
      heading={`12 months to ${monthLabel(s.month)}`} context={`US average: ${cents(us.price12)} a kWh, ${money(us.bill12, 0)} a month.`}
      items={[
        { label: 'Average price', value: `${cents(s.price12)} a kWh`, note: <><ChangeTag value={s.price12Change} size="small" /> on a year ago</> },
        { label: 'Average bill', value: `${money(s.bill12, 0)} a month`, note: <><ChangeTag value={s.bill12Change} size="small" /> on a year ago</> },
        { label: 'Average use', value: `${number(s.use12)} kWh`, note: `A month. US ${number(us.use12)} kWh` },
        { label: 'Price rank', value: `${page.rankPrice} of ${page.stateCount}`, note: '1 is the most expensive' },
      ]}
    />
    <HistoryCard id="price-title" title="Electricity price" description="Average residential price a kilowatt-hour, by month." end={s.month} state={history.price} stateName={s.name} us={usHistory.price} format={(v) => `${v.toFixed(2)}¢`} axis={(v) => `${v}¢`} yTitle="Cents a kWh" columns="Cents a kWh" file={file} common={common} note={<>{source} Revenue over kilowatt-hours sold, including fixed charges.</>} />
    <HistoryCard id="bill-title" title="Average monthly bill" description="What an average home pays a month. Bills peak in summer and winter." end={s.month} state={history.bill} stateName={s.name} us={usHistory.bill} format={(v) => money(v, 0)} yTitle="Dollars a month" columns="Bill" file={file} common={common} note={<>{source} EIA's own method for its average bill table.</>} />
    {history.gas.length > 0 && <HistoryCard id="gas-title" title="Natural gas price" description="Average residential price a thousand cubic feet, by month. Summer prices are high because fixed charges are spread over little gas." end={history.gas.at(-1)[0]} state={history.gas} stateName={s.name} us={usHistory.gas} format={(v) => money(v)} yTitle="Dollars a Mcf" columns="Price a Mcf" file={file} common={common} note={<>Source: <a href="https://www.eia.gov/naturalgas/monthly/" target="_blank" rel="noreferrer">EIA Natural Gas Monthly</a>.</>} />}
    <VersusTable left={s.name} right="US" rows={[
      { label: `Average price, 12 months to ${monthLabel(s.month)}`, left: cents(s.price12), right: cents(us.price12) },
      { label: `Price in ${monthLabel(s.month)}`, left: cents(s.price?.value), right: cents(us.price?.value) },
      { label: 'Average monthly bill, 12 months', left: money(s.bill12, 0), right: money(us.bill12, 0) },
      { label: `Bill in ${monthLabel(s.month)}`, left: money(history.bill.at(-1)?.[1], 0), right: money(usHistory.bill.at(-1)?.[1], 0) },
      { label: 'Average monthly use', left: `${number(s.use12)} kWh`, right: `${number(us.use12)} kWh` },
      { label: 'Price change, past year', left: changeOrDash(s.price12Change), right: changeOrDash(us.price12Change) },
      { label: 'Price change since 2019', left: changeOrDash(s.priceSince2019), right: changeOrDash(us.priceSince2019) },
    ]} />
    {page.utilities?.length > 0 && <UtilitiesTable title={`Utilities in ${s.name}`} hint={`Past 12 months, utilities with 10,000 homes or more. ${coverageNote(page.coverage, s.name)}`} utilities={page.utilities} stateSlug={s.slug} />}
    {page.rateCases?.length > 0 && <><RateCaseTables cases={page.rateCases} where={` in ${s.name}`} /><p className="chart-note related-link"><a href={`${BASE}/rate-cases`}>Rate cases in other states</a></p></>}
    {page.heating.length > 0 && <p className="dk-hint">Heating fuels in {s.name}: {page.heating.map((f, i) => <React.Fragment key={f.slug}>{i ? ', ' : ''}<a href={`${fuelUrl(f.slug)}/${f.area}`}>{f.name.toLowerCase()}</a></React.Fragment>)}.</p>}
  </>;
}

function Utility({ page }) {
  const { utility: u, state: st, common, history, stateHistory } = page;
  const file = `utility-${st.slug}-${u.slug}.csv`;
  const source = <>Source: <a href="https://www.eia.gov/electricity/data/eia861m/" target="_blank" rel="noreferrer">EIA-861M monthly utility survey</a>.</>;
  const choice = page.coverage != null && page.coverage < CHOICE_COVERAGE;
  return <>
    <div className="hero detail-hero"><div><h1 className="dk-h1">{u.name} electricity rates</h1><p className="lede">{utilitySentence(u)}</p></div></div>
    <KeyFigures
      heading={`12 months to ${monthLabel(u.month)}`} context={<>{OWNERSHIP[u.ownership] ?? u.ownership} utility, {number(u.customers)} homes. {missingNote(u) && `${missingNote(u)} `}<a href={stateUrl(st.slug)}>{st.name} average</a>: {cents(st.price12)} a kWh, {money(st.bill12, 0)} a month.</>}
      items={[
        { label: 'Average price', value: u.price12 != null ? `${cents(u.price12)} a kWh` : '–', note: u.price12Change != null ? <><ChangeTag value={u.price12Change} size="small" /> on a year ago</> : 'No year to compare' },
        { label: 'Average bill', value: u.bill12 != null ? `${money(u.bill12, 0)} a month` : '–', note: u.bill12Change != null ? <><ChangeTag value={u.bill12Change} size="small" /> on a year ago</> : 'No year to compare' },
        { label: 'Average use', value: u.use12 != null ? `${number(u.use12)} kWh` : '–', note: `A month. ${st.name} ${number(st.use12)} kWh` },
        page.rank && { label: `Price rank in ${st.name}`, value: `${page.rank} of ${page.utilityCount}`, note: '1 is the most expensive' },
      ]}
    />
    {choice && <p className="dk-inset">Many homes in {st.name} buy power from a retail supplier. These figures cover {u.name}'s own customers, who buy delivery and power from it.</p>}
    <HistoryCard id="price-title" title="Electricity price" description="Average residential price a kilowatt-hour, by month." end={u.month} state={history.price} stateName={u.name} us={stateHistory.price} compareLabel={`${st.name} average`} format={(v) => `${v.toFixed(2)}¢`} axis={(v) => `${v}¢`} yTitle="Cents a kWh" columns="Cents a kWh" file={file} common={common} note={<>{source} Revenue over kilowatt-hours sold, including fixed charges.</>} downloadText={`Monthly residential revenue, sales and customers for ${u.name} in ${st.name}, as a CSV file.`} />
    <HistoryCard id="bill-title" title="Average monthly bill" description="What an average home pays a month." end={u.month} state={history.bill} stateName={u.name} us={stateHistory.bill} compareLabel={`${st.name} average`} format={(v) => money(v, 0)} yTitle="Dollars a month" columns="Bill" file={file} common={common} note={source} downloadText={`Monthly residential revenue, sales and customers for ${u.name} in ${st.name}, as a CSV file.`} />
    <VersusTable left={u.name} right={st.name} rows={[
      { label: `Average price, 12 months to ${monthLabel(u.month)}`, left: cents(u.price12), right: cents(st.price12) },
      { label: `Price in ${monthLabel(u.month)}`, left: cents(history.price.at(-1)?.[1]), right: cents(stateHistory.price.at(-1)?.[1]) },
      { label: 'Average monthly bill, 12 months', left: money(u.bill12, 0), right: money(st.bill12, 0) },
      { label: `Bill in ${monthLabel(u.month)}`, left: money(history.bill.at(-1)?.[1], 0), right: money(stateHistory.bill.at(-1)?.[1], 0) },
      { label: 'Average monthly use', left: u.use12 != null ? `${number(u.use12)} kWh` : '–', right: `${number(st.use12)} kWh` },
      { label: 'Price change, past year', left: changeOrDash(u.price12Change), right: changeOrDash(st.price12Change) },
      { label: 'Price change since 2019', left: changeOrDash(u.priceSince2019), right: changeOrDash(st.priceSince2019) },
    ]} />
  </>;
}
// ── Rate cases
const SERVICE = { electric: 'Electricity', gas: 'Gas', steam: 'Steam' };
const STATUS = { pending: 'Open', decided: 'Decided', settled: 'Settled', withdrawn: 'Withdrawn' };
const millions = (v) => (v >= 1000 ? `$${Number((v / 1000).toFixed(2))} billion` : `$${v >= 10 ? Math.round(v) : Number(v.toFixed(1))} million`);
const asked = (c) => [c.requested != null && millions(c.requested), c.requestedPct != null && `${Number(c.requestedPct.toFixed(1))}%`].filter(Boolean).join(', ') || '–';
function CaseTable({ cases, open, showState }) {
  const columns = [
    { key: 'utility', header: 'Utility', render: (c) => <>{c.url ? <a className="cell-link" href={c.url} target="_blank" rel="noreferrer">{c.utility}</a> : c.utility}<span className="cell-note">{showState ? `${c.state}, ` : ''}{SERVICE[c.service].toLowerCase()}, {c.caseId}</span></> },
    open
      ? { key: 'filed', header: 'Filed', hideBelow: 'sm', render: (c) => (c.filed ? dateLabel(c.filed) : '–') }
      : { key: 'decided', header: 'Decided', render: (c) => (c.decided ? dateLabel(c.decided) : '–') },
    { key: 'asked', header: 'Asked for', align: 'right', render: asked },
    open
      ? { key: 'expected', header: 'Decision due', hideBelow: 'sm', render: (c) => c.expected ?? '–' }
      : { key: 'approved', header: 'Approved', align: 'right', render: (c) => (c.approved != null ? millions(c.approved) : '–') },
  ];
  return <DataTable plain rows={cases} columns={columns} rowKey={(c) => `${c.state}-${c.caseId}-${c.service}`} empty="No cases." />;
}
function RateCaseTables({ cases, showState, where = '' }) {
  const open = cases.filter((c) => c.status === 'pending');
  const done = cases.filter((c) => c.status === 'decided' || c.status === 'settled');
  return <>
    {open.length > 0 && <Section title={`Open rate cases${where}`} hint="Increases a utility has asked for, as filed. The regulator usually approves less."><CaseTable cases={open} open showState={showState} /></Section>}
    {done.length > 0 && <Section title={`Rate cases decided${where}, past two years`} hint="Approved is the first year's increase, where the regulator states it."><CaseTable cases={done} showState={showState} /></Section>}
  </>;
}
function RateCases({ page }) {
  const initial = typeof window === 'undefined' ? 'all' : new URLSearchParams(window.location.search).get('state') ?? 'all';
  const [state, setState] = useState(page.states.some((s) => s.code === initial) ? initial : 'all');
  const [service, setService] = useState('all');
  const pick = (v) => { setState(v); try { const u = new URL(window.location.href); v === 'all' ? u.searchParams.delete('state') : u.searchParams.set('state', v); window.history.replaceState(null, '', u); } catch {} };
  const cases = page.cases.filter((c) => (state === 'all' || c.state === state) && (service === 'all' || c.service === service));
  const open = page.cases.filter((c) => c.status === 'pending');
  const biggest = [...open].filter((c) => c.requested != null).sort((a, b) => b.requested - a.requested)[0];
  return <>
    <div className="title-block"><h1 className="dk-h1">Utility rate cases</h1><p className="lede">Utilities need a state regulator's approval to raise rates. Open cases and recent decisions, from each regulator's own pages.</p></div>
    <KeyFigures
      heading="Cases tracked"
      items={[
        { label: 'Open cases', value: number(open.length), note: `In ${page.states.length} states` },
        biggest && { label: 'Largest open request', value: millions(biggest.requested), note: `${/\(([^)]+)\)$/.exec(biggest.utility)?.[1] ?? biggest.utility}, ${biggest.state}`, title: biggest.utility },
        { label: 'Decided', value: number(page.cases.length - open.length), note: 'In the past two years' },
      ]}
    />
    <div className="chart-filters case-filters">
      <FilterSelect label="State" value={state} options={[['all', 'All states'], ...page.states.map((s) => [s.code, s.name])]} onChange={pick} />
      <FilterSelect label="Service" value={service} options={[['all', 'Electricity and gas'], ['electric', 'Electricity'], ['gas', 'Gas']]} onChange={setService} />
    </div>
    <RateCaseTables cases={cases} showState={state === 'all'} />
    {cases.length === 0 && <p className="dk-hint">No cases match these filters.</p>}
    <p className="chart-note">Source: state utility commissions, collected with Kadoa. A figure is shown only where the commission's page prints it, and a decided case without a date or figure is left out. <a href={`${dataPath(page.common)}/downloads/rate-cases.csv`} download>Download CSV</a></p>
  </>;
}

function About() {
  return <AboutPage
    dataset="energy-prices"
    lede="Fuel, electricity and gas prices in the US by state and utility, and in Europe by country, with US utility rate cases."
    steps={[
      { title: 'Monitor', text: 'Kadoa checks EIA, BLS and state agencies for new figures every week.' },
      { title: 'Extract', text: 'It reads government data files and state web pages and pulls out each price and rate case.' },
      { title: 'Clean', text: 'Missing values stay blank, and implausible ones are rejected.' },
      { title: 'Publish', text: 'New figures go live on the site and in the CSV downloads.' },
    ]}
    sources={[
      { name: 'US Energy Information Administration (EIA)', href: 'https://www.eia.gov/', what: 'Fuel prices, and electricity and gas prices by state and utility' },
      { name: 'US Bureau of Labor Statistics (BLS)', href: 'https://www.bls.gov/cpi/', what: 'Average prices and the Consumer Price Index' },
      { name: 'State utility commissions', href: `${BASE}/rate-cases`, what: 'Rate cases, linked case by case' },
      { name: 'State energy offices', href: `${BASE}/fuel/heating-oil`, what: 'Heating oil and propane surveys in CT, ME, MA and NY' },
      { name: 'Eurostat', href: 'https://ec.europa.eu/eurostat/databrowser/view/nrg_pc_204/default/table', what: 'European household electricity and gas prices' },
      { name: 'EU Weekly Oil Bulletin', href: 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en', what: 'European petrol, diesel and heating oil prices' },
      { name: 'US Census Bureau', href: 'https://www.census.gov/foreign-trade/index.html', what: 'US exports by product, for the gold exports insight' },
      { name: 'Ember', href: 'https://ember-energy.org/data/european-wholesale-electricity-price-data', what: 'European wholesale electricity prices and generation by source, CC BY 4.0' },
      { name: 'Bundesnetzagentur | SMARD.de', href: 'https://www.smard.de/en', what: 'Wholesale electricity prices in Germany and Austria, CC BY 4.0' },
    ]}
    methods={METHODS}
    corrections={<>Found an error? <a href={`${REPO}/issues`}>Open an issue on GitHub</a>.</>}
  />;
}

// The state tile map on its own page, so a link to it (HN, Reddit, a newsletter) gets its own title and preview card.
function ElectricityMap({ page }) {
  return <>
    <div className="title-block"><h1 className="dk-h1">Home electricity prices by state since 2019</h1><p className="lede">Change in the average home price per kilowatt-hour, 12 months to {monthLabel(page.us.month)} against 2019. The US average rose {Math.round(page.us.priceSince2019)}%, against {Math.round(page.electricityCpi.change)}% inflation.</p></div>
    <section className="chart-panel-card map-page" aria-label="Map of electricity prices by state">
      <StateExplorer states={page.states} usTrend={page.us.trend} cpiTrend={page.electricityCpiTrend} href={stateUrl} />
    </section>
  </>;
}

// ── Insights: a news list, and one page per analysis.
function InsightsIndex({ page }) {
  return <>
    <div className="title-block"><h1 className="dk-h1">Insights</h1><p className="lede">How energy is produced, priced and used, in the US and worldwide.</p></div>
    <ul className="insight-list">{page.insights.map((i) => <li key={i.slug}><h2 className="insight-list__title"><a href={i.href ?? `${BASE}/insights/${i.slug}`}>{i.title}</a></h2><p className="insight-list__summary">{i.summary}</p><p className="insight-list__date">{longDate(i.published)}</p></li>)}</ul>
  </>;
}
// Gold against the biggest US exports since 2020. Values are Census millions of dollars.
const billions = (v) => `$${(v / 1000).toFixed(1)}B`;
// Aircraft engines are context, in a dark grey that stays apart from the blue, orange and turquoise for colour-blind readers (7.1:1 on white).
const AIRCRAFT = '#55595c';
const GOLD_NAMES = { nonmonetary_gold: 'Gold', crude_oil: 'Crude oil', pharmaceutical_preparations: 'Pharmaceuticals' };
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
// Consecutive months read as one stretch: "October and November 2025 and January to March 2026".
function monthRuns(months) {
  const runs = [];
  for (const m of months) {
    const last = runs.at(-1)?.at(-1);
    if (last && addMonths(`${last}-01`, 1).slice(0, 7) === m && last.slice(0, 4) === m.slice(0, 4)) runs.at(-1).push(m);
    else runs.push([m]);
  }
  const name = (m) => monthLabel(`${m}-01`).split(' ')[0];
  return listOf(runs.map((r) => (r.length === 1 ? monthLabel(`${r[0]}-01`) : `${name(r[0])} ${r.length === 2 ? 'and' : 'to'} ${name(r.at(-1))} ${r[0].slice(0, 4)}`)));
}
function GoldExportsInsight({ page }) {
  const g = page.gold, l = g.latest;
  const month = (m) => monthLabel(`${m}-01`);
  const rows = [...g.rows].reverse();
  const topName = (r) => GOLD_NAMES[r.top] ?? r.topLabel;
  const columns = [
    { key: 'month', header: 'Month', render: (r) => month(r.month) },
    { key: 'gold', header: 'Gold', align: 'right', render: (r) => billions(r.gold) },
    { key: 'crude', header: 'Crude oil', align: 'right', render: (r) => billions(r.crude) },
    { key: 'pharma', header: 'Pharmaceuticals', align: 'right', hideBelow: 'sm', render: (r) => billions(r.pharma) },
    { key: 'engines', header: 'Aircraft engines', align: 'right', hideBelow: 'sm', render: (r) => (r.engines == null ? '–' : billions(r.engines)) },
    { key: 'top', header: 'Top export', hideBelow: 'sm', render: topName },
  ];
  const line = (key) => g.rows.map((r) => [`${r.month}-01`, r[key]]);
  // The 12-month totals carry the headline; single months are the second view, since gold leads one month and is
  // fifth the next.
  // Data published before the 12-month totals existed has none: the page then shows the monthly chart alone.
  const t = g.totals?.at(-1);
  const total = (key) => g.totals.map((r) => [`${r.month}-01`, r[key]]);
  // One line: the chart shows the rest, and About the data explains it.
  const lede = t && g.leadSince
    ? 'Over the last 12 months, gold took the lead from crude oil and pharmaceuticals.'
    : g.led.length ? `Gold was the largest US export in ${monthRuns(g.led)}, ahead of crude oil and pharmaceuticals.` : '';
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">{lede}</p></div>
    <ChartCard
      id="gold-title"
      title="Gold against the biggest US exports"
      tabs={[
        t && { label: '12-month total', short: '12 months', content: <LineChart series={[{ label: 'Gold', points: total('gold'), colour: SERIES_COLOURS[1] }, { label: 'Crude oil', points: total('crude'), colour: SERIES_COLOURS[0] }, { label: 'Pharmaceuticals', points: total('pharma'), colour: SERIES_COLOURS[2] }, { label: 'Aircraft engines', points: total('engines'), colour: AIRCRAFT }]} format={billions} axis={(v) => `$${v / 1000}B`} yTitle="Exports over the previous 12 months" monthly gapDays={45} label={`US exports in the 12 months to ${month(t.month)}: gold ${billions(t.gold)}, crude oil ${billions(t.crude)}, pharmaceuticals ${billions(t.pharma)}, aircraft engines ${billions(t.engines)}.`} /> },
        { label: 'Monthly', content: <LineChart series={[{ label: 'Gold', points: line('gold'), colour: SERIES_COLOURS[1] }, { label: 'Crude oil', points: line('crude'), colour: SERIES_COLOURS[0] }, { label: 'Pharmaceuticals', points: line('pharma'), colour: SERIES_COLOURS[2] }, { label: 'Aircraft engines', points: line('engines'), colour: AIRCRAFT }]} format={billions} axis={(v) => `$${v / 1000}B`} yTitle="Exports a month" monthly gapDays={45} label={`US exports in ${month(l.month)}: gold ${billions(l.gold)}, crude oil ${billions(l.crude)}, pharmaceuticals ${billions(l.pharma)}, aircraft engines ${billions(l.engines)}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={rows.length} initial={24} step={120} noun="months">{(n) => <DataTable rows={rows.slice(0, n)} columns={columns} rowKey={(r) => r.month} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">Every month since {month(g.rows[0].month)}: gold, crude oil, pharmaceutical and aircraft engine exports and the top export category, in millions of dollars, as a CSV file.</p><Download file="gold-top-export.csv" common={page.common} /></> },
      ].filter(Boolean)}
      footer={<p className="chart-note">Source: <a href="https://www.census.gov/foreign-trade/Press-Release/current_press_release/index.html" target="_blank" rel="noreferrer">US Census Bureau</a> exports by end-use category, seasonally adjusted.</p>}
    />
    {/* Background for readers who ask what is being counted. The figures here are fixed to the years they name. */}
    <AboutData>
      <li>These are dollars, not tonnes. The gold price roughly doubled from early 2024 to late 2025, so part of the rise is price.</li>
      <li>Census counts gold traded as a commodity: bars, doré and scrap. Central bank reserves are left out, so countries moving their reserves out of the US don&apos;t show up here.</li>
      <li>Most of it goes to Switzerland, home of the biggest refineries: $47.9B of the $86.9B exported in 2025. The UK, home of the London bullion market, took $19.6B.</li>
      <li>Some of it is gold going back out. Traders rushed about $78B of gold into the US in early 2025, ahead of possible tariffs. From April 2025 to June 2026, exports beat imports by about $115B (<a href="https://www.bea.gov/data/intl-trade-investment/international-transactions" target="_blank" rel="noreferrer">BEA</a>).</li>
      <li>Central bank demand may play a part. Foreign central banks now hold more gold than US Treasuries. Trade data doesn&apos;t show who ends up with it.</li>
    </AboutData>
  </>;
}
// Where the EU's crude oil and gas come from: each supplier's share of imports from outside the EU over 12 months,
// from Eurostat. One colour per country on both charts, so Russia, the US and Norway read the same in each.
const IMPORT_COLOURS = { RU: SERIES_COLOURS[1], US: SERIES_COLOURS[0], NO: SERIES_COLOURS[2], KZ: AIRCRAFT, DZ: AIRCRAFT };
const IMPORT_NAMES = { RU: 'Russia', US: 'United States', NO: 'Norway', KZ: 'Kazakhstan', DZ: 'Algeria' };
const share = (v) => (v == null ? '–' : `${v < 10 ? v.toFixed(1) : Math.round(v)}%`);
function ImportShares({ product, codes, what, names = {} }) {
  const month = (m) => monthLabel(`${m}-01`);
  const name = (c) => names[c] ?? IMPORT_NAMES[c];
  const last = product.rows.at(-1);
  return <LineChart
    series={codes.map((c) => ({ label: name(c), points: product.rows.map((r) => [`${r.month}-01`, r.share[c]]), colour: IMPORT_COLOURS[c] }))}
    format={share} axis={(v) => `${v}%`} yTitle="Share over the last 12 months" monthly gapDays={45}
    label={`Share of EU ${what} imports from outside the EU in the 12 months to ${month(last.month)}: ${codes.map((c) => `${name(c)} ${share(last.share[c])}`).join(', ')}.`}
  />;
}
// Short forms of long supplier names, so each bar's label fits on one line.
const SUPPLIER_NAMES = { CD: 'DR Congo' };
// Gas suppliers that produce little or none of what they send on: the pipeline each sits on and whose gas it carries.
const GAS_TRANSIT = {
  AL: 'Albania passes on Azerbaijani gas through the TAP pipeline',
  TR: 'Türkiye passes on Russian and Azerbaijani gas',
  RS: 'Serbia passes on mostly Russian gas through TurkStream',
  CH: 'Switzerland passes on gas between EU members',
};
// Every supplier's share of imports from outside the EU over the latest 12 months, as horizontal bars, largest first,
// with what Eurostat does not attribute to a country last, so the bars add up to 100%. The line chart's suppliers keep
// their colours. A country that only passes gas on is marked † and explained under the bars, since Eurostat names the
// country gas entered the EU from, not where it was produced; that keeps every row one line high.
function SupplierBars({ product, codes, names = {}, notes = {} }) {
  const rows = product.suppliers.map((t) => ({ ...t, name: t.code === 'unnamed' ? 'Not attributed to a country' : (names[t.code] ?? IMPORT_NAMES[t.code] ?? SUPPLIER_NAMES[t.code] ?? product.names[t.code] ?? t.code) + (notes[t.code] ? '†' : '') }));
  const ordered = [...rows.filter((r) => r.code !== 'unnamed'), ...rows.filter((r) => r.code === 'unnamed')];
  const max = Math.max(...rows.map((r) => r.share));
  const pct = (v) => (v < 0.1 ? '<0.1%' : share(v));
  return (
    <div role="img" aria-label={ordered.map((r) => `${r.name} ${pct(r.share)}`).join(', ')}>
      <ShowMore total={ordered.length} initial={20} step={100} noun="suppliers">{(n) => ordered.slice(0, n).map((r) => (
        <div key={r.code} aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'minmax(7.5em, 13em) 1fr', alignItems: 'center', gap: 12, margin: r.code === 'unnamed' ? '12px 0 6px' : '0 0 6px' }}>
          <span style={{ fontWeight: codes.includes(r.code) ? 700 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ display: 'inline-block', height: 18, width: `${(r.share / max) * 85}%`, minWidth: 1, background: codes.includes(r.code) ? IMPORT_COLOURS[r.code] : '#b1b4b6' }} />
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{pct(r.share)}</span>
          </span>
        </div>
      ))}</ShowMore>
      {Object.keys(notes).length > 0 && <p aria-hidden="true" style={{ margin: '12px 0 0', fontSize: 16, color: '#505a5f' }}>† Transit, not production. {Object.values(notes).join('. ')}.</p>}
    </div>
  );
}
function EuImportsInsight({ page }) {
  const { crude, gas } = page.imports;
  const month = (m) => monthLabel(`${m}-01`);
  const at = (p, m) => p.rows.find((r) => r.month === m)?.share;
  const c21 = at(crude, '2021-12'), cNow = crude.rows.at(-1).share, g21 = at(gas, '2021-12'), gNow = gas.rows.at(-1).share;
  const table = (p, codes, unit) => {
    const rows = [...p.rows].reverse().filter((r) => r.share[codes[0]] != null);
    const columns = [
      { key: 'month', header: '12 months to', render: (r) => month(r.month) },
      ...codes.map((c, i) => ({ key: c, header: IMPORT_NAMES[c], align: 'right', hideBelow: i > 2 ? 'sm' : undefined, render: (r) => share(r.share[c]) })),
      { key: 'extra', header: `Month's imports, ${unit}`, align: 'right', hideBelow: 'sm', render: (r) => number(Math.round(r.extra)) },
    ];
    return <ShowMore total={rows.length} initial={24} step={120} noun="months">{(n) => <DataTable rows={rows.slice(0, n)} columns={columns} rowKey={(r) => r.month} />}</ShowMore>;
  };
  const source = (dataset) => <p className="chart-note">Source: <a href={`https://ec.europa.eu/eurostat/databrowser/view/${dataset}/default/table`} target="_blank" rel="noreferrer">Eurostat</a> imports by country of origin, CC BY 4.0.</p>;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Russia supplied {share(c21.RU)} of the crude oil the EU imported in 2021 and {share(cNow.RU)} in the 12 months to {month(crude.latest)}. The US and Norway now supply {share(cNow.US) === share(cNow.NO) ? `${share(cNow.US)} each` : `${share(cNow.US)} and ${share(cNow.NO)}`}.</p></div>
    <ChartCard
      id="eu-crude"
      title="Crude oil"
      tabs={[
        { label: 'Share by country', short: 'Share', content: <ImportShares product={crude} codes={['RU', 'US', 'NO', 'KZ']} what="crude oil" /> },
        { label: 'Tabular data', short: 'Tabular', content: table(crude, ['RU', 'US', 'NO', 'KZ'], 'kt') },
        { label: 'Download', content: <><p className="download-intro">Every month since {month(crude.rows[0].month)} for crude oil and {month(gas.rows[0].month)} for gas: imports from Russia, the US, Norway, Kazakhstan and Algeria, and all imports from outside the EU, in thousand tonnes (crude) and million cubic metres (gas), as a CSV file.</p><Download file="eu-oil-gas-imports.csv" common={page.common} /></> },
      ]}
      footer={source('nrg_ti_oilm')}
    />
    <ChartCard
      id="eu-crude-suppliers"
      title={`Crude oil suppliers, 12 months to ${month(crude.latest)}`}
      description={`Every supplier outside the EU; the shares add up to 100%. The four in the line chart were ${share(['RU', 'US', 'NO', 'KZ'].reduce((a, c) => a + cNow[c], 0))} together.`}
      tabs={[{ label: 'Share of imports', short: 'Share', content: <SupplierBars product={crude} codes={['RU', 'US', 'NO', 'KZ']} /> }]}
      footer={source('nrg_ti_oilm')}
    />
    <ChartCard
      id="eu-gas"
      title="Natural gas"
      description="Eurostat has no EU gas figures by country for 2019 and 2020, so the lines break until 12 months of data are back, in December 2021."
      tabs={[
        { label: 'Share by country', short: 'Share', content: <ImportShares product={gas} codes={['NO', 'RU', 'US', 'DZ']} what="gas" names={{ RU: 'Russia*', DZ: 'Algeria*' }} /> },
        { label: 'Tabular data', short: 'Tabular', content: table(gas, ['NO', 'RU', 'US', 'DZ'], 'mcm') },
      ]}
      footer={source('nrg_ti_gasm')}
    />
    <ChartCard
      id="eu-gas-suppliers"
      title={`Gas suppliers, 12 months to ${month(gas.latest)}`}
      description="Every supplier outside the EU; the shares add up to 100%."
      tabs={[{ label: 'Share of imports', short: 'Share', content: <SupplierBars product={gas} codes={['NO', 'RU', 'US', 'DZ']} names={{ RU: 'Russia*', DZ: 'Algeria*' }} notes={GAS_TRANSIT} /> }]}
      footer={source('nrg_ti_gasm')}
    />
    <AboutData>
      <li>Shares are of imports from outside the EU. Eurostat&apos;s EU total also counts gas passing between members, about a third of it, which is left out here.</li>
      <li>*Gas from Ukraine and Belarus is counted as Russian and gas from Tunisia as Algerian: Eurostat names the country a pipeline enters the EU from, and those three pass gas through. Turkey, at {share(gas.suppliers.find((t) => t.code === 'TR')?.share)}, passes both Russian and Azerbaijani gas and is left as reported.</li>
      <li>Crude is counted by weight, gas by volume, pipeline and LNG together. Russia&apos;s gas share went from {share(g21.RU)} in 2021 to {share(gNow.RU)} in the 12 months to {month(gas.latest)}; the US&apos;s, all of it LNG, from {share(g21.US)} to {share(gNow.US)}.</li>
      <li>The Russian crude still arriving goes by pipeline to Hungary and Slovakia, which the EU&apos;s 2022 embargo on Russian oil by sea left out.</li>
      <li>Most of Kazakhstan&apos;s crude reaches Europe through a Russian pipeline to the Black Sea. Eurostat counts it as Kazakh.</li>
      <li>Members don&apos;t name the origin of all their gas: {share(gNow.NSP)} in the latest 12 months. Eurostat has no EU figures by country for gas in 2019 and 2020, so the gas line breaks there. Crude starts in December 2013, after a gap in Eurostat&apos;s figures.</li>
    </AboutData>
  </>;
}
// The November 2026 CPI, written up when it came out: what energy did to inflation in the month, and since the war.
function EnergyInflationInsight({ page }) {
  const c = page.cpi, rows = c.rows, by = Object.fromEntries(rows.map((r) => [r.month, r])), nov = by['2026-11'];
  const pc = (v) => `${Math.abs(v).toFixed(1)}%`;
  const table = [...rows].reverse();
  const columns = [
    { key: 'month', header: 'Month', render: (r) => monthLabel(`${r.month}-01`) },
    { key: 'all', header: 'All prices', align: 'right', render: (r) => signed(r.all) },
    { key: 'less', header: 'Without energy', align: 'right', render: (r) => signed(r.less) },
    { key: 'energy', header: 'Energy', align: 'right', render: (r) => signed(r.energy) },
    { key: 'gasoline', header: 'Gasoline', align: 'right', render: (r) => signed(r.gasoline) },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1>
      <p className="lede">Consumer prices fell {pc(nov.all)} in November, the first fall since June. Gasoline did most of it, dropping {pc(nov.gasoline)} in a month. Without energy, prices rose {pc(nov.less)}, much as they have all year.</p>
    </div>
    <ChartCard
      id="energy-cpi-title"
      title="Monthly change in US consumer prices, 2026"
      description="All prices and prices without energy, seasonally adjusted."
      tabs={[
        { label: 'Chart', content: <EnergyCpi rows={rows} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={table} columns={columns} rowKey={(r) => r.month} /> },
        { label: 'Download', content: <><p className="download-intro">Monthly change in all prices, prices without energy, energy and gasoline, January to November 2026, as a CSV file.</p><Download file="energy-inflation-2026.csv" common={page.common} /></> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.bls.gov/cpi/" target="_blank" rel="noreferrer">BLS consumer price index</a>.</p>}
    />
    <p className="insight-after">Over the year to November, prices rose {c.year.all.toFixed(1)}%, or {c.year.less.toFixed(1)}% without energy. Pump prices kept falling into December: regular gas averaged {perGallon(c.pump.to[1])} a gallon in the week of {Number(c.pump.to[0].slice(8, 10))} December, down from {perGallon(c.pump.from[1])} in the first week of November.</p>
    <AboutData>
      <li>Prices are the BLS consumer price index for all urban consumers (CPI-U). Monthly changes are seasonally adjusted; the yearly ones are not.</li>
      <li>&quot;Without energy&quot; is the BLS index of all items less energy. Energy covers gasoline and other motor fuel, fuel oil, electricity and piped gas.</li>
      <li>Pump prices are EIA&apos;s weekly US averages for regular gas, including taxes. The full weekly history is on the <a href={`${BASE}/fuel/gasoline`}>gas prices</a> page.</li>
    </AboutData>
  </>;
}
function FuelWorkInsight({ page }) {
  const w = page.work, l = w.latest;
  const rows = [...w.rows].reverse();
  const columns = [
    { key: 'month', header: 'Month', render: (r) => monthLabel(`${r.month}-01`) },
    { key: 'dieselMinutes', header: 'Diesel, minutes', align: 'right', render: (r) => r.dieselMinutes.toFixed(1) },
    { key: 'gasMinutes', header: 'Gas, minutes', align: 'right', render: (r) => r.gasMinutes.toFixed(1) },
    { key: 'diesel', header: 'Diesel price', align: 'right', hideBelow: 'sm', render: (r) => perGallon(r.diesel) },
    { key: 'gas', header: 'Gas price', align: 'right', hideBelow: 'sm', render: (r) => perGallon(r.gas) },
    { key: 'pay', header: 'Hourly pay', align: 'right', hideBelow: 'sm', render: (r) => money(r.pay) },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Minutes of average US hourly pay to buy a gallon of <strong style={{ color: SERIES_COLOURS[1] }}>diesel</strong> or <strong style={{ color: SERIES_COLOURS[0] }}>regular gas</strong>.{w.widestGap ? ` In ${monthLabel(`${l.month}-01`)} the two were ${(l.dieselMinutes - l.gasMinutes).toFixed(1)} minutes apart, the widest gap on record.` : ''}</p></div>
    <ChartCard
      id="work-title"
      title="Minutes of work per gallon"
      tabs={[
        { label: 'Chart', content: <FuelWork work={w} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={rows.length} initial={24} step={120} noun="months">{(n) => <DataTable rows={rows.slice(0, n)} columns={columns} rowKey={(r) => r.month} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">Every month since April 1994: diesel and gas prices, hourly pay and minutes of work, as a CSV file.</p><Download file="fuel-minutes-of-work.csv" common={page.common} /></> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">EIA</a> retail fuel prices, <a href="https://www.bls.gov/ces/" target="_blank" rel="noreferrer">BLS</a> hourly pay.</p>}
    />
    <AboutData>
      <li>We divide the month&apos;s average price of a gallon by average hourly pay, then turn that into minutes.</li>
      <li>Pay is BLS average hourly earnings for production and nonsupervisory workers, before tax.</li>
      <li>EIA&apos;s diesel prices start in 1994.</li>
    </AboutData>
  </>;
}

// Investor-owned against public and co-op utilities, from EIA's annual survey of every utility. Investor-owned is the
// story (orange); public and co-op are blue and turquoise; inflation is the grey dashed comparison.
const OWNER_COLOURS = { iou: SERIES_COLOURS[1], public: SERIES_COLOURS[0], coop: SERIES_COLOURS[2] };
const centsKwh = (v) => `${v.toFixed(1)}¢`;
const sortBy = (rows, sort, value) => [...rows].sort((a, b) => { const av = value(a, sort.key), bv = value(b, sort.key); return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * (sort.dir === 'asc' ? 1 : -1); });
const toggle = (key) => (s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' });
function UtilityOwnershipInsight({ page }) {
  const o = page.ownership, { base, latest } = o;
  const [stateSort, setStateSort] = useState({ key: 'name', dir: 'asc' });
  const [utilitySort, setUtilitySort] = useState({ key: 'change', dir: 'desc' });
  const since = o.rows.filter((r) => r.year >= base);
  const at = (rows, pick) => rows.map((r) => [`${r.year}-01-01`, pick(r)]).filter(([, v]) => v != null);
  const owners = [['iou', 'Investor-owned'], ['public', 'Public'], ['coop', 'Co-op']];
  const first = o.rows[0], last = o.rows.at(-1);
  const stateValue = (r, k) => ({ name: r.name, iou: r.iou.change, nfp: r.nfp.change, iouPrice: r.iou.to, nfpPrice: r.nfp.to })[k];
  const stateColumns = [
    { key: 'name', header: 'State', sortable: true, render: (r) => <a className="cell-link" href={stateUrl(r.slug)}>{r.name}</a> },
    { key: 'iou', header: 'Investor-owned', align: 'right', sortable: true, render: (r) => <Change value={r.iou.change} /> },
    { key: 'nfp', header: 'Nonprofit', align: 'right', sortable: true, render: (r) => <Change value={r.nfp.change} /> },
    { key: 'iouPrice', header: `Investor-owned, ${latest}`, align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.iou.to) },
    { key: 'nfpPrice', header: `Nonprofit, ${latest}`, align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.nfp.to) },
  ];
  const utilityColumns = [
    { key: 'name', header: 'Utility', sortable: true, render: (r) => (r.href ? <a className="cell-link" href={r.href}>{r.name}</a> : r.name) },
    { key: 'state', header: 'State', sortable: true, hideBelow: 'sm' },
    { key: 'ownership', header: 'Owner', sortable: true },
    { key: 'from', header: String(base), align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.from) },
    { key: 'to', header: String(latest), align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.to) },
    { key: 'change', header: 'Change', align: 'right', sortable: true, render: (r) => <Change value={r.change} /> },
  ];
  const states = sortBy(o.states, stateSort, stateValue);
  const utilities = sortBy(o.utilities, utilitySort, (r, k) => r[k]);
  // Cents a kWh for each owner, with the change since the base year beside it from the base on.
  const yearColumns = [
    { key: 'year', header: 'Year' },
    ...owners.map(([k, label]) => ({ key: k, header: label, align: 'right', render: (r) => <>{centsKwh(r.price[k])}{r.year > base && <span className="dk-hint"> {pctLabel(r.since[k])}</span>}</> })),
    { key: 'inflation', header: `Inflation since ${base}`, align: 'right', hideBelow: 'sm', render: (r) => (r.year > base ? pctLabel(r.inflation) : '–') },
    ...owners.map(([k, label]) => ({ key: `bill-${k}`, header: `${label}, monthly bill`, align: 'right', hideBelow: 'sm', render: (r) => money(r.bill[k], 0) })),
  ];
  // States by how much faster investor-owned prices rose than nonprofit ones.
  const byGap = [...o.states].sort((x, y) => (y.iou.change - y.nfp.change) - (x.iou.change - x.nfp.change)).map((s) => ({ name: s.name, href: stateUrl(s.slug), a: s.iou.change, b: s.nfp.change }));
  const e = o.spread.edges;
  const spreadRows = [...Array(e.length + 1).keys()].map((i) => ({ band: i === 0 ? `Under ${e[0]}¢` : i === e.length ? `${e.at(-1)}¢ or more` : `${e[i - 1]} to ${e[i]}¢`, iou: o.spread.iou.shares[i], public: o.spread.public.shares[i], coop: o.spread.coop.shares[i] }));
  const spreadColumns = [{ key: 'band', header: 'Price a kWh' }, ...owners.map(([k, label]) => ({ key: k, header: label, align: 'right', render: (r) => `${r[k].toFixed(1)}%` }))];
  const source = (cpi) => <p className="chart-note">Source: <a href="https://www.eia.gov/electricity/data/eia861/" target="_blank" rel="noreferrer">EIA</a> annual survey of utilities (Form 861), homes buying supply and delivery from their utility{cpi ? <>; <a href="https://www.bls.gov/cpi/" target="_blank" rel="noreferrer">BLS</a> CPI</> : null}.</p>;
  const b1 = last.bill;
  // Percentages in sentences go without the sign the tables use.
  const pc = (v) => pctLabel(Math.abs(v)).replace(/^\+/, '');
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">In {latest}, homes paid {centsKwh(last.price.iou)} a kilowatt-hour at <strong style={{ color: OWNER_COLOURS.iou }}>investor-owned</strong> utilities, {centsKwh(last.price.public)} at <strong style={{ color: OWNER_COLOURS.public }}>public</strong> utilities and {centsKwh(last.price.coop)} at <strong style={{ color: OWNER_COLOURS.coop }}>co-ops</strong>. Since {base}, investor-owned prices rose {pc(o.change.iou)} and public ones {pc(o.change.public)}, against {pc(o.inflation)} inflation.</p></div>
    {/* One card per finding; tabs only switch between views of the same figures (change or cents, chart or table). */}
    <ChartCard
      id="price-title"
      title="Average home price by utility owner"
      description={`Change since ${base} against inflation, or cents per kilowatt-hour since ${first.year}.`}
      tabs={[
        { label: `Change since ${base}`, short: 'Change', content: <LineChart series={[...owners.map(([k, label]) => ({ label, points: at(since, (r) => r.since[k]), colour: OWNER_COLOURS[k] })), { label: 'Inflation', points: at(since, (r) => r.inflation), compare: true }]} format={pctLabel} axis={(v) => `${v}%`} yTitle={`Price change since ${base}`} yearly gapDays={400} label={`Change in the average home price per kWh from ${base} to ${latest}: investor-owned ${pctLabel(o.change.iou)}, public ${pctLabel(o.change.public)}, co-op ${pctLabel(o.change.coop)}; inflation ${pctLabel(o.inflation)}.`} /> },
        { label: 'Cents per kWh', short: 'Cents', content: <LineChart series={owners.map(([k, label]) => ({ label, points: at(o.rows, (r) => r.price[k]), colour: OWNER_COLOURS[k] }))} format={centsKwh} axis={(v) => `${v}¢`} yTitle="Cents a kWh" yearly gapDays={400} label={`Average home price per kWh in ${first.year} and ${latest}: investor-owned ${centsKwh(first.price.iou)} and ${centsKwh(last.price.iou)}, public ${centsKwh(first.price.public)} and ${centsKwh(last.price.public)}, co-op ${centsKwh(first.price.coop)} and ${centsKwh(last.price.coop)}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...o.rows].reverse()} columns={yearColumns} rowKey={(r) => r.year} /> },
        { label: 'Download', content: <><p className="download-intro">Every year since {first.year}: home revenue, kWh sold, homes, price and bill by utility owner, for the US and each state, as a CSV file.</p><Download file="investor-owned-utilities.csv" common={page.common} /></> },
      ]}
      footer={source(true)}
    />
    <ChartCard
      id="spread-title"
      title={`Home prices in ${latest}`}
      description="Share of homes by their utility's average price per kilowatt-hour, in 2-cent bands."
      tabs={[
        { label: 'Chart', content: <PriceSpread edges={o.spread.edges} panels={[
          { key: 'iou', label: 'Investor-owned', colour: OWNER_COLOURS.iou, shares: o.spread.iou.shares, note: `${pc(o.spread.iou.from12to20)} of homes paid 12 to 20 cents, and ${pc(o.spread.iou.from30)} paid 30 cents or more.` },
          { key: 'public', label: 'Public', colour: OWNER_COLOURS.public, shares: o.spread.public.shares, note: `${pc(o.spread.public.under14)} paid under 14 cents.${o.spread.highPublic.names.length ? ` The bump at the high end is ${listOf(o.spread.highPublic.names)}, ${pc(o.spread.highPublic.share)} of public homes.` : ''}` },
          { key: 'coop', label: 'Co-op', colour: OWNER_COLOURS.coop, shares: o.spread.coop.shares, note: `${pc(o.spread.coop.under14)} paid under 14 cents.` },
        ]} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={spreadRows} columns={spreadColumns} rowKey={(r) => r.band} /> },
      ]}
      footer={source(false)}
    />
    <ChartCard
      id="states-title"
      title={`Price change by state, ${base} to ${latest}`}
      description={<>States sorted by how far <strong style={{ color: OWNER_COLOURS.iou }}>investor-owned</strong> prices pulled ahead of <strong style={{ color: OWNER_COLOURS.public }}>nonprofit</strong> (public and co-op) prices. The gap is widest at the top.</>}
      tabs={[
        { label: 'Chart', content: <GapDots rows={byGap} a={{ label: 'investor-owned', colour: OWNER_COLOURS.iou }} b={{ label: 'nonprofit', colour: OWNER_COLOURS.public }} format={pctLabel} divider={(n) => `Nonprofit prices rose as fast or faster in these ${n}`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={states.length} initial={15} noun="states">{(n) => <DataTable rows={states.slice(0, n)} columns={stateColumns} rowKey={(r) => r.code} sort={stateSort} onSort={(key) => setStateSort(toggle(key))} />}</ShowMore> },
      ]}
      footer={source(false)}
    />
    {o.noHydro && o.sameState && (() => {
      // The headline comparison first, then the stricter checks: no hydro states, the same state, the most rural utilities.
      const checks = [
        { name: 'Public, all states', a: last.price.iou, b: last.price.public, gap: o.premium, colour: OWNER_COLOURS.public },
        { name: 'Public, no hydro states', a: o.noHydro.iouPrice, b: o.noHydro.publicPrice, gap: o.noHydro.premium, colour: OWNER_COLOURS.public },
        { name: 'Public and co-ops, same state', a: o.sameState.iouPrice, b: o.sameState.nfpPrice, gap: o.sameState.premium, colour: `linear-gradient(90deg, ${OWNER_COLOURS.public} 50%, ${OWNER_COLOURS.coop} 50%)` },
        { name: 'Co-ops, most rural', a: last.price.iou, b: last.price.coop, gap: o.coopPremium, colour: OWNER_COLOURS.coop },
      ];
      return <ChartCard
        id="checks-title"
        title="Price gap after accounting for location"
        description={`Average home price per kilowatt-hour in ${latest}. Hydro states get the most power from dams: ${listOf(o.noHydro.states)}.`}
        tabs={[
          { label: 'Chart', content: <PriceGaps rows={checks} a={{ label: 'Investor-owned', colour: OWNER_COLOURS.iou }} keys={[{ label: 'Public', colour: OWNER_COLOURS.public }, { label: 'Co-ops', colour: OWNER_COLOURS.coop }]} format={(v, tick) => (tick ? `${v}¢` : `${v.toFixed(1)}¢`)} gap={(r) => `+${Math.round(r.gap)}%`} /> },
          { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={checks} columns={[{ key: 'name', header: 'Investor-owned against' }, { key: 'a', header: 'Investor-owned', align: 'right', render: (r) => centsKwh(r.a) }, { key: 'b', header: 'Compared with', align: 'right', render: (r) => centsKwh(r.b) }, { key: 'gap', header: 'Gap', align: 'right', render: (r) => `+${r.gap.toFixed(1)}%` }]} rowKey={(r) => r.name} /> },
        ]}
        footer={source(false)}
      />;
    })()}
    <ChartCard
      id="utilities-title"
      title={`Largest utilities, ${base} to ${latest}`}
      description={<>Change in the average home price at utilities with 250,000 or more homes: <strong style={{ color: OWNER_COLOURS.iou }}>investor-owned</strong>, <strong style={{ color: OWNER_COLOURS.public }}>public</strong> and <strong style={{ color: OWNER_COLOURS.coop }}>co-op</strong>.</>}
      tabs={[
        { label: 'Chart', content: <ShowMore total={o.utilities.length} initial={20} noun="utilities">{(n) => <ValueRanking rows={o.utilities.slice(0, n).map((u) => ({ name: `${u.name}, ${u.state}`, value: u.change, href: u.href, colour: OWNER_COLOURS[{ 'Investor-owned': 'iou', Public: 'public', 'Co-op': 'coop' }[u.ownership]] }))} average={o.inflation} averageLabel="Inflation" format={pctLabel} />}</ShowMore> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={utilities.length} initial={15} noun="utilities">{(n) => <DataTable rows={utilities.slice(0, n)} columns={utilityColumns} rowKey={(r) => r.code} sort={utilitySort} onSort={(key) => setUtilitySort(toggle(key))} />}</ShowMore> },
      ]}
      footer={source(true)}
    />
    {o.reliability && <ChartCard
      id="outages-title"
      title="Outage minutes a year by utility owner"
      description="Minutes without power for the average home, not counting major storms."
      tabs={[
        { label: 'Chart', content: <LineChart series={owners.map(([k, label]) => ({ label, points: at(o.reliability.rows, (r) => r[k]), colour: OWNER_COLOURS[k] }))} format={(v) => `${Math.round(v)} min`} axis={(v) => `${v}`} yTitle="Minutes a year" yearly gapDays={400} label={`Outage minutes a year for the average home in ${o.reliability.latest}, without major storms: investor-owned ${o.reliability.rows.at(-1).iou}, public ${o.reliability.rows.at(-1).public}, co-op ${o.reliability.rows.at(-1).coop}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...o.reliability.rows].reverse()} columns={[{ key: 'year', header: 'Year' }, ...owners.map(([k, label]) => ({ key: k, header: label, align: 'right', render: (r) => (r[k] == null ? '–' : `${r[k]} min`) }))]} rowKey={(r) => r.year} /> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.eia.gov/electricity/data/eia861/" target="_blank" rel="noreferrer">EIA</a> annual survey of utilities (Form 861), reliability.</p>}
    />}
    <AboutData>
      <li>Public power is common in cities and near federal dams, where power is cheap, and public utilities pay no income tax and borrow tax-free. That explains some of the gap, not why it grew.</li>
      <li>Most of the gap opened from {o.surge.from} to {o.surge.to}, during the energy price spike: {pc(o.surge.iou)} at investor-owned utilities, {pc(o.surge.nfp)} at public utilities and co-ops.{Math.abs(o.before.iou - o.before.nfp) < 1.5 && Math.abs(o.after.iou - o.after.nfp) < 1.5 ? ' Before and since, both rose at about the same pace.' : ''}</li>
      <li>After inflation, investor-owned prices {o.real.iou < 0 ? 'fell' : 'rose'} {pc(o.real.iou)}. Public and co-op prices {o.real.nfp < 0 ? 'fell' : 'rose'} {pc(o.real.nfp)}.</li>
      <li>Co-op homes have the highest bills, {money(b1.coop, 0)} a month in {latest}, because they use the most power.</li>
      <li>Homes that buy power from a retail supplier aren&apos;t in the investor-owned figures. Counting them, prices on investor-owned lines rose {pc(o.change.wires)}.</li>
      <li>Price is what homes paid divided by the kilowatt-hours they used, from EIA&apos;s yearly survey of utilities. Federal utilities and the smallest ones are left out.</li>
      <li>The data shows what homes paid, not why. Investor-owned utilities earn a return for shareholders on what they build. Public utilities and co-ops have no shareholders. See the <a href={`${BASE}/rate-cases`}>rate cases</a> for increases utilities are asking for now.</li>
    </AboutData>
  </>;
}

// PJM's capacity price and home electricity prices by state. PJM states are the story (orange), states partly on its
// grid a light orange, the rest grey; the US average is the dashed line.
const PJM_COLOURS = { pjm: SERIES_COLOURS[1], partial: '#eeae86', other: '#c3c6c8' };
function PjmPricesInsight({ page }) {
  const p = page.pjm, g = p.groups;
  const [sort, setSort] = useState({ key: 'change', dir: 'desc' });
  const span = `${monthLabel(p.start)} to ${monthLabel(p.yearEnd)}`;
  // One decimal throughout: whole percents would tie Pennsylvania and Maryland and round the lede's 13.8 to 14.
  const pct1 = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
  const pc = (v) => `${Math.abs(v).toFixed(1)}%`;
  const during = p.capacity.find((c) => c.year === '2025/26');
  const ranking = p.rows.map((r) => ({ name: r.name, value: r.change, href: stateUrl(r.slug), colour: PJM_COLOURS[r.group] }));
  const gridLabel = { pjm: 'PJM', partial: 'Partly PJM', other: 'No' };
  const stateColumns = [
    { key: 'name', header: 'State', sortable: true, render: (r) => <a className="cell-link" href={stateUrl(r.slug)}>{r.name}</a> },
    { key: 'group', header: 'On PJM grid', sortable: true, hideBelow: 'sm', render: (r) => gridLabel[r.group] },
    { key: 'from', header: 'Year before', align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.from) },
    { key: 'to', header: span, align: 'right', sortable: true, hideBelow: 'sm', render: (r) => centsKwh(r.to) },
    { key: 'change', header: 'Change', align: 'right', sortable: true, render: (r) => pct1(r.change) },
  ];
  const yearColumns = [
    { key: 'end', header: '12 months to', render: (r) => monthLabel(r.end) },
    { key: 'choice', header: 'PJM, retail choice', align: 'right', render: (r) => pct1(r.choice) },
    { key: 'others', header: 'Not on PJM grid', align: 'right', render: (r) => pct1(r.others) },
  ];
  const source = <p className="chart-note">Source: <a href="https://www.eia.gov/electricity/monthly/" target="_blank" rel="noreferrer">EIA</a> state home electricity revenue and sales; <a href="https://www.pjm.com/markets-and-operations/rpm" target="_blank" rel="noreferrer">PJM</a> capacity auctions.</p>;
  // The key sits inside the chart panel, above the bars; the card's description stays plain.
  const key = <div className="chart-legend" style={{ justifyContent: 'flex-start' }}>
    {[['pjm', 'On the PJM grid'], ['partial', 'Partly on it'], ['other', 'Not on it']].map(([k, label]) => <span className="chart-legend__item" key={k}><span className="chart-legend__swatch" style={{ width: 14, height: 14, background: PJM_COLOURS[k] }} />{label}</span>)}
    <span className="chart-legend__item"><span className="chart-legend__swatch chart-legend__swatch--compare" style={{ width: 0, height: 14, borderTop: 'none', borderLeft: '2px dashed #0b0c0c' }} />US average</span>
  </div>;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">PJM runs the grid for 13 states and DC. In June 2025, the price it pays power plants to stand by for peak demand rose ninefold. Over the next year, home electricity prices rose {pc(g.choice.change)} in six of its states, and {pc(g.others.change)} in states off the grid.</p></div>
    <ChartCard
      id="states-title"
      title="Change in home electricity price by state"
      description="Average home price in the year after the capacity price rose, against the year before."
      tabs={[
        { label: 'Chart', content: <ShowMore total={ranking.length} initial={15} noun="states">{(n) => <>{key}<ValueRanking rows={ranking.slice(0, n)} average={p.us} averageLabel="US" format={pct1} /></>}</ShowMore> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={p.rows.length} initial={15} noun="states">{(n) => <DataTable rows={sortBy(p.rows, sort, (r, k) => r[k]).slice(0, n)} columns={stateColumns} rowKey={(r) => r.code} sort={sort} onSort={(key) => setSort(toggle(key))} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">Every state: average home price for the year before and for {span}, and the change, as a CSV file.</p><Download file="pjm-power-prices.csv" common={page.common} /></> },
      ]}
      footer={source}
    />
    <ChartCard
      id="gap-title"
      title={`Level in the year before the new price, then ${p.gap} points apart`}
      description="Change in the average home price from a year earlier."
      tabs={[
        { label: 'Chart', content: <LineChart series={[{ label: 'PJM, retail choice', points: p.trend.choice, colour: PJM_COLOURS.pjm }, { label: 'Not on PJM grid', points: p.trend.others, colour: SERIES_COLOURS[0] }]} format={pct1} axis={(v) => `${v}%`} yTitle="Change from a year earlier" monthly gapDays={45} label={`Change in the twelve-month average home price from a year earlier, to ${monthLabel(p.latest)}: PJM states with retail choice ${pct1(g.choice.latest)}, states not on the PJM grid ${pct1(g.others.latest)}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={[...p.years].reverse()} columns={yearColumns} rowKey={(r) => r.end} /> },
      ]}
      footer={source}
    />
    <AboutData>
      <li>Price is what homes paid divided by the kilowatt-hours they used, over twelve months.</li>
      <li>The six PJM states with retail choice are {listOf(p.states.choice)}. Most homes there get default supply bought at auction, so the capacity price feeds straight into bills.</li>
      <li>In the year before, both groups rose about the same: {pc(g.choice.before)} and {pc(g.others.before)}. PJM states also rose faster in 2023 and 2024, after the 2022 gas spike, but by {p.priorGap} points at most. This year the gap was {p.gap} points.</li>
      <li>Gas rose too, {p.henryHub}% at Henry Hub, but that hit every state.</li>
      <li>{listOf(p.states.integrated)} are on PJM&apos;s grid too, but their utilities own most of their plants and pay less of the capacity price. Prices there rose {pc(g.integrated.change)}. States only partly on the grid ({listOf(p.states.partial)}) are in neither group.</li>
      <li>PJM&apos;s market monitor says data centers added ${(p.dataCenters / 1e9).toFixed(1)} billion to the {during.year} capacity bill. The price has stayed near the auction&apos;s cap since.</li>
      <li>EIA&apos;s 2025 and 2026 figures are preliminary and don&apos;t net out New Jersey&apos;s $100 bill credit.</li>
    </AboutData>
  </>;
}


// ── Car fuel costs: a month of driving in each version of the best-selling US models, at this week's prices.
const FUEL_COLOURS = { gas: '#b1b4b6', hybrid: SERIES_COLOURS[2], plugin: '#6f72af', diesel: SERIES_COLOURS[1], electric: SERIES_COLOURS[0] };
const FUEL_LABELS = { gas: 'Gas', hybrid: 'Hybrid', plugin: 'Plug-in hybrid', diesel: 'Diesel', electric: 'Electric, charged at home' };
// The short fuel names in the chart lanes and legends.
const FUEL_SHORT = { gas: 'gas', hybrid: 'hybrid', plugin: 'plug-in', diesel: 'diesel', electric: 'electric' };
// Where the five added electric models' sales come from.
const COX_EV_SALES = 'https://www.coxautoinc.com/insights/q3-2026-ev-sales-report-commentary';
// Darker shades of the fuel colours for text, each at least 4.5:1 on white.
const FUEL_TEXT = { gas: '#505a5f', hybrid: '#1b7a72', plugin: '#5b5e9c', diesel: '#a8420a', electric: '#154275' };
function CarFuelInsight({ page }) {
  const c = page.cars;
  // Prices in: the US averages by default, or a state's. Charging: home power, or the US fast charger average for
  // electric versions on a trip. Typed prices override either, until the place changes. Each recomputes every cost.
  // Units only change what is shown: costs are worked in miles and US gallons.
  const [code, setCode] = useState('US');
  const [charging, setCharging] = useState('home');
  const [unit, setUnit] = useState('us');
  const [typed, setTyped] = useState({});
  const U = UNITS[unit];
  const place = c.places.find((s) => s.code === code), fast = charging === 'fast';
  const base = { ...(place?.prices ?? c.prices), fast: FAST_CHARGING.cents };
  // A typed price is kept with the units it was typed in; fuel prices per litre are turned back into per gallon.
  const PRICE_FIELDS = [['regular', 'Gas', true], ['diesel', 'Diesel', true], ['electricity', 'Home power', false], ['fast', 'Fast charging', false]];
  const typedValue = (k, perVolume) => { const t = typed[k], v = t && Number(t.raw); return v > 0 ? (perVolume ? v * UNITS[t.unit].volume : v) : null; };
  const own = Object.fromEntries(PRICE_FIELDS.map(([k, , perVolume]) => [k, typedValue(k, perVolume)]).filter(([, v]) => v != null));
  const p = { ...base, ...own }, custom = Object.keys(own).length > 0;
  const costs = carCosts(p, c.milesYear / 12, fast ? p.fast : p.electricity);
  const pickPlace = (v) => { setCode(v); setTyped({}); };
  const fuelName = (f) => (f === 'electric' && fast ? 'Electric, fast charged' : FUEL_LABELS[f]);
  const distance = (v) => `${number(Math.round(v))} ${U.short}`;
  const style = (k) => (r) => ({ ...r, miles: r.miles * k, key: `${r.model}-${r.fuel}`.replace(/\W/g, ''), name: `${r.make} ${r.model}`, fuelLabel: FUEL_SHORT[r.fuel], colour: FUEL_COLOURS[r.fuel], textColour: FUEL_TEXT[r.fuel], text: number(Math.round(r.miles * k)) });
  const range = carRange(costs, c.milesYear / 12).map(style(U.distance));
  const usRange = carRange(c.rows, c.milesYear / 12).map(style(1));
  // Range on a full tank or charge does not depend on prices, so it ignores the price pickers.
  const full = carFullRange().map(style(U.distance));
  // The lede's shortest and furthest runs at US prices: "diesel Chevrolet Silverado", "Tesla Model Y charged at home".
  const near = usRange.at(-1), far = usRange[0];
  const runName = (r) => (r.fuel === 'electric' ? `${r.name} charged at home` : `${r.fuel} ${r.name}`);
  const rangeColumns = [
    { key: 'name', header: 'Model', render: (r) => r.name },
    { key: 'fuel', header: 'Version', render: (r) => fuelName(r.fuel) },
    { key: 'miles', header: `${U.title} on $100`, align: 'right', render: (r) => distance(r.miles) },
  ];
  const usd = (v) => `$${Math.round(v)}`;
  const gallon = (v) => `$${v.toFixed(2)}`;
  // The $100 chart's legend: each fuel in its colour with the price it is bought at.
  const volume = (v) => gallon(v / U.volume);
  const fuelPrice = { gas: `${volume(p.regular)} ${U.perVolume}`, hybrid: `${volume(p.regular)} ${U.perVolume}`, plugin: `${volume(p.regular)} and ${cents(p.electricity)}`, diesel: `${volume(p.diesel)} ${U.perVolume}`, electric: fast ? `${cents(p.fast)} a kWh at fast chargers` : `${cents(p.electricity)} a kWh at home` };
  const keyLabel = (f) => FUEL_SHORT[f][0].toUpperCase() + FUEL_SHORT[f].slice(1);
  const rangeKeys = FUEL_ORDER.map((f) => ({ label: keyLabel(f), value: fuelPrice[f], colour: FUEL_COLOURS[f], textColour: FUEL_TEXT[f] }));
  // EIA surveys pump prices in nine states; the others take their region's, which the chart says.
  const regional = !place ? null
    : place.gasArea && place.gasArea === place.dieselArea ? `Gas and diesel are ${place.gasArea} averages, since EIA doesn't survey pump prices in ${place.name}.`
      : place.dieselArea ? `Diesel is the ${place.dieselArea} average.` : null;
  const note = [custom ? 'Using your prices.' : regional, !custom && fast && place && 'Fast charging uses the US average.'].filter(Boolean).join(' ') || null;
  // Each price box shows the typed text in its own units, or the current price in the chosen units.
  const shown = (k, perVolume) => (typed[k] && typed[k].unit === unit ? typed[k].raw : perVolume ? (p[k] / U.volume).toFixed(2) : p[k].toFixed(1));
  const picker = <>
    <div className="chart-filters">
      <FilterSelect label="Prices in" value={code} options={[['US', 'United States (average)'], ...c.places.map((s) => [s.code, s.name])]} onChange={pickPlace} />
      <FilterSelect label="Electric cars charge" value={charging} options={[['home', 'At home'], ['fast', 'At fast chargers, on a trip']]} onChange={setCharging} />
      <FilterSelect label="Units" value={unit} options={Object.entries(UNITS).map(([k, u]) => [k, u.label])} onChange={setUnit} />
    </div>
    <details className="price-edit" open={custom || undefined}>
      <summary>Use your own prices</summary>
      <div className="price-edit__fields">
        {PRICE_FIELDS.map(([k, label, perVolume]) => <label key={k}><span>{label}, {perVolume ? `$ ${U.perVolume}` : '¢ a kWh'}</span>
          <input type="number" inputMode="decimal" min="0" step={perVolume ? '0.01' : '0.1'} value={shown(k, perVolume)} onChange={(e) => setTyped((t) => ({ ...t, [k]: { raw: e.target.value, unit } }))} /></label>)}
        {custom && <button type="button" className="text-button" onClick={() => setTyped({})}>Reset to {place ? place.name : 'US average'} prices</button>}
      </div>
    </details>
  </>;
  const fullKeys = FUEL_ORDER.map((f) => ({ label: keyLabel(f), value: f === 'electric' || f === 'plugin' ? 'EPA range' : 'Standard tank', colour: FUEL_COLOURS[f], textColour: FUEL_TEXT[f] }));
  const fullColumns = [...rangeColumns.slice(0, 2), { key: 'miles', header: `${U.title} on a full tank`, align: 'right', render: (r) => distance(r.miles) }];
  const use = (v) => (v.fuel === 'electric' ? U.powerUse(v.use) : v.fuel === 'plugin' ? `${U.fuelUse(v.use)} on gas` : U.fuelUse(v.use));
  // The share of miles on battery EPA assumes for the plug-in hybrids, lowest and highest.
  const ufs = CARS.flatMap((m) => (m.versions.plugin ?? []).map((x) => x[3]));
  const pct = (v) => `${Math.round(v * 100)}%`;
  const rows = costs.map((r) => ({ name: `${r.make} ${r.model}`, dots: r.versions.map((v) => ({ label: fuelName(v.fuel), value: v.month, colour: FUEL_COLOURS[v.fuel] })) }));
  const used = FUEL_ORDER.filter((f) => costs.some((r) => r.versions.some((v) => v.fuel === f)));
  const table = costs.flatMap((r) => r.versions.map((v) => ({ key: `${r.model}-${v.fuel}`, name: `${r.make} ${r.model}`, fuel: fuelName(v.fuel), use: use(v), month: v.month })));
  const columns = [
    { key: 'name', header: 'Model', render: (r) => r.name },
    { key: 'fuel', header: 'Version', render: (r) => r.fuel },
    { key: 'use', header: 'EPA rating', hideBelow: 'sm', render: (r) => r.use },
    { key: 'month', header: 'A month', align: 'right', render: (r) => usd(r.month) },
  ];
  const source = <p className="chart-note">Source: <a href="https://www.fueleconomy.gov/feg/download.shtml" target="_blank" rel="noreferrer">EPA</a> fuel economy; <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">EIA</a> pump and <a href="https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_3" target="_blank" rel="noreferrer">home electricity</a> prices; <a href="https://www.fhwa.dot.gov/policyinformation/statistics/2024/vm1.cfm" target="_blank" rel="noreferrer">FHWA</a> miles; <a href={COX_EV_SALES} target="_blank" rel="noreferrer">Cox Automotive</a> electric car sales.</p>;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">$100 of fuel takes a {runName(near)} {number(Math.round(near.miles))} miles, and a {runName(far)} {number(Math.round(far.miles))}.</p></div>
    <ChartCard
      id="range-title"
      title={`${U.title} on $100 of fuel`}
      description={`Each version of the ${c.lists.top} best-selling models and the ${c.lists.electric} best-selling electric ones, plus the ${c.lists.comparison.join(' and ')}.`}
      tabs={[
        { label: 'Chart', content: <>{picker}<CarRange runs={range} unit={U.title} keys={rangeKeys} note={note} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <>{picker}<DataTable rows={range} columns={rangeColumns} rowKey={(r) => r.key} /></> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.fueleconomy.gov/feg/download.shtml" target="_blank" rel="noreferrer">EPA</a> fuel economy; <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">EIA</a> pump and <a href="https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_3" target="_blank" rel="noreferrer">home electricity</a> prices; <a href={FAST_CHARGING.url} target="_blank" rel="noreferrer">Paren</a> fast charging; <a href={COX_EV_SALES} target="_blank" rel="noreferrer">Cox Automotive</a> electric car sales.</p>}
    />
    <ChartCard
      id="tank-title"
      title={`${U.title} on a full tank or charge`}
      description="The same versions. Electric cars go furthest on $100 but stop soonest."
      tabs={[
        { label: 'Chart', content: <CarRange runs={full} unit={U.title} keys={fullKeys} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={full} columns={fullColumns} rowKey={(r) => r.key} /> },
      ]}
      footer={<p className="chart-note">Source: <a href="https://www.fueleconomy.gov/feg/download.shtml" target="_blank" rel="noreferrer">EPA</a> range and fuel economy; carmakers&apos; spec sheets for tank sizes.</p>}
    />
    <ChartCard
      id="cars-title"
      title="Monthly fuel cost per car model"
      description={`Fuel or ${fast ? 'fast' : 'home'} charging for ${number(Math.round(c.miles * U.distance))} ${U.long}, the average vehicle's month, at ${custom ? 'your prices' : `this week's prices${place ? ` in ${place.name}` : ''}`}. Best sellers first, then the best-selling electric models and the ${c.lists.comparison.join(' and ')}.`}
      tabs={[
        { label: 'Chart', content: <FuelDots rows={rows} keys={used.map((f) => ({ label: fuelName(f), colour: FUEL_COLOURS[f] }))} format={usd} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={table} columns={columns} rowKey={(r) => r.key} /> },
        { label: 'Download', content: <><p className="download-intro">Every version: sales, EPA rating, number of EPA configurations and the monthly cost, as a CSV file.</p><Download file="car-fuel-costs.csv" common={page.common} /></> },
      ]}
      footer={source}
    />
    <AboutData>
      <li>Prices are US averages unless you pick a state: gas and diesel for the week of {dateLabel(c.week)}, home electricity for {monthLabel(c.powerMonth)}. EIA surveys pump prices in only {c.places.filter((s) => !s.gasArea).length} states, so the others use their region&apos;s average. Fast charging is <a href={FAST_CHARGING.url} target="_blank" rel="noreferrer">Paren</a>&apos;s US average for {FAST_CHARGING.quarter}, {cents(FAST_CHARGING.cents)} a kWh, about {Math.round(FAST_CHARGING.cents / c.prices.electricity)} times the home price. You can also type in your own prices above the chart.</li>
      <li>Mileage is EPA&apos;s combined rating for {c.rows[0].epaYear} models, taking the middle configuration of each version. Real-world mileage is usually a little worse.</li>
      <li>Hybrids are the regular kind you can&apos;t plug in, so they run on gas alone. Plug-in hybrids drive {pct(Math.min(...ufs))} to {pct(Math.max(...ufs))} of their miles on the battery, EPA&apos;s estimate for an owner who charges every night. Plug-in versions without a {c.rows[0].epaYear} EPA rating, like the RAV4&apos;s, are left out.</li>
      <li>Cars are the {c.lists.top} best sellers from January to September 2026, plus the next {c.lists.electric} best-selling electric models (Cox Automotive estimates), since the Model Y is the only EV in the top {c.lists.top}.{c.rows.filter((r) => r.list === 'comparison').map((r) => ` The ${r.model} is added for comparison, with ${number(r.sold)} sold.`).join('')}</li>
      <li>A full tank is the version&apos;s standard tank times its EPA combined mpg. Some pickups come with other tank sizes. Electric cars and plug-in hybrids use EPA&apos;s range on a full charge and tank.</li>
      <li>A month is {number(c.miles)} miles, the US average.</li>
    </AboutData>
  </>;
}

// ── Data center grid costs: whose new demand drove the cost of the grid projects four grids approved in 2025, who is
// charged for it, and where PJM utilities' charges go, from a Nature Energy study's source data.
const GRID_GROUP_COLOURS = { dataCenters: SERIES_COLOURS[0], homes: SERIES_COLOURS[1], other: '#b1b4b6' };
const GRID_GROUP_LABELS = { dataCenters: 'Data centers', homes: 'Homes', other: 'Other new demand' };
const GRID_AREA_COLOURS = { own: '#b1b4b6', dominion: SERIES_COLOURS[1], elsewhere: '#eeae86' };
function DataCenterGridInsight({ page }) {
  const g = page.grid, a = g.all;
  const bn = (v) => `$${(v / 1000).toFixed(v >= 10000 ? 1 : 2)}B`;
  const mn = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(2)}B` : `$${Math.round(v)}M`);
  const share = (v) => `${Math.round(v)}%`;
  const groupKeys = Object.keys(GRID_GROUP_LABELS);
  const parts = (r, key) => groupKeys.map((k) => ({ label: GRID_GROUP_LABELS[k], value: r[k][key], colour: GRID_GROUP_COLOURS[k], ink: k === 'other' ? '#0b0c0c' : '#fff' }));
  const gridGroups = [a, ...g.grids].map((r) => ({ label: r.name, note: bn(r.total), rows: [{ name: 'Cost from their demand', parts: parts(r, 'caused') }, { name: 'Cost on their bills', parts: parts(r, 'billed') }] }));
  const zoneRows = g.zones.map((z) => {
    const own = { label: 'Projects in its own area', value: z.ownArea, colour: GRID_AREA_COLOURS.own, ink: '#0b0c0c' };
    const rest = z.zone === 'DOM'
      ? [{ label: 'Projects in other areas', value: z.billed - z.ownArea, colour: GRID_AREA_COLOURS.elsewhere, ink: '#0b0c0c' }]
      : [{ label: "Projects in Dominion's area", value: z.dominionArea, colour: GRID_AREA_COLOURS.dominion }, { label: 'Projects in other areas', value: z.billed - z.ownArea - z.dominionArea, colour: GRID_AREA_COLOURS.elsewhere, ink: '#0b0c0c' }];
    return { name: z.name, total: mn(z.billed), parts: [own, ...rest] };
  });
  const texas = g.grids.find((r) => r.grid === 'ERCOT'), pepco = g.zones.find((z) => z.zone === 'PEPCO');
  const away = g.zones.reduce((t, z) => t + z.billed - z.ownArea, 0), pjmTotal = g.zones.reduce((t, z) => t + z.billed, 0);
  const ratio = (k) => a[k].billed / a[k].caused;
  // Percentage-point rises in everyday units: more households in every 100, and more cents of every dollar earned.
  const pts = (v) => `+${v.toFixed(1)} per 100 households`, pts2 = (v) => `+${v.toFixed(1)}¢ per $1`;
  const area = g.burden.byArea, income = g.burden.byIncome;
  const areaRows = area.map((r) => ({ name: `${r.group} counties`, value: r.increase }));
  const incomeRows = income.map((r) => ({ name: r.name, value: r.increase }));
  const gridTable = [a, ...g.grids].flatMap((r) => groupKeys.map((k) => ({ key: `${r.name}-${k}`, grid: r.name, group: GRID_GROUP_LABELS[k], ...r[k] })));
  const gridColumns = [
    { key: 'grid', header: 'Grid', render: (r) => r.grid },
    { key: 'group', header: 'Group', render: (r) => r.group },
    { key: 'caused', header: 'Drove', align: 'right', render: (r) => `${mn(r.caused)} (${share(r.causedShare)})` },
    { key: 'billed', header: 'Charged', align: 'right', render: (r) => `${mn(r.billed)} (${share(r.billedShare)})` },
  ];
  const zoneColumns = [
    { key: 'name', header: 'Utility', render: (r) => r.name },
    { key: 'billed', header: 'Charged', align: 'right', render: (r) => mn(r.billed) },
    { key: 'ownArea', header: 'Projects in its own area', align: 'right', hideBelow: 'sm', render: (r) => mn(r.ownArea) },
    { key: 'away', header: 'Projects in other areas', align: 'right', render: (r) => `${mn(r.billed - r.ownArea)} (${share(((r.billed - r.ownArea) / r.billed) * 100)})` },
    { key: 'dominionArea', header: "Of which Dominion's area", align: 'right', hideBelow: 'sm', render: (r) => (r.zone === 'DOM' ? 'n/a' : mn(r.dominionArea)) },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede"><a href={g.study.url}>A Cornell study</a> estimates that data centers raised the share of rural households spending over 6% of their income on energy {g.ruralGap.toFixed(0)}% more than in cities. On four US grids, data centers drove {share(a.dataCenters.causedShare)} of the {bn(a.total)} of transmission projects approved for new demand in {g.year} and are charged {share(a.dataCenters.billedShare)}. Homes drove {share(a.homes.causedShare)} and are charged {share(a.homes.billedShare)}.</p><p>Also on the <a href={page.home}>US Datacenter Tracker</a>, with data center capacity by grid.</p></div>
    <ChartCard
      id="area-title"
      title="Rural counties see the biggest rise in households spending over 6% of income on energy"
      description={`How many more households in every 100 now spend over 6% of their income on energy.`}
      tabs={[
        { label: 'Chart', content: <ValueBars rows={areaRows} colour={SERIES_COLOURS[1]} format={pts} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={area} columns={[{ key: 'group', header: 'Counties', render: (r) => r.group }, { key: 'counties', header: 'Number', align: 'right', render: (r) => r.counties }, { key: 'increase', header: 'Rise', align: 'right', render: (r) => pts(r.increase) }]} rowKey={(r) => r.group} /> },
      ]}
    />
    <ChartCard
      id="income-title"
      title="The poorest households see the biggest rise in energy costs as a share of income"
      description={`How many more cents of every dollar earned go on energy, by household income against the local median.`}
      tabs={[
        { label: 'Chart', content: <ValueBars rows={incomeRows} colour={SERIES_COLOURS[1]} format={pts2} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={income} columns={[{ key: 'name', header: 'Household income', render: (r) => r.name }, { key: 'increase', header: 'Rise', align: 'right', render: (r) => pts2(r.increase) }]} rowKey={(r) => r.band} /> },
      ]}
    />
    <ChartCard
      id="grids-title"
      title="Where new grid costs come from, and whose bills they land on"
      description={`Share of the cost of transmission projects approved in ${g.year} for new demand. Projects for aging lines or renewables, and existing grid costs, are not included.`}
      tabs={[
        { label: 'Chart', content: <SplitBars groups={gridGroups} keys={gridGroups[0].rows[0].parts} inside={(p, s) => share(s)} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={gridTable} columns={gridColumns} rowKey={(r) => r.key} /> },
        { label: 'Download', content: <><p className="download-intro">Cost each group drove and is charged, by grid, and what each PJM utility is charged by where the projects are, in US$ million, as a CSV file.</p><Download file="data-center-grid-costs.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="zones-title"
      title="What PJM utilities are charged for new grid projects, and where the projects are"
      description={`Each utility's charge for PJM's ${g.year} projects, by where the projects are. Pepco, which serves DC, is charged ${mn(pepco.billed)}, all for projects elsewhere.`}
      tabs={[
        { label: 'Chart', content: <SplitBars rows={zoneRows} keys={zoneRows[1].parts} head="Charged" inside={(p, s) => share(s)} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={g.zones} columns={zoneColumns} rowKey={(r) => r.zone} /> },
      ]}
    />
    <AboutData>
      <li>Source: Feng and You (Cornell University), &quot;Data centres asymmetrically exacerbate energy burdens through wholesale price increases and regressive grid cost shifting&quot;, <a href={g.study.url} target="_blank" rel="noreferrer">Nature Energy</a>, November {g.year + 1}. The charts use the study&apos;s published <a href={g.study.data} target="_blank" rel="noreferrer">source data</a>. All figures are study estimates, not billed amounts.</li>
      <li>Costs are estimated capital costs of transmission lines and substations that PJM, ERCOT, MISO and CAISO approved in {g.year} for new demand. Customers pay them through power bills over decades. Texas makes up {bn(texas.total)}.</li>
      <li>Cost from their demand is the study&apos;s estimate of each group&apos;s share of the new demand behind the projects. Cost on their bills is its estimate of who is charged under each grid&apos;s cost-sharing rules. For data centers, it assumes they use 80% of their capacity.</li>
      <li>Data centers are charged {share(ratio('dataCenters') * 100)} of the cost they drove, other new demand {share(ratio('other') * 100)}, and homes {ratio('homes').toFixed(1)} times theirs. Cornell&apos;s summary gives the same 38% as data centers paying {bn(a.dataCenters.billed)} of {bn(a.dataCenters.caused)}.</li>
      <li>Homes&apos; {share(a.homes.billedShare)} is a total across the four grids. The paper&apos;s abstract cites a median of 47% across utility tariffs, a different measure.</li>
      <li>PJM customers are charged {bn(away)} of {bn(pjmTotal)} for projects outside their utility&apos;s area. Costs a data center pays directly to connect to the grid aren&apos;t included.</li>
      <li>The study also finds data centers raised wholesale power prices about 15% in Dominion&apos;s area and 20% in the southern Bay Area by {g.year}.</li>
      <li>The household charts carry the price and cost-sharing estimates through to household energy spending, so they rest on more assumptions than the cost charts. The county figures are the study&apos;s typical (geometric mean) county in each group, leaving out the 91 of 1,556 counties with no rise. The income figures are medians across the study&apos;s county income records. A same-sized bill rise is a bigger share of a smaller income, which is part of why the poorest households see the biggest rise.</li>
      {g.pjmPage && <li>How home prices moved on PJM&apos;s grid: <a href={`${BASE}/insights/pjm-power-prices`}>home power prices by state</a>.</li>}
    </AboutData>
  </>;
}

function FossilCo2Insight({ page }) {
  const c = page.co2, p = c.study, rows = c.rows, now = rows.at(-1), prev = rows.at(-2);
  const signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%`;
  const fuel = (name) => c.fuels.find((f) => f.name === name).change;
  const india = c.regions.find((r) => r.name === 'India').change;
  const table = [...rows].reverse().map(([year, value, change]) => ({ year, value, change }));
  const range = (r) => (r.low == null ? 'not given' : `${signed(r.low)} to ${signed(r.high)}`);
  const rangeColumns = (head) => [
    { key: 'name', header: head, render: (r) => r.name },
    { key: 'change', header: 'Projected change', align: 'right', render: (r) => signed(r.change) },
    { key: 'range', header: 'Range', align: 'right', render: range },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">The Global Carbon Project projects {now[1].toFixed(1)} billion tonnes of CO2 from fossil fuels and cement in {now[0]}, down from a record {prev[1].toFixed(1)} billion in {prev[0]}. Emissions from oil fall {Math.abs(fuel('Oil')).toFixed(1)}% while coal rises {fuel('Coal').toFixed(1)}%. India&apos;s emissions grow {india.toFixed(1)}%.</p></div>
    <ChartCard
      id="co2-years-title"
      title="Yearly change in global fossil CO2 emissions"
      description={`Change on the year before. ${now[0]} is a projection.`}
      tabs={[
        { label: 'Chart', content: <Co2Changes rows={rows} projection={p} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={table.length} initial={15} step={60} noun="years">{(n) => <DataTable rows={table.slice(0, n)} columns={[{ key: 'year', header: 'Year', render: (r) => (r.year === p.projectionYear ? `${r.year} (projected)` : r.year) }, { key: 'value', header: 'Billion tonnes of CO2', align: 'right', render: (r) => r.value.toFixed(2) }, { key: 'change', header: 'Change', align: 'right', render: (r) => signed(r.change) }]} rowKey={(r) => r.year} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">Global fossil CO2 emissions every year since {rows[0][0]}, in billion tonnes, and the change on the year before, as a CSV file.</p><Download file="fossil-co2-2026.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="co2-fuels-title"
      title={`Projected change in emissions by fuel, ${now[0]}`}
      description={`Change on ${prev[0]}, with the range of the projection.`}
      tabs={[
        { label: 'Chart', content: <Co2Ranges rows={c.fuels} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={c.fuels} columns={rangeColumns('Fuel')} rowKey={(r) => r.name} /> },
      ]}
    />
    <ChartCard
      id="co2-regions-title"
      title={`Projected change in emissions by region, ${now[0]}`}
      description={`Change on ${prev[0]}, with the range of the projection.`}
      tabs={[
        { label: 'Chart', content: <Co2Ranges rows={c.regions} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={c.regions} columns={rangeColumns('Region')} rowKey={(r) => r.name} /> },
      ]}
    />
    <AboutData>
      <li>Source: Friedlingstein et al., &quot;Global Carbon Budget 2026&quot;, <a href={p.url} target="_blank" rel="noreferrer">Earth System Science Data</a> preprint, November {now[0]}, and its <a href={p.data} target="_blank" rel="noreferrer">published data</a>.</li>
      <li>Fossil emissions cover coal, oil, gas, cement and gas flaring, less the CO2 that cement takes back up over time.</li>
      <li>The {now[0]} figures are projections from data for part of the year. The range covers the growth rate only, and runs from a fall of {Math.abs(p.low)}% to a rise of {p.high}%.</li>
      <li>Projections can flip. The last two times the project forecast a small fall, for 2015 and 2016, its first estimate with actual data showed small rises; later revisions turned both back into falls.</li>
      <li>Counting deforestation and fires, total CO2 emissions are projected to rise, from 42.8 to 43.3 billion tonnes. The paper puts part of the rise down to Southeast Asia, as El Niño sets in.</li>
      <li>Growth rates correct for the extra day in leap years, as the paper does.</li>
      <li>How the oil price moved this year: <a href={`${BASE}/fuel/crude-oil`}>crude oil prices since 1970</a>.</li>
    </AboutData>
  </>;
}

// History labels: inside the band where it fits, else outside the stream with a leader on wide screens.
const HISTORY_LABELS = [
  { key: 'gas', year: 2012 }, { key: 'oil', year: 2012 }, { key: 'coal', year: 2012 },
  { key: 'coal', year: 1925, side: 'left' }, { key: 'biomass', year: 1905, side: 'right' },
  { key: 'hydro', year: 1965, side: 'right' }, { key: 'nuclear', year: 1985, side: 'right' },
  { key: 'wind', year: 2015, side: 'right' }, { key: 'solar', year: 2024, side: 'right' },
];
function WorldEnergyInsight({ page }) {
  const u = page.useful, p = u.study, keys = u.keys;
  const history = toRecords(u.history, keys);
  const share = (r, k) => r[k] / sumOf(r, keys);
  const year = (y) => history.find((r) => r.year === y);
  const now = year(p.estimateYear), decade = year(p.estimateYear - 10);
  const ends = u.scenarios.map((s) => ({ ...s, end: toRecords([s.rows.at(-1)], keys)[0] }));
  const fossil = (r) => FOSSIL.reduce((a, k) => a + r[k], 0) / sumOf(r, keys);
  const endYear = ends[0].end.year;
  const byFossil = [...ends].sort((a, b) => fossil(a.end) - fossil(b.end));
  const table = [...history].reverse().filter((r) => r.year % 5 === 0 || r.year >= 2015);
  const columns = [
    { key: 'year', header: 'Year', render: (r) => (r.year === p.estimateYear ? `${r.year} (estimate)` : r.year) },
    ...SOURCES.map((s) => ({ key: s.key, header: s.name, align: 'right', render: (r) => number(r[s.key]) })),
    { key: 'total', header: 'Total', align: 'right', render: (r) => number(sumOf(r, keys)) },
  ];
  const scenarioColumns = [
    { key: 'name', header: 'Scenario', render: (s) => `${s.publisher} ${s.name}` },
    { key: 'fossil', header: `Fossil fuels, ${endYear}`, align: 'right', render: (s) => pct(fossil(s.end)) },
    { key: 'solar', header: `Solar, ${endYear}`, align: 'right', render: (s) => pct(share(s.end, 'solar')) },
    { key: 'wind', header: `Wind, ${endYear}`, align: 'right', render: (s) => pct(share(s.end, 'wind')) },
    { key: 'nuclear', header: `Nuclear, ${endYear}`, align: 'right', render: (s) => pct(share(s.end, 'nuclear')) },
    { key: 'hydro', header: `Hydro, ${endYear}`, align: 'right', render: (s) => pct(share(s.end, 'hydro')) },
    { key: 'total', header: `Total, ${endYear}, TWh`, align: 'right', render: (s) => number(sumOf(s.end, keys)) },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Solar supplied an estimated {pct(share(now, 'solar'))} of the world&apos;s useful energy in {p.estimateYear}, up from {pct(share(decade, 'solar'))} in {decade.year}; fossil fuels supplied {pct(fossil(now))}. In {spell(ends.length)} published scenarios, fossil fuels supply between {pct(fossil(byFossil[0].end))} and {pct(fossil(byFossil.at(-1).end))} of useful energy in {endYear}.</p></div>
    <ChartCard
      id="world-energy-title"
      title={`Useful energy by source, ${history[0].year} to ${p.estimateYear}`}
      description={`Fossil fuels on the left, clean power on the right; each source keeps its place. The width of the stream is the total. ${p.estimateYear} is an estimate.`}
      tabs={[
        { label: 'Chart', content: <EnergyStream rows={u.history} keys={keys} labels={HISTORY_LABELS} axisMax={100000} centre px={{ narrow: 4, wide: 5 }}
          kindOf={(yr) => (yr === p.estimateYear ? 'Estimate' : null)}
          label={`World useful energy by source from ${history[0].year} to ${p.estimateYear}. In ${p.estimateYear} the world used an estimated ${number(sumOf(now, keys))} TWh, ${pct(share(now, 'solar'))} from solar and ${pct(fossil(now))} from fossil fuels. The table tab lists every value.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={table.length} initial={15} step={60} noun="years">{(n) => <DataTable rows={table.slice(0, n)} columns={columns} rowKey={(r) => r.year} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">World useful energy by source every year from {history[0].year} to {p.estimateYear}, and every scenario to {endYear}, in TWh, as a CSV file.</p><Download file="world-energy-by-source.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="world-energy-scenarios-title"
      title={`Useful energy by source to ${endYear} in ${spell(ends.length)} scenarios`}
      description="Pick a scenario. None is a forecast: each shows where a set of assumptions leads."
      tabs={[
        { label: 'Chart', content: <ScenarioExplorer history={u.history} scenarios={u.scenarios} keys={keys} study={p} initial="iea-steps" /> },
        { label: 'Comparison', content: <DataTable rows={ends} columns={scenarioColumns} rowKey={(s) => s.id} /> },
      ]}
    />
    <AboutData>
      <li>Useful energy is what is left after waste heat: electricity counts 90% of generation, coal and gas burnt directly about half, oil under a third and traditional biomass a quarter. On this measure electricity weighs more than in primary energy, so solar&apos;s share is higher than the usual primary-energy figure.</li>
      <li>{p.estimateYear} is an estimate: {p.lastActual} grown by world power generation by source from January to {new Date(`${p.electricityThrough}-01`).toLocaleString('en-US', { month: 'long' })} against the same months a year earlier (<a href={p.ember} target="_blank" rel="noreferrer">Ember</a>), and the projected change in coal, oil and gas use (<a href={p.gcb} target="_blank" rel="noreferrer">Global Carbon Budget</a>).</li>
      <li>The scenarios come from <a href={p.iea} target="_blank" rel="noreferrer">IEA World Energy Outlook 2026</a>, <a href={p.bp} target="_blank" rel="noreferrer">bp Energy Outlook 2025</a> and <a href={p.way} target="_blank" rel="noreferrer">Way et al. (2022)</a>. Each is converted with the same factors as the history and joins the {p.estimateYear} estimate in a straight line by {p.blendEnd}; published years are joined in straight lines.</li>
      <li>Hydrogen and other fuels made from power or fuel carry energy rather than produce it, so their useful energy is counted under what made them, and the power or fuel used to make them is not counted twice. In the Way et al. scenarios we credit these fuels to nuclear, wind and solar in proportion to their power, not to hydro or bioenergy, which rivers and land limit.</li>
      <li>The scenarios model costs, policies and demand; Way et al. and the IEA include batteries and hydrogen for backup power. None models the supply of materials such as copper and lithium.</li>
      <li>Figures before 1965 come from decade estimates, joined in straight lines between them. History: <a href={p.owid} target="_blank" rel="noreferrer">Our World in Data</a> (Vaclav Smil, Energy Institute and Ember data).</li>
    </AboutData>
  </>;
}

// Nuclear power by country. Five lines for the largest and most changed producers, the change since the base year for
// every country with figures in both years, and nuclear's share of each country's electricity.
const NUCLEAR_LINES = [
  { name: 'United States', colour: '#154275' },
  { name: 'China', colour: '#c84c04' },
  { name: 'France', colour: '#28a197' },
  // Amber keeps Japan apart from the others for colour-blind readers; its label uses a darker amber for contrast.
  { name: 'Japan', colour: '#e69f00', ink: '#8a5d00' },
  { name: 'Germany', colour: '#0b0c0c' },
];
function NuclearInsight({ page }) {
  const n = page.nuclear, p = n.study, last = p.last, base = n.base;
  const at = (c, y) => (y >= c.first && y <= c.last ? c.twh[y - c.first] : null);
  const shareAt = (c, y) => (y >= c.first && y <= c.last ? c.share[y - c.first] : null);
  const country = (name) => n.countries.find((c) => c.name === name);
  const twh = (v) => (v == null ? 'No data' : `${number(Math.round(v * (Math.abs(v) < 10 ? 10 : 1)) / (Math.abs(v) < 10 ? 10 : 1))} TWh`);
  const signedTwh = (v) => `${v < 0 ? '−' : '+'}${number(Math.round(Math.abs(v)))} TWh`;
  const pc = (v) => (v == null ? 'No data' : `${v < 1 && v > 0 ? v.toFixed(1) : Math.round(v)}%`);
  const change = (name) => at(country(name), last) - at(country(name), base);
  const world = (y) => n.world.find((w) => w.year === y);
  const wLast = world(last), wBase = world(base), wFirst = n.world[0];
  const china = country('China'), france = country('France');
  // The first year from which China stayed ahead of France.
  const passed = Array.from({ length: last - 1990 + 1 }, (_, i) => 1990 + i).find((y) => Array.from({ length: last - y + 1 }, (_, k) => y + k).every((k) => at(china, k) > at(france, k)));
  const series = NUCLEAR_LINES.map((l) => ({ label: l.name, colour: l.colour, ink: l.ink, points: Array.from({ length: last - p.first + 1 }, (_, i) => p.first + i).map((y) => [`${y}-01-01`, at(country(l.name), y)]).filter(([, v]) => v != null) }));
  const changes = n.countries.filter((c) => at(c, base) != null && at(c, last) != null && Math.abs(at(c, last) - at(c, base)) >= 1).map((c) => ({ name: c.name, change: at(c, last) - at(c, base) })).sort((a, b) => b.change - a.change);
  const shares = n.countries.filter((c) => shareAt(c, last) > 0).map((c) => ({ name: c.name, value: shareAt(c, last), base: shareAt(c, base) })).sort((a, b) => b.value - a.value);
  const years = [1990, 2000, base, 2020, last];
  const source = <p className="chart-note">Source: <a href={p.emberPage} target="_blank" rel="noreferrer">Ember</a> yearly electricity data, CC BY 4.0; <a href={p.eiaPage} target="_blank" rel="noreferrer">EIA</a> for the US before 2000.</p>;
  const download = <><p className="download-intro">Nuclear power generation in TWh and its share of electricity generation for every country with reactors, each year since {p.first}, and the world since {wFirst.year}, as a CSV file.</p><Download file="nuclear-power-by-country.csv" common={page.common} /></>;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">China generated {twh(at(china, last))} of nuclear power in {last}, {twh(change('China'))} more than in {base}. Japan generated {twh(-change('Japan'))} less and Germany, which closed its last reactors in 2023, {twh(-change('Germany'))} less. World nuclear generation rose {Math.round((wLast.twh / wBase.twh - 1) * 100)}% over the same years.</p></div>
    <ChartCard
      id="nuclear-largest"
      title="Nuclear power generation in five countries"
      description={`China passed France in ${passed} and is second only to the US. Japan shut its reactors after the Fukushima accident in 2011 and has restarted some of them.`}
      tabs={[
        { label: 'Chart', content: <LineChart series={series} format={twh} axis={(v) => `${number(v)}`} yTitle="TWh a year" yearly gapDays={400} label={`Nuclear power generation each year from ${p.first} to ${last}: ${series.map((s) => `${s.label} ${twh(s.points.at(-1)[1])}`).join(', ')} in ${last}.`} /> },
        { label: 'Every country', short: 'Countries', content: <ShowMore total={n.countries.length} initial={15} step={40} noun="countries">{(k) => <DataTable rows={n.countries.slice(0, k)} columns={[{ key: 'name', header: 'Country', render: (c) => c.name }, ...years.map((y, i) => ({ key: String(y), header: String(y), align: 'right', hideBelow: i > 0 && i < 3 ? 'sm' : undefined, render: (c) => (at(c, y) == null ? '–' : number(Math.round(at(c, y)))) }))]} rowKey={(c) => c.name} />}</ShowMore> },
        { label: 'Download', content: download },
      ]}
      footer={source}
    />
    <ChartCard
      id="nuclear-change"
      title={`Change in nuclear power generation, ${base} to ${last}`}
      description={`Every country with figures for both years, except changes under 1 TWh. Ukraine is left out: its figures stop in 2022.`}
      tabs={[
        { label: 'Chart', content: <Co2Ranges rows={changes} min={-250} max={450} step={100} format={signedTwh} tick={(v) => (v ? `${v < 0 ? '−' : '+'}${Math.abs(v)}` : '0')} fill={(r) => (r.change < 0 ? SERIES_COLOURS[1] : SERIES_COLOURS[0])} nameWidth={170} valueWidth={88} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={changes} columns={[{ key: 'name', header: 'Country', render: (r) => r.name }, { key: 'base', header: String(base), align: 'right', render: (r) => twh(at(country(r.name), base)) }, { key: 'last', header: String(last), align: 'right', render: (r) => twh(at(country(r.name), last)) }, { key: 'change', header: 'Change', align: 'right', render: (r) => signedTwh(r.change) }]} rowKey={(r) => r.name} /> },
      ]}
      footer={source}
    />
    <ChartCard
      id="nuclear-share"
      title={`Share of electricity from nuclear power, ${last}`}
      description={`Nuclear plants made ${pc(shareAt(france, last))} of France's electricity, ${pc(shareAt(country('United States'), last))} of the US's and ${pc(shareAt(china, last))} of China's. Worldwide the share was ${pc(wLast.share)}.`}
      tabs={[
        { label: 'Chart', content: <ValueBars rows={[...shares, { name: 'World', value: wLast.share, colour: '#8a9195' }].sort((a, b) => b.value - a.value)} colour={SERIES_COLOURS[0]} format={pc} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={shares} columns={[{ key: 'name', header: 'Country', render: (r) => r.name }, { key: 'base', header: String(base), align: 'right', render: (r) => pc(r.base) }, { key: 'value', header: String(last), align: 'right', render: (r) => pc(r.value) }]} rowKey={(r) => r.name} /> },
      ]}
      footer={source}
    />
    <ChartCard
      id="nuclear-world"
      title="World nuclear power generation"
      description={`${twh(wLast.twh)} in ${last}. Its share of the world's electricity fell from ${pc(wFirst.share)} in ${wFirst.year} to ${pc(wLast.share)}, as other sources grew faster.`}
      tabs={[
        { label: 'TWh', content: <LineChart series={[{ label: 'World', points: n.world.map((w) => [`${w.year}-01-01`, w.twh]) }]} format={twh} axis={(v) => number(v)} yTitle="TWh a year" yearly zero gapDays={400} label={`World nuclear power generation each year from ${wFirst.year} to ${last}, ${twh(wLast.twh)} in ${last}.`} /> },
        { label: 'Share of electricity', short: 'Share', content: <LineChart series={[{ label: 'World', points: n.world.map((w) => [`${w.year}-01-01`, w.share]) }]} format={(v) => `${v.toFixed(1)}%`} axis={(v) => `${v}%`} yTitle="Share of generation" yearly zero gapDays={400} label={`Nuclear share of world electricity generation, ${pc(wFirst.share)} in ${wFirst.year} and ${pc(wLast.share)} in ${last}.`} /> },
      ]}
      footer={source}
    />
    <AboutData>
      <li>Ember compiles each country&apos;s official statistics. Some report gross output, others net: France&apos;s {twh(at(france, last))} is gross, and its grid operator reports 373 TWh net.</li>
      <li>Ukraine&apos;s figures stop in 2022; the world total includes Ember&apos;s estimate for it since. Figures for Switzerland, Pakistan, South Africa and Armenia start in 2000.</li>
    </AboutData>
  </>;
}

// The largest source of electricity in each state since 1990, the states each source leads, every state's full mix and
// the electricity that crosses state lines.
function StateGenerationInsight({ page }) {
  const g = page.generation, p = g.study, { keys, periods, states } = g, last = periods.length - 1;
  const now = countLeads(states, keys, last), then = countLeads(states, keys, 0);
  const latest = spanLabel('latest', p.through);
  const state = (code) => states.find((s) => s.code === code);
  const only = (key) => states.filter((s) => s.code !== 'DC' && mixOf(s.rows[last], keys).top.key === key).map((s) => s.name);
  const led = (key) => (now[key] === 1 ? only(key)[0] : `${spell(now[key])} states`);
  const maine = periods.filter((q, i) => mixOf(state('ME').rows[i], keys).top.key === 'biomass').join(' and ');
  const ca = mixOf(state('CA').rows[last], keys), caLarge = mixOf(state('CA').rows[last], keys, false), nv = mixOf(state('NV').rows[last], keys);
  const inShare = (row, key) => whole(row.ranked.find((r) => r.key === key).share);
  // Net electricity from other states in the flow year, against everything the state had: its own generation plus what
  // came in from other states and abroad.
  const fi = periods.indexOf(p.flowYear);
  const flows = states.filter((s) => s.flow).map((s) => { const made = mixOf(s.rows[fi], keys, false).total; return { name: s.name, code: s.code, change: s.flow.inflow / 1000, made, abroad: s.flow.abroad / 1000, share: (s.flow.inflow / (made + s.flow.inflow + s.flow.abroad)) * 100, sent: (-s.flow.inflow / made) * 100 }; }).sort((a, b) => a.change - b.change);
  const ends = [...flows.slice(0, 8), ...flows.slice(-8)];
  const md = flows.find((f) => f.code === 'MD'), wy = flows.find((f) => f.code === 'WY');
  const signedTwh = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v) < 9.5 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))} TWh`;
  const download = <><p className="download-intro">Electricity generation by source in GWh for every state, DC and the US, each year since {p.first} and for the {latest}, as a CSV file.</p><Download file="largest-electricity-source-by-state.csv" common={page.common} /></>;
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Natural gas was the largest source of electricity in {now.gas} states in the {latest}, and coal in {spell(now.coal)}. In {p.first} coal led in {then.coal} states and gas in {spell(then.gas)}. Wind now leads in {led('wind')}, hydro in {spell(now.hydro)}, nuclear in {spell(now.nuclear)}, oil in {led('oil')} and, counting rooftop panels, solar in {led('solar')}.</p></div>
    <ChartCard
      id="generation-map"
      title="Most produced type of electricity in each state"
      description={`Shares of what the state generates, not of what it uses: Maryland got ${whole(md.share)} of its electricity from other states in ${p.flowYear}.`}
      tabs={[
        { label: 'Chart', content: <SourceMap states={states} keys={keys} periods={periods} through={p.through} href={(s) => stateUrl(s.slug)} /> },
        { label: 'Tabular data', short: 'Tabular', content: <LeaderTable states={states} keys={keys} periods={periods} /> },
        { label: 'Download', content: download },
      ]}
    />
    <ChartCard
      id="generation-counts"
      title={`Number of states led by each source, ${p.first} to ${p.through.slice(0, 4)}`}
      description={`Each column is a year and adds up to the 50 states. The last is the ${latest}. Biomass, in beige, led in Maine in ${maine}.`}
      tabs={[
        { label: 'Chart', content: <LeaderCounts states={states} keys={keys} periods={periods} through={p.through} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={periods.length} initial={15} noun="years">{(n) => <DataTable rows={periods.map((q, i) => ({ q, n: countLeads(states, keys, i) })).reverse().slice(0, n)} rowKey={(r) => r.q} columns={[{ key: 'year', header: 'Year', render: (r) => spanLabel(r.q, p.through) }, ...['coal', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'oil', 'biomass'].map((k) => ({ key: k, header: SOURCE[k].name, align: 'right', render: (r) => r.n[k] }))]} />}</ShowMore> },
      ]}
    />
    <ChartCard
      id="generation-mix"
      title={`Electricity generation by source in each state, ${latest}`}
      description="Shares of the electricity generated in the state. The right column is the total in terawatt-hours."
      tabs={[{ label: 'Chart', content: <StateMix states={states} us={g.us} keys={keys} /> }]}
    />
    <ChartCard
      id="generation-flows"
      title={`Net electricity received from other states, ${p.flowYear}`}
      description={`The eight largest net senders and receivers. Wyoming sent out ${whole(wy.sent)} of what it generated.`}
      tabs={[
        { label: 'Chart', content: <Co2Ranges rows={ends} min={-100} max={66} step={20} format={signedTwh} tick={(v) => (v ? `${v < 0 ? '−' : '+'}${Math.abs(v)}` : '0')} fill={(r) => (r.change < 0 ? SERIES_COLOURS[0] : SERIES_COLOURS[1])} nameWidth={130} valueWidth={84} /> },
        { label: 'Every state', short: 'States', content: <ShowMore total={flows.length} initial={15} noun="states">{(n) => <DataTable rows={flows.slice(0, n)} rowKey={(r) => r.code} columns={[{ key: 'name', header: 'State', render: (r) => r.name }, { key: 'made', header: 'Generated by large plants, TWh', align: 'right', render: (r) => terawatt(r.made) }, { key: 'net', header: 'Net from other states', align: 'right', render: (r) => signedTwh(r.change) }, { key: 'abroad', header: 'Net from abroad', align: 'right', hideBelow: 'sm', render: (r) => (Math.abs(r.abroad) < 0.05 ? '0' : signedTwh(r.abroad)) }]} />}</ShowMore> },
      ]}
    />
    <AboutData>
      <li>The map shows where electricity is generated, not where it is used. Hoover Dam counts in both Arizona and Nevada, each with its own turbines, and hydro made {inShare(nv, 'hydro')} of Nevada&apos;s electricity.</li>
      <li>Solar includes rooftop and other small panels, which EIA estimates from {p.roofFrom} and reports outside its state totals. Counting large plants only, {SOURCE[caLarge.top.key].name.toLowerCase()} leads in California with {whole(caLarge.top.share)}, against {whole(ca.top.share)} for solar when all panels count.</li>
      <li>Years to {p.last} are final. The {latest} come from EIA&apos;s monthly survey and will be revised; close states such as Colorado, Oklahoma and Wisconsin can change places.</li>
      <li>Counts cover the 50 states. DC is on the map, but generates less in a year than a single large plant.</li>
      <li>Oil is petroleum burned in power plants, mostly fuel oil and diesel, and petroleum coke. Biomass is wood, landfill gas and waste. Other is geothermal, industrial gases, storage and small amounts EIA withholds by source. Alaska and Hawaii have no link to other states.</li>
      <li>Sources: EIA <a href={p.annual} target="_blank" rel="noreferrer">state electricity data</a>, <a href={p.monthly} target="_blank" rel="noreferrer">Electric Power Monthly</a> and <a href={p.seds} target="_blank" rel="noreferrer">State Energy Data System</a>.</li>
    </AboutData>
  </>;
}

// A full tank as a share of a month's take-home pay. The US is the story (orange), the EU average grey, countries blue.
function FullTankInsight({ page }) {
  const { rows, study: p, from, to, world, worldStudy: w } = page.tank;
  const us = rows.find((r) => r.code === 'US'), countries = rows.filter((r) => r.code !== 'US' && r.code !== 'EU27_2020');
  const least = countries[0], most = countries.at(-1);
  const share = (v) => `${v.toFixed(1)}%`;
  const amount = (r, v) => `${r.code === 'US' ? '$' : '€'}${number(Math.round(v))}`;
  const colour = (r) => ({ US: SERIES_COLOURS[1], EU27_2020: '#8a9195' })[r.code] ?? SERIES_COLOURS[0];
  const shares = (fuel) => rows.map((r) => ({ name: r.name, value: r[fuel].share, colour: colour(r) })).sort((a, b) => a.value - b.value);
  const extremes = (value) => { const s = [...countries].sort((a, b) => value(a) - value(b)); return [s[0], s.at(-1)]; };
  const [cheap, dear] = extremes((r) => r.gas.tank), [low, high] = extremes((r) => r.pay);
  const euros = (value) => countries.map((r) => ({ name: r.name, value: value(r) }));
  const eu = rows.find((r) => r.code === 'EU27_2020');
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Filling a {TANK_LITERS}-liter ({TANK_GALLONS.toFixed(1)}-gallon) tank with gas takes {share(us.gas.share)} of average monthly take-home pay in the US and {share(eu.gas.share)} in the EU, where it runs from {share(least.gas.share)} in {least.name} to {share(most.gas.share)} in {most.name}.</p></div>
    <ChartCard
      id="tank-world"
      title="Share of monthly pay before tax by country, worldwide"
      description={`The tank holds ${TANK_LITERS}\u00a0liters in every country.`}
      tabs={[
        { label: 'Chart', content: <TankMap rows={world} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={world.length} initial={20} step={100} noun="countries">{(n) => <DataTable rows={world.slice(0, n)} rowKey={(r) => r.code} columns={[
          { key: 'name', header: 'Country', render: (r) => r.name },
          { key: 'average', header: 'Average pay', align: 'right', render: (r) => worldShare(r.average.share) },
          { key: 'median', header: 'Median pay', align: 'right', render: (r) => (r.median ? worldShare(r.median.share) : '–') },
          { key: 'year', header: 'Year of average pay', align: 'right', hideBelow: 'sm', render: (r) => r.average.year },
        ]} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">The cost of a tank of gas as a share of average pay in {world.length} countries and of median pay in {world.filter((r) => r.median).length}, with the year of the pay figure, as a CSV file.</p><Download file="full-tank-share-of-pay-world.csv" common={page.common} /></> },
      ]}
      footer={<p className="chart-note">Gas prices outside the US and the EU: <a href={w.openvan} target="_blank" rel="noreferrer">OpenVan.camp</a>, CC BY 4.0, {dateLabel(w.priceDate)}.</p>}
    />
    <ChartCard
      id="tank-share"
      title="Share of monthly take-home pay, US and EU"
      date={`Average prices, ${dateLabel(from)} to ${dateLabel(to)}`}
      tabs={[
        { label: 'Gas', content: <ValueBars rows={shares('gas')} colour={SERIES_COLOURS[0]} format={share} /> },
        { label: 'Diesel', content: <ValueBars rows={shares('diesel')} colour={SERIES_COLOURS[0]} format={share} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={rows} rowKey={(r) => r.code} columns={[
          { key: 'name', header: 'Country', render: (r) => r.name },
          { key: 'gas', header: 'Gas', align: 'right', render: (r) => share(r.gas.share) },
          { key: 'diesel', header: 'Diesel', align: 'right', render: (r) => share(r.diesel.share) },
          { key: 'gasTank', header: 'Tank of gas', align: 'right', hideBelow: 'sm', render: (r) => amount(r, r.gas.tank) },
          { key: 'dieselTank', header: 'Tank of diesel', align: 'right', hideBelow: 'sm', render: (r) => amount(r, r.diesel.tank) },
          { key: 'pay', header: 'Monthly pay', align: 'right', hideBelow: 'sm', render: (r) => amount(r, r.pay) },
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Take-home pay, and the cost and share of pay of a tank of gas and of diesel, for the US, the EU and its 27 countries, as a CSV file.</p><Download file="full-tank-share-of-pay.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="tank-pay"
      title="Take-home pay and the price of a full tank in EU countries"
      description={`Pay differs more than fuel prices do. It runs from ${amount(low, low.pay)} a month in ${low.name} to ${amount(high, high.pay)} in ${high.name}, a tank of gas from ${amount(cheap, cheap.gas.tank)} in ${cheap.name} to ${amount(dear, dear.gas.tank)} in ${dear.name}. Both charts list countries by the share of pay a tank takes, lowest first.`}
      tabs={[
        { label: 'Monthly pay', content: <ValueBars rows={euros((r) => r.pay)} colour={SERIES_COLOURS[0]} format={(v) => amount({}, v)} /> },
        { label: 'Full tank', content: <ValueBars rows={euros((r) => r.gas.tank)} colour={SERIES_COLOURS[0]} format={(v) => amount({}, v)} /> },
      ]}
    />
    <AboutData>
      <li>Take-home pay is for a single person without children on the average full-time wage in {p.year}, after income tax and social contributions. Average pay is above what the typical worker earns.</li>
      <li>US pay comes from the OECD and EU pay from Eurostat, which use the same definition but separate models. Health insurance premiums are not deducted from US pay.</li>
      <li>US and EU prices are national averages at the pump including taxes, over the latest four weeks that every country has reported.</li>
      <li>The world map uses pay before tax, because take-home pay is not published for most countries, so its shares are lower than those in the bar charts. Average pay is the average full-time wage in the OECD and the EU. Elsewhere, and for median pay, it covers all employees, part-time workers included. In China it covers urban private companies; state-owned and other firms pay more. Surveys differ between countries, so compare the bands, not the decimals.</li>
      <li>Prices are divided by pay in the same currency. On the map, pay from {w.oldest} to {w.payYear - 1} is raised with consumer prices to {w.payYear}, using IMF figures.</li>
      <li>Prices on the map are for standard gasoline at the pump, and for Indonesia the subsidized grade most drivers buy. Cheaper rationed fuel is not counted, except in Malaysia, where citizens pay a fixed price.</li>
      <li>Gas is regular in the US and Euro-super 95, the standard grade, in the EU.</li>
      <li>The tank is the same size everywhere. The chart does not show how much people drive or how much fuel their cars use.</li>
      <li>Sources: EIA <a href="https://www.eia.gov/petroleum/gasdiesel/" target="_blank" rel="noreferrer">weekly fuel prices</a>, European Commission <a href="https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" target="_blank" rel="noreferrer">Weekly Oil Bulletin</a>, Eurostat <a href={p.eurostatPage} target="_blank" rel="noreferrer">net earnings</a>, OECD <a href={p.oecdPage} target="_blank" rel="noreferrer">Taxing Wages</a>, ILO <a href={w.ilo} target="_blank" rel="noreferrer">earnings</a>, OpenVan.camp, and national statistics offices for pay in Armenia, China, Georgia, Kenya, Malaysia, Moldova, Pakistan, Russia, South Africa, Taiwan and Ukraine.</li>
    </AboutData>
  </>;
}

// Electricity use per person in every state since 1960, who uses it, why North Dakota's rose and California's did not, and
// home use against the price homes pay.
function ElectricityUseInsight({ page }) {
  const { states, study: p } = page.use, last = p.last;
  const get = (code) => states.find((s) => s.code === code), at = (code, y) => get(code).rows[y - p.first];
  const nd = at('ND', last), ca = at('CA', last), gap = allUse(nd) - allUse(ca), part = (k) => whole(((nd[k] - ca[k]) / gap) * 100);
  const nd10 = at('ND', 2010), round100 = (v) => number(Math.round(v / 100) * 100);
  const by = (value) => states.filter((s) => s.code !== 'US').sort((a, b) => value(b) - value(a));
  const homes = by((s) => s.rows.at(-1)[0]), cheap = by((s) => -s.price).slice(0, 10), dear = by((s) => s.price).slice(0, 10);
  const mean = (list) => list.reduce((t, s) => t + s.rows.at(-1)[0], 0) / list.length;
  const link = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  const years = [p.first, 1980, 2000, 2010, 2020, last];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">North Dakota used {round100(allUse(nd))} kWh of electricity per person in {last}, {spell(Math.round(allUse(nd) / allUse(ca)))} times as much as California. In {p.first} it used half as much. Most of the gap is oil fields, data centers and other business use, not homes.</p></div>
    <ChartCard
      id="use-states"
      title="Electricity use per person in every state"
      description="All electricity sold to homes, businesses and industry, divided by population. Each grey line is a state."
      tabs={[
        { label: 'Chart', content: <UseLines states={states} study={p} /> },
        { label: 'Tabular data', short: 'Tabular', content: <UseTable states={states} study={p} /> },
        { label: 'Download', content: <><p className="download-intro">Electricity use per person in homes, businesses and industry for every state, DC and the US, each year from {p.first} to {last}, as a CSV file.</p><Download file="electricity-use-per-person-by-state.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="use-kinds"
      title={`Who uses the electricity, ${last}`}
      description={`kWh per person. Homes make up ${part(0)} of the gap between North Dakota and California, businesses ${part(1)} and industry about half. Counting homes alone, ${homes[0].name} uses the most and North Dakota is ${['first', 'second', 'third', 'fourth', 'fifth'][homes.findIndex((s) => s.code === 'ND')]}.`}
      tabs={[
        { label: 'Chart', content: <UseBars states={states} /> },
        { label: 'Tabular data', short: 'Tabular', content: <UseTable states={states} study={p} /> },
      ]}
    />
    <ChartCard
      id="use-nd"
      title="Electricity use per person in North Dakota"
      description={`Homes use about as much per person as in 2010. Industry uses ${(nd[2] / nd10[2]).toFixed(1)} times as much and businesses ${(nd[1] / nd10[1]).toFixed(1)} times.`}
      tabs={[
        { label: 'Chart', content: <LineChart series={KINDS.map((k, i) => ({ label: k.label, colour: k.colour, ink: k.ink, points: get('ND').rows.map((r, n) => [`${p.first + n}-01-01`, r[i]]) }))} format={kwh} axis={number} yTitle="kWh a year per person" yearly zero gapDays={400} label={`North Dakota, electricity per person each year from ${p.first} to ${last}. In ${last}: ${KINDS.map((k, i) => `${k.label.toLowerCase()} ${kwh(nd[i])}`).join(', ')}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={years} rowKey={(y) => y} columns={[{ key: 'year', header: 'Year', render: (y) => y }, ...KINDS.map((k, i) => ({ key: k.label, header: k.label, align: 'right', render: (y) => number(at('ND', y)[i]) }))]} /> },
      ]}
    />
    <section className="use-why">
      <SectionHeading>What is behind the gap</SectionHeading>
      <div className="use-why__grid">
        <div><h3>Oil and gas</h3><p>Drilling in the Bakken oil field {link('https://www.eia.gov/todayinenergy/detail.php?id=11171', 'drove industrial demand')} in North Dakota. {link('https://insideenergy.org/2015/08/14/in-the-bakken-oilfield-an-explosion-in-electricity-demand/', 'Pipelines, gas compressors and processing plants')} use the most power. {link(p.utilities, 'Two oil-country co-ops')} account for {whole(p.oil.share * 100)} of the growth in the state&apos;s industrial sales since {p.oil.base}.</p></div>
        <div><h3>Data centers</h3><p>Large ones opened from 2022 near {link('https://www.newsdakota.com/?p=290164', 'Jamestown')}, {link('https://www.nodakelectric.com/nodak-brings-data-mining-prairie', 'Grand Forks')}, {link('https://finance.yahoo.com/news/mdu-resources-subsidiary-receives-regulatory-214000654.html', 'Ellendale')} and {link('https://www.governor.nd.gov/news/burgum-one-worlds-largest-data-centers-locate-williston-area-industry-targets-growth-nd', 'Williston')}, several of them built to mine cryptocurrency. The {link(p.utilities, 'four utilities')} that supply them account for {whole(p.dataCenters.share * 100)} of the growth in business sales since {p.dataCenters.base}.</p></div>
        <div><h3>California</h3><p>Use per person is {whole((1 - allUse(ca) / allUse(at('CA', 1980))) * 100)} lower than in 1980, while the US average is {whole((allUse(at('US', last)) / allUse(at('US', 1980)) - 1) * 100)} higher. {link('https://www.energy.ca.gov/data-reports/energy-almanac/california-electricity-data/rosenfeld-curve', 'The state credits')} its efficiency rules. {link('https://www.nber.org/papers/w19123', 'One study')} puts about 90% of the apparent savings in homes down to the mild climate, household differences and Americans moving to warmer states. It also has little heavy industry.</p></div>
      </div>
    </section>
    <ChartCard
      id="use-price"
      title={`Home electricity price and use by state, ${last}`}
      description={`Homes use less where power costs more. The ten cheapest states average ${round100(mean(cheap))} kWh per person and the ten most expensive ${round100(mean(dear))}. Price is not the only reason: weather and heating differ too.`}
      tabs={[
        { label: 'Chart', content: <PriceAgainstUse states={states} /> },
        { label: 'Tabular data', short: 'Tabular', content: <PriceTable states={states} /> },
      ]}
      footer={<p className="chart-note">Latest prices: <a href={`${BASE}/electricity`}>electricity prices by state</a>.</p>}
    />
    <AboutData>
      <li>These are sales from the grid. Power that homes make and use themselves, such as from rooftop solar, is not counted. Home panels in California made about {number(get('CA').solar)} kWh per person in {last}. Adding all of it to grid use would still leave California&apos;s homes among the five lowest.</li>
      <li>A state with few people and large industry ranks high on use per person. That says little about how its residents live.</li>
      <li>Most data centers count as businesses. Trains and transit are counted with businesses too. Utilities sometimes move customers between groups, which can cause jumps in a single year.</li>
      <li>Figures to {p.sedsLast} come from EIA&apos;s {link(p.seds, 'State Energy Data System')}. {last} is {link(p.eia861, 'EIA sales by state')} divided by the {link(p.census, 'Census Bureau')} population estimate. Solar is an {link(p.solar, 'EIA estimate')}.</li>
    </AboutData>
  </>;
}

// Wholesale electricity prices in Europe through the day: a map that plays, the hours below zero, and one country's day.
function EuropePowerInsight({ page }) {
  const e = page.power, y = e.thisYear;
  const day = Array.from({ length: 24 }, (_, h) => meanOf(e.countries.map((c) => c.years[y]?.[h])));
  const low = day.indexOf(Math.min(...day)), high = day.indexOf(Math.max(...day));
  const ranked = e.countries.filter((c) => c.below[y] != null).sort((a, b) => b.below[y] - a.below[y]), [first, second] = ranked;
  const years = [y - 7, y - 3, y - 2, y - 1, y];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">Across {e.countries.filter((c) => c.years[y]).length} countries, power was cheapest at {hourLabel(low)} in {y}, at {euros(day[low])} per megawatt-hour on average, and most expensive at {hourLabel(high)}, at {euros(day[high])}.</p></div>
    <ChartCard
      id="europe-power-map"
      title="Day-ahead electricity price by country"
      description="Euros per megawatt-hour at each hour, Central European Time."
      tabs={[
        { label: 'Map', content: <PowerMap power={e} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={e.countries.filter((c) => c.years[y]).length} initial={15} noun="countries">{(n) => <DataTable rows={e.countries.filter((c) => c.years[y]).slice(0, n)} rowKey={(c) => c.code} columns={[{ key: 'name', header: `Average in ${y}`, render: (c) => c.name }, ...[3, 8, low, high].map((h, i) => ({ key: String(h), header: hourLabel(h), align: 'right', hideBelow: i < 1 ? 'sm' : undefined, render: (c) => euros(c.years[y][h]) }))]} />}</ShowMore> },
      ]}
    />
    <ChartCard
      id="europe-power-below-zero"
      title="Hours with prices below zero"
      description={`${first.name} had ${first.below[y]} such hours in ${y} and ${second.name} ${second.below[y]}. Producers pay to feed in power during these hours.`}
      tabs={[
        { label: 'Chart', content: <BelowZero power={e} bars={ValueBars} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={ranked.length} initial={15} noun="countries">{(n) => <DataTable rows={ranked.slice(0, n)} rowKey={(c) => c.code} columns={[{ key: 'name', header: 'Country', render: (c) => c.name }, ...years.map((v, i) => ({ key: String(v), header: String(v), align: 'right', hideBelow: i < 2 ? 'sm' : undefined, render: (c) => c.below[v] ?? '–' }))]} />}</ShowMore> },
        { label: 'Download', content: <><p className="download-intro">Hours below zero in each country and year since {e.years[0]}, as a CSV file.</p><Download file={`${page.slug}.csv`} common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="europe-power-day"
      title="Average price by hour of the day"
      description={`Euros per megawatt-hour in ${y - 7}, ${y - 3} and ${y}, Central European Time.`}
      tabs={[{ label: 'Chart', content: <HourLines power={e} /> }]}
    />
    <AboutData>
      <li>These are wholesale prices, set in a daily auction for each hour of the next day. Household bills also include grid fees, taxes and supplier costs.</li>
      <li>€100 per megawatt-hour is 10 cents per kilowatt-hour.</li>
      <li>Most markets have set prices every 15 minutes since October 2025. We average the four prices in each hour.</li>
      <li>European averages give every country the same weight.</li>
      <li>Italy, Norway, Sweden and Denmark have several price zones. We show the national average, so prices in a single zone can be far higher or lower.</li>
      <li>Hatched countries have prices for less than 95% of the period. British prices arrive several days late.</li>
      <li>Moldova is left out because its prices look unreliable.</li>
      <li>Sources: {EMBER_PRICES} (CC BY 4.0), prices to {longDate(e.through)}; Bundesnetzagentur | {SMARD} (CC BY 4.0), prices for Germany, Austria and Luxembourg since October 2025; Natural Earth, map outlines.</li>
    </AboutData>
  </>;
}

// China's coal use against every other country since 1965, use per person, who burned the most since 1850, and what
// China uses its coal for.
function ChinaCoalInsight({ page }) {
  const { study: p, world, countries, shares } = page.coal, last = p.last;
  const get = (name) => countries.find((c) => c.name === name), china = get('China'), us = get('United States');
  const share = china.twh.map((v, i) => (v / world.twh[i]) * 100), rest = world.twh.map((v, i) => v - china.twh[i]);
  const passed = p.first + share.findIndex((v) => v > 50), restPeak = Math.max(...rest);
  const passedUs = p.first + china.mwh.findIndex((v, i) => v > us.mwh[i]), usPeak = Math.max(...us.mwh);
  const lead = (name) => shares.find((s) => s.name === name).share;
  const ledFrom = p.shareFirst + lead('China').findIndex((v, i) => v > lead('United States')[i]);
  const since2000 = 2000 - p.first, growth = (china.twh.at(-1) - china.twh[since2000]) / (world.twh.at(-1) - world.twh[since2000]);
  const { total, power, met } = p.iea, use = (v) => (v / total) * 100;
  const link = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  const uses = [
    { name: 'Power plants', value: power, colour: SERIES_COLOURS[1], ink: '#fff', lines: ['Power', 'plants'] },
    { name: 'Steelmaking', value: met, colour: '#e8a27a', ink: '#0b0c0c', lines: ['Steelmaking'] },
    { name: 'Other industry, chemicals and heating', value: total - power - met, colour: '#d3d5d6', ink: '#0b0c0c', lines: ['Other industry,', 'chemicals', 'and heating'] },
  ];
  return <>
    <div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">China burned {whole(share.at(-1))} of the world&apos;s coal in {last}, up from {whole(share[0])} in {p.first}. It has used more than all other countries combined since {passed}. Per person, it uses {(china.mwh.at(-1) / us.mwh.at(-1)).toFixed(1)} times as much as the US.</p></div>
    <ChartCard
      id="coal-world"
      title="Coal use in China and all other countries"
      description={`China accounts for ${whole(growth * 100)} of the world's growth since 2000. Use in all other countries together peaked in ${p.first + rest.indexOf(restPeak)} and is ${whole((1 - rest.at(-1) / restPeak) * 100)} lower now. For 2026 the IEA expects China to use 0.3% less coal and India 7% more.`}
      tabs={[
        { label: 'Chart', content: <CoalLines countries={countries} world={world} study={p} /> },
        { label: 'Tabular data', short: 'Tabular', content: <CoalTable countries={countries} world={world} study={p} /> },
        { label: 'Download', content: <><p className="download-intro">Coal use, share of the world and use per person for the world and its {countries.length} largest coal users, each year from {p.first} to {last}, as a CSV file.</p><Download file="china-share-of-world-coal-use.csv" common={page.common} /></> },
      ]}
    />
    <ChartCard
      id="coal-person"
      title="Coal use per person"
      description={`China passed the US in ${passedUs}. Use per person in the US has fallen by ${whole((1 - us.mwh.at(-1) / usPeak) * 100)} since its peak in ${p.first + us.mwh.indexOf(usPeak)}. Goods made for export explain part of China's use: trade accounted for ${whole(p.trade.net)} of its fossil CO2 in ${p.trade.year}, down from ${whole(p.trade.peak)} in ${p.trade.peakYear}.`}
      tabs={[
        { label: 'Chart', content: <PersonLines countries={countries} world={world} study={p} /> },
        { label: 'Tabular data', short: 'Tabular', content: <CoalTable countries={countries} world={world} study={p} /> },
      ]}
    />
    <ChartCard
      id="coal-history"
      title={`Share of the world's CO2 from coal since ${p.shareFirst}`}
      description={`The UK burned most of the world's coal in ${p.shareFirst}. The US took the lead around 1890 and China in ${ledFrom}. CO2 stands in for coal use here, because the coal use data starts in ${p.first}.`}
      tabs={[
        { label: 'Chart', content: <ShareLines shares={shares} study={p} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShareTable shares={shares} study={p} /> },
      ]}
    />
    <ChartCard
      id="coal-uses"
      title={`What China uses its coal for, ${p.iea.year}`}
      description={<>Share of coal use by weight. China has a lot of coal and {link('https://www.carbonbrief.org/explainer-why-gas-plays-a-minimal-role-in-chinas-climate-strategy/', 'little gas')}. Coal made {whole(p.electricity.coal)} of its electricity in {p.electricity.year}, down from {whole(p.electricity.coalPeak)} in {p.electricity.peakYear}. Gas made {whole(p.electricity.gas)}.</>}
      tabs={[
        { label: 'Chart', content: <SharePie parts={uses.map((u) => ({ ...u, value: use(u.value) }))} label={`What China used its coal for in ${p.iea.year}: ${uses.map((u) => `${u.name.toLowerCase()} ${whole(use(u.value))}`).join(', ')}.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={uses} rowKey={(u) => u.name} columns={[{ key: 'name', header: 'Use', render: (u) => u.name }, { key: 'mt', header: 'Million tonnes', align: 'right', render: (u) => number(u.value) }, { key: 'share', header: 'Share', align: 'right', render: (u) => whole(use(u.value)) }]} /> },
      ]}
    />
    <AboutData>
      <li>TWh and MWh measure the energy in the coal, not the electricity made from it.</li>
      <li>China does not include Hong Kong or Taiwan.</li>
      <li>Sources count coal differently. In {link(p.eia, 'US government figures')}, China passed half of the world&apos;s coal use in 2009, not {passed}.</li>
      <li>The CO2 record for China starts in 1907. Countries are shown in today&apos;s borders. Counted as one country, the Soviet Union was ahead of the US in some years between 1958 and 1980.</li>
      <li>The trade figure covers all fossil fuels and cement, as there is none for coal alone.</li>
      <li>Sources: Energy Institute, Statistical Review of World Energy 2026, via {link(p.coal, 'Our World in Data')}, coal use; {link(p.population, 'United Nations')}, population, projected from 2024; {link(p.co2, 'Global Carbon Project')}, CO2; {link(p.embedded, 'Global Carbon Budget 2026')}, trade; {link(p.ieaReport, 'IEA, Coal 2026')}, uses of coal and the forecast; {link(p.ember, 'Ember')}, electricity.</li>
    </AboutData>
  </>;
}

const INSIGHT_VIEWS = { 'china-share-of-world-coal-use': ChinaCoalInsight, 'europe-power-prices-by-hour': EuropePowerInsight, 'electricity-use-per-person-by-state': ElectricityUseInsight, 'full-tank-share-of-pay': FullTankInsight, 'largest-electricity-source-by-state': StateGenerationInsight, 'nuclear-power-by-country': NuclearInsight, 'energy-inflation-2026': EnergyInflationInsight, 'world-energy-by-source': WorldEnergyInsight, 'fossil-co2-2026': FossilCo2Insight, 'data-center-grid-costs': DataCenterGridInsight, 'car-fuel-costs': CarFuelInsight, 'pjm-power-prices': PjmPricesInsight, 'investor-owned-utilities': UtilityOwnershipInsight, 'gold-top-export': GoldExportsInsight, 'eu-oil-gas-imports': EuImportsInsight, 'fuel-minutes-of-work': FuelWorkInsight };
function Insight({ page }) {
  if (page.unavailable) return <><div className="title-block"><h1 className="dk-h1">{page.title}</h1><p className="lede">The data behind this chart is not available at the moment.</p></div><p><a href={`${BASE}/insights`}>All insights</a></p></>;
  const View = INSIGHT_VIEWS[page.slug];
  return <View page={page} />;
}

// ── Europe
// An overview with a map and a ranking of any measure, then a page for each country. Prices are in euros with all taxes
// included, as Eurostat and the EU's weekly pump survey publish them.
const EUROSTAT = (table) => <a href={`https://ec.europa.eu/eurostat/databrowser/view/${table}/default/table`} target="_blank" rel="noreferrer">Eurostat</a>;
const OIL_BULLETIN = <a href="https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" target="_blank" rel="noreferrer">EU Weekly Oil Bulletin</a>;
const EMBER_PRICES = <a href="https://ember-energy.org/data/european-wholesale-electricity-price-data" target="_blank" rel="noreferrer">Ember</a>;
const EMBER_MIX = <a href="https://ember-energy.org/data/monthly-electricity-data/" target="_blank" rel="noreferrer">Ember</a>;
const SMARD = <a href="https://www.smard.de/en" target="_blank" rel="noreferrer">SMARD.de</a>;
const yearNote = (f) => (f.yearChange == null ? 'No figure a year ago' : <><ChangeTag value={f.yearChange} size="small" /> on a year ago</>);
// The four prices people pay, for a country or the EU.
const priceFigures = (e) => [
  e.electricity && { label: 'Home electricity', date: halfLabel(e.electricity.date), value: `${eur(e.electricity.value)} a kWh`, note: yearNote(e.electricity) },
  e.gas && { label: 'Home natural gas', date: halfLabel(e.gas.date), value: `${eur(e.gas.value, 3)} a kWh`, note: yearNote(e.gas) },
  e.petrol && { label: 'Petrol', date: `Week of ${dateLabel(e.petrol.date)}`, value: `${eur(e.petrol.value)} a litre`, note: yearNote(e.petrol) },
  e.diesel && { label: 'Diesel', date: `Week of ${dateLabel(e.diesel.date)}`, value: `${eur(e.diesel.value)} a litre`, note: yearNote(e.diesel) },
];

function Europe({ page }) {
  const { eu, countries, dates } = page, available = Object.keys(MEASURES).filter((k) => dates[k] && countries.some((c) => c[k] != null));
  const [measure, setMeasure] = useMeasure(available);
  const average = ['electricity', 'gas', 'petrol', 'diesel'].includes(measure) ? eu[measure]?.value : null;
  const select = <MeasureSelect available={available} value={measure} onChange={setMeasure} />;
  const listed = [...countries].sort((a, b) => a.name.localeCompare(b.name));
  return <>
    <div className="title-block"><h1 className="dk-h1">Energy prices in Europe</h1><p className="lede">{europeSentence(page)}</p></div>
    <KeyFigures heading="EU averages, taxes included" items={priceFigures(eu)} />
    <ChartCard
      id="europe-countries" title="Energy prices by country" description="Choose a country to see its prices and history."
      tabs={[
        { label: 'Map', content: <>{select}<EuropeMap countries={countries} map={page.map} measure={measure} date={dates[measure]} /></> },
        { label: 'Ranking', content: <>{select}<EuropeRanking countries={countries} measure={measure} average={average} date={dates[measure]} /></> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={listed} rowKey={(c) => c.code} columns={[
          { key: 'name', header: 'Country', render: (c) => (c.slug ? <a className="cell-link" href={europeUrl(c.slug)}>{c.name}</a> : c.name) },
          ...available.map((k, i) => ({ key: k, header: { electricity: 'Electricity', gas: 'Gas', petrol: 'Petrol', diesel: 'Diesel', wholesale: 'Wholesale', renewables: 'Renewable' }[k], align: 'right', hideBelow: i > 2 ? 'sm' : undefined, render: (c) => show(k, c[k]) })),
        ]} /> },
        { label: 'Download', content: <><p className="download-intro">Household electricity and gas prices since 2007 and weekly pump prices since 2005 for every country, as a CSV file.</p><Download file="europe.csv" common={page.common} /></> },
      ]}
      footer={<p className="chart-note">Source: {EUROSTAT('nrg_pc_204')}, {OIL_BULLETIN}, {EMBER_PRICES} and {SMARD}.</p>}
    />
    {page.europe && <EuropeCard europe={page.europe} common={page.common} id="europe-us-title" />}
  </>;
}

// One price over time in a country against the EU average. Homes' prices come twice a year, pump prices weekly.
const PUMP = [['petrol', 'Petrol'], ['diesel', 'Diesel'], ['heatingOil', 'Heating oil']];
function CountryPrice({ page, products, id, title, description, digits, half = false, unit, source }) {
  const { country: c, history, euHistory } = page, available = products.filter(([k]) => history[k]?.length);
  const [product, setProduct] = useState(available[0]?.[0]);
  const [range, setRange] = useState(half ? 'all' : '1825');
  if (!available.length) return null;
  const points = history[product], end = points.at(-1)[0], from = range === 'all' ? null : addDays(end, -Number(range));
  const average = new Map(euHistory[product]), rows = points.filter(([d]) => !from || d >= from).reverse(), format = (v) => eur(v, digits), when = half ? halfLabel : (d) => `Week of ${dateLabel(d)}`;
  const filters = (available.length > 1 || !half) && <div className="chart-filters">
    {available.length > 1 && <FilterSelect label="Fuel" value={product} options={available} onChange={setProduct} />}
    {!half && <FilterSelect value={range} options={RANGES} onChange={setRange} />}
  </div>;
  return <ChartCard
    id={id} title={title} description={description} date={half ? `Up to and including the ${halfLabel(end).toLowerCase()}` : `Up to and including the week of ${dateLabel(end)}`}
    tabs={[
      { label: 'Chart', content: <>{filters}<LineChart series={[{ label: 'EU average', points: euHistory[product], compare: true }, { label: c.name, points }]} from={from} to={end} format={format} axis={(v) => eur(v, 2)} yTitle={`Euros ${unit}`} gapDays={half ? 200 : 45} when={when} label={`${title} in ${c.name}, with the EU average.`} /></> },
      { label: 'Tabular data', short: 'Tabular', content: <>{filters}<ShowMore total={rows.length} initial={half ? 20 : 26} step={52} noun="rows">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(r) => r[0]} columns={[{ key: 'd', header: half ? 'Period' : 'Week', render: (r) => (half ? halfLabel(r[0]) : dateLabel(r[0])) }, { key: 'v', header: c.name, align: 'right', render: (r) => format(r[1]) }, { key: 'eu', header: 'EU average', align: 'right', render: (r) => (average.has(r[0]) ? format(average.get(r[0])) : '–') }]} />}</ShowMore></> },
      { label: 'Download', content: <><p className="download-intro">Household electricity and gas prices and weekly pump prices in {theCountry(c.name)}, as a CSV file.</p><Download file={`europe-${c.slug}.csv`} common={page.common} /></> },
    ]}
    footer={<p className="chart-note">Source: {source}.</p>}
  />;
}
function Country({ page }) {
  const { country: c, eu, ranks, since2019, wholesale: w, mix } = page, where = theCountry(c.name), rank = (r) => (r ? `${r[0]} of ${r[1]}` : '–');
  const against = (k, label, digits) => c[k] && { label, own: eur(c[k].value, digits), eu: eur(eu[k]?.value, digits), rank: rank(ranks[k]) };
  const changes = [['electricity', 'Home electricity'], ['gas', 'Home natural gas'], ['petrol', 'Petrol'], ['diesel', 'Diesel']].filter(([k]) => since2019[k]).map(([k, label]) => ({ label, ...since2019[k] }));
  const mixed = mix && mixRows(mix), year = w?.hours.thisYear;
  return <>
    <div className="title-block"><h1 className="dk-h1">Energy prices in {where}</h1><p className="lede">Homes in {where} paid {eur(c.electricity.value)} a kWh for electricity in the {halfLabel(c.electricity.date).toLowerCase()}.</p></div>
    <PageMenus><PageMenu label="Country" value={c.slug} options={[{ value: '', label: 'EU average' }, ...COUNTRIES]} onChange={(v) => openPage(europeUrl(v || undefined))} /></PageMenus>
    <KeyFigures heading="Prices, taxes included" items={priceFigures(c)} />
    <Section title={`${c.name} vs the EU`}>
      <DataTable plain rowKey={(r) => r.label} rows={[against('electricity', 'Home electricity, a kWh'), against('gas', 'Home natural gas, a kWh', 3), against('petrol', 'Petrol, a litre'), against('diesel', 'Diesel, a litre'), against('heatingOil', 'Heating oil, a litre')].filter(Boolean)} columns={[
        { key: 'label', header: '', render: (r) => r.label }, { key: 'own', header: c.name, align: 'right', render: (r) => r.own }, { key: 'eu', header: 'EU average', align: 'right', render: (r) => r.eu }, { key: 'rank', header: 'Rank, 1 is highest', align: 'right', hideBelow: 'sm', render: (r) => r.rank },
      ]} />
    </Section>
    {changes.length > 0 && <Section title="Price change since 2019">
      <DataTable plain rowKey={(r) => r.label} rows={changes} columns={[
        { key: 'label', header: '', render: (r) => r.label }, { key: 'country', header: c.name, align: 'right', render: (r) => changeOrDash(r.country) }, { key: 'eu', header: 'EU', align: 'right', render: (r) => changeOrDash(r.eu) }, { key: 'us', header: 'US', align: 'right', render: (r) => changeOrDash(r.us) },
      ]} />
    </Section>}
    <CountryPrice page={page} products={[['electricity', 'Electricity']]} id="country-electricity" title="Home electricity price" description="Average price a kilowatt-hour for homes using 2,500 to 4,999 kWh a year, all taxes included." half unit="a kWh" source={EUROSTAT('nrg_pc_204')} />
    <CountryPrice page={page} products={[['gas', 'Natural gas']]} id="country-gas" title="Home natural gas price" description="Average price a kilowatt-hour for homes using 20 to 199 GJ a year, all taxes included." half digits={3} unit="a kWh" source={EUROSTAT('nrg_pc_202')} />
    <CountryPrice page={page} products={PUMP} id="country-fuel" title="Petrol, diesel and heating oil prices" description="Average price a litre by week, all taxes included." unit="a litre" source={OIL_BULLETIN} />
    {w && <ChartCard
      id="country-wholesale" title="Wholesale electricity price" description="Average day-ahead price a megawatt-hour, by month. €100 a megawatt-hour is €0.10 a kWh, before grid fees and taxes." date={`Up to and including ${monthLabel(w.history.at(-1)[0])}`}
      tabs={[
        { label: 'Chart', content: <LineChart series={[{ label: c.name, points: w.history }]} format={(v) => euros(v)} yTitle="Euros a MWh" monthly gapDays={45} label={`Wholesale electricity price in ${where} by month.`} /> },
        { label: 'Tabular data', short: 'Tabular', content: <ShowMore total={w.history.length} initial={24} step={60} noun="months">{(n) => <DataTable rows={[...w.history].reverse().slice(0, n)} rowKey={(r) => r[0]} columns={[{ key: 'd', header: 'Month', render: (r) => monthLabel(r[0]) }, { key: 'v', header: 'Euros a MWh', align: 'right', render: (r) => euros(r[1]) }]} />}</ShowMore> },
      ]}
      footer={<p className="chart-note">Source: {['DE', 'AT', 'LU'].includes(c.code) ? <>{EMBER_PRICES}, and {SMARD} from October 2025</> : EMBER_PRICES}.</p>}
    />}
    {w?.hours.countries[0].years[year] && <ChartCard
      id="country-hours" title="Wholesale price by hour of the day" description={`Average price a megawatt-hour at each hour, Central European Time.${w.below[year] ? ` The price was below zero in ${number(w.below[year])} hours of ${year}, to ${dateLabel(w.hours.through)}.` : ''}`}
      tabs={[{ label: 'Chart', content: <HourLines power={w.hours} only={c.code} /> }]}
      footer={<p className="chart-note">Source: {['DE', 'AT', 'LU'].includes(c.code) ? <>{EMBER_PRICES}, and {SMARD} from October 2025</> : EMBER_PRICES}. <a href={`${BASE}/insights/europe-power-prices-by-hour`}>All countries by hour</a>.</p>}
    />}
    {mix && <ChartCard
      id="country-mix" title="Electricity generation by source" description={`Renewables made ${whole(mix.renewables)} of the electricity generated in ${where} over the 12 months to ${monthLabel(`${mix.through}-01`)}.`}
      tabs={[
        { label: 'Chart', content: <CountryMix mix={mix} /> },
        { label: 'Tabular data', short: 'Tabular', content: <DataTable rows={MIX_SOURCES.filter((s) => mixed.some((r) => r.parts.find((p) => p.key === s.key).value > 0))} rowKey={(s) => s.key} columns={[{ key: 's', header: 'Source', render: (s) => s.label }, ...[mixed[0], mixed[1], mixed.at(-1)].filter((r, i, all) => r && all.indexOf(r) === i).map((r, i) => ({ key: r.name, header: `${r.name}, TWh`, align: 'right', hideBelow: i === 1 ? 'sm' : undefined, render: (s) => { const v = r.parts.find((p) => p.key === s.key).value; return v < 10 ? v.toFixed(1) : number(Math.round(v)); } }))]} /> },
      ]}
      footer={<p className="chart-note">Source: {EMBER_MIX}. Other fossil includes oil and waste. Imported electricity is not counted.</p>}
    />}
  </>;
}

function NotFound() {
  return <><div className="title-block"><h1 className="dk-h1">Page not found</h1><p className="lede">This address has no page. Try one of these.</p></div>
    <ul className="not-found-links">{[[fuelUrl('gasoline'), 'Gas prices'], [fuelUrl('heating-oil'), 'Heating oil prices'], [fuelUrl('propane'), 'Propane prices'], [`${BASE}/electricity`, 'Electricity prices by state'], [`${BASE}/europe`, 'Energy prices in Europe'], [`${BASE}/rate-cases`, 'Utility rate cases'], [`${BASE}/insights`, 'Insights'], [HOME, 'Overview']].map(([href, text]) => <li key={href}><a href={href}>{text}</a></li>)}</ul></>;
}
export default function App({ page }) {
  const View = { notfound: NotFound, home: Overview, fuels: FuelIndex, fuel: Fuel, electricity: Electricity, electricityMap: ElectricityMap, rateCases: RateCases, state: State, utility: Utility, about: About, insights: InsightsIndex, insight: Insight, europe: Europe, country: Country }[page.kind];
  return <Shell page={page}><View page={page} /></Shell>;
}
