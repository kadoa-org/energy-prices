import React, { useState } from 'react';
import { DataTable } from './kit';
import { FilterSelect, ShowMore } from './Figures';
import LineChart, { SERIES_COLOURS } from './LineChart';
import { number } from './model.mjs';

// China's coal use against the rest of the world. China is orange and the country or group it is compared with blue in
// every chart; a country the reader adds is turquoise.
const [BLUE, ORANGE, TEAL] = SERIES_COLOURS;
const PLUM = '#801650';
export const twh = (v) => `${number(Math.round(v))} TWh`;
export const mwh = (v) => `${v.toFixed(1)} MWh`;
const pct = (v) => `${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}%`;
const byName = (a, b) => a.name.localeCompare(b.name);
const dated = (first, values) => values.map((v, i) => [`${first + i}-01-01`, v]).filter(([, v]) => v !== null);
const lastOf = (list) => list.map((s) => `${s.label} ${s.text}`).join(', ');

function AddCountry({ countries, without, value, onChange }) {
  return <FilterSelect label="Add a country" value={value} onChange={onChange} options={[['', 'None'], ...countries.filter((c) => !without.includes(c.name)).sort(byName).map((c) => [c.name, c.name])]} />;
}

// China against every other country together, in TWh or as a share of the world.
export function CoalLines({ countries, world, study }) {
  const [unit, setUnit] = useState('twh');
  const [extra, setExtra] = useState('');
  const share = unit === 'share', format = share ? pct : twh;
  const china = countries.find((c) => c.name === 'China').twh, more = countries.find((c) => c.name === extra);
  const line = (values) => dated(study.first, values.map((v, i) => (v === null ? null : share ? (v / world.twh[i]) * 100 : v)));
  const series = [
    { label: 'China', colour: ORANGE, points: line(china) },
    { label: 'All other countries', colour: BLUE, points: line(world.twh.map((v, i) => v - china[i])) },
    ...(more ? [{ label: more.name, colour: TEAL, ink: '#1a6f68', points: line(more.twh) }] : []),
  ];
  return <>
    <div className="chart-filters">
      <FilterSelect label="Show" value={unit} options={[['twh', 'Coal use'], ['share', 'Share of the world']]} onChange={setUnit} />
      <AddCountry countries={countries} without={['China']} value={extra} onChange={setExtra} />
    </div>
    <div className="uselines"><LineChart series={series} format={format} axis={share ? (v) => `${v}%` : number} yTitle={share ? 'Share of world coal use' : 'TWh a year'} yearly zero gapDays={400}
      label={`Coal use each year from ${study.first} to ${study.last}. In ${study.last}: ${lastOf(series.map((s) => ({ label: s.label, text: format(s.points.at(-1)[1]) })))}.`} /></div>
  </>;
}

// Coal use divided by population: China, the US, India and the world average.
export function PersonLines({ countries, world, study }) {
  const [extra, setExtra] = useState('');
  const get = (name) => dated(study.first, countries.find((c) => c.name === name).mwh);
  const series = [
    { label: 'China', colour: ORANGE, points: get('China') },
    { label: 'United States', colour: BLUE, points: get('United States') },
    { label: 'India', colour: PLUM, points: get('India') },
    { label: 'World average', compare: true, points: dated(study.first, world.mwh) },
    ...(extra ? [{ label: extra, colour: TEAL, ink: '#1a6f68', points: get(extra) }] : []),
  ];
  return <>
    <div className="chart-filters"><AddCountry countries={countries} without={['China', 'United States', 'India']} value={extra} onChange={setExtra} /></div>
    <div className="uselines"><LineChart series={series} format={mwh} axis={number} yTitle="MWh a year per person" yearly zero gapDays={400}
      label={`Coal use per person each year from ${study.first} to ${study.last}. In ${study.last}: ${lastOf(series.map((s) => ({ label: s.label, text: mwh(s.points.at(-1)[1]) })))}.`} /></div>
  </>;
}

