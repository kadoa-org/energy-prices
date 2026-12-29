import React, { useState } from 'react';
import { DataTable } from './kit';
import { FilterSelect, ShowMore } from './Figures';
import LineChart, { SERIES_COLOURS } from './LineChart';
import { useWidth } from './WorldEnergy';
import { cents, number } from './model.mjs';

// Electricity use per person by state. A year's row is [homes, businesses, industry] in kWh a person. North Dakota is
// orange and California blue in every chart that compares states; the three kinds of use have their own colours.
export const KINDS = [
  { label: 'Homes', colour: '#28a197', ink: '#1a6f68' },
  { label: 'Businesses', colour: '#801650', ink: '#801650' },
  { label: 'Industry', colour: '#e69f00', ink: '#8a5d00' },
];
const [BLUE, ORANGE] = SERIES_COLOURS;
const STORY = { ND: ORANGE, CA: BLUE };
export const all = (row) => row[0] + row[1] + row[2];
export const kwh = (v) => `${number(Math.round(v))} kWh`;
const USES = [['all', 'All use'], ['0', 'Homes'], ['1', 'Businesses'], ['2', 'Industry']];
const pick = (use) => (use === 'all' ? all : (row) => row[Number(use)]);
const byName = (a, b) => a.name.localeCompare(b.name);

// Every state as a light line, with North Dakota, California, the US and one state of the reader's choice on top.
export function UseLines({ states, study }) {
  const [use, setUse] = useState('all');
  const [extra, setExtra] = useState('');
  const value = pick(use), last = study.last;
  const points = (s) => s.rows.map((r, i) => [`${study.first + i}-01-01`, value(r)]);
  const get = (code) => states.find((s) => s.code === code);
  const rest = states.filter((s) => s.code !== 'US' && !STORY[s.code] && s.code !== extra);
  const shown = [
    { label: 'North Dakota', colour: ORANGE, points: points(get('ND')) },
    ...(extra ? [{ label: get(extra).name, colour: '#28a197', ink: '#1a6f68', points: points(get(extra)) }] : []),
    { label: 'US average', compare: true, points: points(get('US')) },
    { label: 'California', colour: BLUE, points: points(get('CA')) },
  ];
  return <>
    <div className="chart-filters">
      <FilterSelect label="Show" value={use} options={USES} onChange={setUse} />
      <FilterSelect label="Add a state" value={extra} options={[['', 'None'], ...states.filter((s) => s.code !== 'US' && !STORY[s.code]).sort(byName).map((s) => [s.code, s.name])]} onChange={setExtra} />
    </div>
    <div className="uselines"><LineChart series={[...rest.map((s) => ({ label: s.name, context: true, points: points(s) })), ...shown]} format={kwh} axis={number} yTitle="kWh a year per person" yearly zero gapDays={400}
      label={`${USES.find(([v]) => v === use)[1]}, electricity per person each year from ${study.first} to ${last}. In ${last}: ${shown.map((s) => `${s.label} ${kwh(s.points.at(-1)[1])}`).join(', ')}. Every other state is a grey line.`} /></div>
  </>;
}

// One bar a state, its length the use per person, split by who used it. The chosen kind comes first, so its parts
// share a baseline and can be compared.
export function UseBars({ states }) {
  const [sort, setSort] = useState('all');
  const [every, setEvery] = useState(false);
  const value = pick(sort), row = (s) => s.rows.at(-1);
  const ranked = states.filter((s) => s.code !== 'US').sort((a, b) => value(row(b)) - value(row(a)));
  const max = Math.max(...ranked.map((s) => all(row(s))));
  const order = sort === 'all' ? [0, 1, 2] : [Number(sort), ...[0, 1, 2].filter((k) => k !== Number(sort))];
  const us = states.find((s) => s.code === 'US');
  const groups = every ? [{ rows: [us] }, { rows: ranked }] : [{ rows: [us] }, { label: 'Ten highest', rows: ranked.slice(0, 10) }, { label: 'Ten lowest', rows: ranked.slice(-10) }];
  return <div className="usebars">
    <div className="chart-filters">
      <FilterSelect label="Rank by" value={sort} options={USES} onChange={setSort} />
      <FilterSelect label="States" value={every ? 'every' : 'ends'} options={[['ends', 'Ten highest and lowest'], ['every', 'Every state']]} onChange={(v) => setEvery(v === 'every')} />
    </div>
    <div className="split" style={{ '--split-name': '21ch' }}>
      <div className="split__key" aria-hidden="true">{order.map((k) => <span key={k}><i style={{ background: KINDS[k].colour }} />{KINDS[k].label}</span>)}</div>
      <div className="split__row split__row--head" aria-hidden="true"><span /><span /><span className="split__head">{sort === 'all' ? 'All use' : KINDS[order[0]].label}</span></div>
      {groups.map((g, i) => <section className="split__group" key={g.label ?? i}>
        {g.label && <h3 className="split__group-title">{g.label}</h3>}
        <ol className="split__list">{g.rows.map((s) => {
          const r = row(s);
          return <li className="split__row" key={s.code} title={`${s.name}: ${KINDS.map((k, n) => `${k.label.toLowerCase()} ${kwh(r[n])}`).join(', ')}`}>
            <span className="split__name">{s.name}</span>
            <span className="split__bar split__bar--value">{order.map((k) => <span className="split__part" key={k} style={{ width: `${(r[k] / max) * 100}%`, background: KINDS[k].colour }} />)}</span>
            <span className="split__total">{number(value(r))}</span>
          </li>;
        })}</ol>
      </section>)}
    </div>
  </div>;
}