// Each country's share of the world's CO2 from coal, the longest record there is of who burned it.
const SHARE_COLOURS = { China: ORANGE, 'United States': BLUE, 'United Kingdom': TEAL, India: PLUM };
export function ShareLines({ shares, study }) {
  const series = shares.map((s) => ({ label: s.name, colour: SHARE_COLOURS[s.name], ink: s.name === 'United Kingdom' ? '#1a6f68' : undefined, points: dated(study.shareFirst, s.share) }));
  return <div className="uselines"><LineChart series={series} format={pct} axis={(v) => `${v}%`} yTitle="Share of world CO2 from coal" yearly zero gapDays={400}
    label={`Share of the world's CO2 from coal each year from ${study.shareFirst} to ${study.last}. In ${study.last}: ${lastOf(series.map((s) => ({ label: s.label, text: pct(s.points.at(-1)[1]) })))}.`} /></div>;
}

export function CoalTable({ countries, world, study }) {
  const rows = [world, ...countries], total = world.twh.at(-1);
  return <ShowMore total={rows.length} initial={11} noun="rows">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(c) => c.name} columns={[
    { key: 'name', header: 'Country', render: (c) => c.name },
    { key: 'then', header: `${study.first}, TWh`, align: 'right', hideBelow: 'sm', render: (c) => (c.twh[0] === null ? '–' : number(c.twh[0])) },
    { key: 'now', header: `${study.last}, TWh`, align: 'right', render: (c) => number(c.twh.at(-1)) },
    { key: 'share', header: 'Share of world', align: 'right', render: (c) => pct((c.twh.at(-1) / total) * 100) },
    { key: 'person', header: 'MWh per person', align: 'right', render: (c) => c.mwh.at(-1).toFixed(1) },
  ]} />}</ShowMore>;
}

export function ShareTable({ shares, study }) {
  const years = [1850, 1875, 1900, 1925, 1950, 1975, 2000, study.last];
  return <DataTable rows={years} rowKey={(y) => y} columns={[{ key: 'year', header: 'Year', render: (y) => y },
    ...shares.map((s) => ({ key: s.name, header: s.name, align: 'right', render: (y) => { const v = s.share[y - study.shareFirst]; return v === null ? '–' : pct(v); } }))]} />;
}

// Parts of a whole as a pie, clockwise from the top, named beside each slice. Each part: value in percent, colour, ink
// for the figure on the slice, and lines, its name broken to fit. The text stays readable at a phone's width.
export function SharePie({ parts, label }) {
  const cx = 190, cy = 110, r = 102, at = (share, radius) => [cx + radius * Math.sin(share * Math.PI / 50), cy - radius * Math.cos(share * Math.PI / 50)];
  const slices = parts.map((part, i) => ({ ...part, from: parts.slice(0, i).reduce((t, x) => t + x.value, 0) }));
  return <svg className="sharepie" viewBox="0 -22 380 240" role="img" aria-label={label}>
    {slices.map((s) => {
      const mid = s.from + s.value / 2, [x1, y1] = at(s.from, r), [x2, y2] = at(s.from + s.value, r), [fx, fy] = at(mid, r * 0.62), [nx, ny] = at(mid, r + 10), right = nx > cx;
      return <g key={s.name}>
        <path d={`M${cx} ${cy}L${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${s.value > 50 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`} fill={s.colour} />
        <text x={fx} y={fy} dy="0.35em" textAnchor="middle" className="sharepie__value" fill={s.ink}>{pct(s.value)}</text>
        <text y={ny - (s.lines.length - 1) * (ny < cy - r / 2 ? 16 : 8)} dy="0.35em" textAnchor={right ? 'start' : 'end'}>{s.lines.map((line, i) => <tspan key={line} x={right ? nx + 5 : nx} dy={i ? 16 : undefined}>{line}</tspan>)}</text>
      </g>;
    })}
  </svg>;
}