export function UseTable({ states, study }) {
  const rows = states.filter((s) => s.code !== 'US').sort((a, b) => all(b.rows.at(-1)) - all(a.rows.at(-1)));
  const col = (k) => ({ key: KINDS[k].label, header: KINDS[k].label, align: 'right', hideBelow: 'sm', render: (s) => number(s.rows.at(-1)[k]) });
  return <ShowMore total={rows.length} initial={15} noun="rows">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(s) => s.code} columns={[
    { key: 'name', header: 'State', render: (s) => s.name },
    { key: 'then', header: String(study.first), align: 'right', render: (s) => number(all(s.rows[0])) },
    { key: 'now', header: String(study.last), align: 'right', render: (s) => number(all(s.rows.at(-1))) },
    col(0), col(1), col(2),
  ]} />}</ShowMore>;
}

// Home price against home use, one dot a state. Dots are links in one tab stop: arrow keys step through them by price.
const NAMED = { ND: [10, 5, 'start'], CA: [0, -13, 'middle'], HI: [-11, 5, 'end'], LA: [0, -13, 'middle'], NY: [0, 23, 'middle'], CT: [0, -13, 'middle'], AK: [0, -13, 'middle'], UT: [-11, 5, 'end'], ME: [0, -13, 'middle'] };
export function PriceAgainstUse({ states }) {
  const [box, measured] = useWidth(960);
  const [on, setOn] = useState(null);
  const width = Math.max(measured, 300), narrow = width < 640; // a hidden tab measures 0
  const H = narrow ? 380 : 480, left = 52, right = 16, top = 14, bottom = 54, x0 = 10, x1 = 42, y1 = 8000;
  const x = (v) => left + ((v - x0) / (x1 - x0)) * (width - left - right), y = (v) => top + (1 - v / y1) * (H - top - bottom);
  const dots = states.filter((s) => s.code !== 'US').map((s) => ({ ...s, home: s.rows.at(-1)[0] })).sort((a, b) => a.price - b.price);
  const active = dots.find((d) => d.code === on);
  const step = (by) => { const i = dots.findIndex((d) => d.code === on); setOn(dots[(i + by + dots.length) % dots.length].code); };
  const keys = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    if (e.key === 'Escape') setOn(null);
  };
  const named = Object.keys(NAMED).filter((c) => !narrow || !['CT', 'UT', 'ME'].includes(c));
  return <div ref={box} className="pricedots">
    <p className="dk-hint table-intro">Hover over or tap a dot for its state.</p>
    <div className="pricedots__plot">
      <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" tabIndex={0} onKeyDown={keys} onFocus={() => on ?? setOn('ND')} onBlur={() => setOn(null)} onMouseLeave={() => setOn(null)}
        aria-label={`Home electricity price and home use per person in each state. ${['ND', 'LA', 'CA', 'HI'].map((c) => dots.find((d) => d.code === c)).map((d) => `${d.name}: ${cents(d.price)}, ${kwh(d.home)}`).join('. ')}.`}>
        {[0, 2000, 4000, 6000, 8000].map((v) => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={v ? '#e5e6e7' : '#b1b4b6'} /><text x={left - 8} y={y(v) + 5} textAnchor="end" className="gencounts__tick">{number(v)}</text></g>)}
        {[10, 20, 30, 40].map((v) => <text key={v} x={x(v)} y={H - bottom + 22} textAnchor="middle" className="gencounts__tick">{v}¢</text>)}
        <text x={left + (width - left - right) / 2} y={H - 8} textAnchor="middle" className="gencounts__tick">Home price per kWh</text>
        {dots.map((d) => <g key={d.code} onMouseEnter={() => setOn(d.code)} onClick={() => setOn(d.code)}>
          <circle cx={x(d.price)} cy={y(d.home)} r={13} fill="transparent" />
          <circle cx={x(d.price)} cy={y(d.home)} r={on === d.code ? 8 : 6} fill={STORY[d.code] ?? '#8a9195'} fillOpacity={STORY[d.code] ? 1 : 0.75} stroke={on === d.code ? '#0b0c0c' : '#fff'} strokeWidth={on === d.code ? 3 : 1} />
        </g>)}
        {named.map((c) => { const d = dots.find((s) => s.code === c), [dx, dy, anchor] = NAMED[c]; return <text key={c} x={x(d.price) + dx} y={y(d.home) + dy} textAnchor={anchor} className="pricedots__name">{d.name}</text>; })}
      </svg>
      {active && <div className="explorer__card pricedots__card" role="status" style={{ top: Math.min(Math.max(y(active.home) - 34, 0), H - 100), ...(x(active.price) < width / 2 ? { left: x(active.price) + 18 } : { right: width - x(active.price) + 18 }) }}>
        <strong>{active.name}</strong><span>{kwh(active.home)} <em>per person</em></span><span>{cents(active.price)} <em>a kWh</em></span>
      </div>}
    </div>
  </div>;
}

export function PriceTable({ states }) {
  const rows = states.filter((s) => s.code !== 'US').sort((a, b) => a.price - b.price);
  return <ShowMore total={rows.length} initial={15} noun="rows">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(s) => s.code} columns={[
    { key: 'name', header: 'State', render: (s) => s.name },
    { key: 'price', header: 'Home price a kWh', align: 'right', render: (s) => cents(s.price) },
    { key: 'use', header: 'Home use, kWh per person', align: 'right', render: (s) => number(s.rows.at(-1)[0]) },
  ]} />}</ShowMore>;
}
