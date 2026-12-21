import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DataTable } from './kit';
import { FilterSelect, ShowMore } from './Figures';
import SplitBars from './SplitBars';
import { useWidth } from './WorldEnergy';
import { monthLabel } from './model.mjs';
import PATHS from './usStatePaths.json';

// Electricity generation by source in each state: a map of the largest source with a time bar, the number of states
// each source leads, and the full mix of every state. A row of the data holds the GWh of each key in order, then the
// small-scale solar already counted in solar (src/stateGeneration.mjs).
//
// Colours: gas leads half the map, so it takes vermilion here, not the grey of the world energy chart, which reads as
// "no data" on a map. Every pair stays at least ΔE 15 apart under protanopia, deuteranopia and tritanopia.
export const GENERATION_SOURCES = [
  { key: 'gas', name: 'Natural gas', fill: '#D55E00', ink: '#0b0c0c' },
  { key: 'coal', name: 'Coal', fill: '#3d3d3d', ink: '#fff' },
  { key: 'wind', name: 'Wind', fill: '#56B4E9', ink: '#0b0c0c' },
  { key: 'hydro', name: 'Hydro', fill: '#009E73', ink: '#0b0c0c' },
  { key: 'nuclear', name: 'Nuclear', fill: '#6a51a3', ink: '#fff' },
  { key: 'solar', name: 'Solar', fill: '#E69F00', ink: '#0b0c0c' },
  { key: 'oil', name: 'Oil', fill: '#7a4e2d', ink: '#fff' },
  { key: 'biomass', name: 'Biomass', fill: '#e8d39a', ink: '#0b0c0c' },
  { key: 'other', name: 'Other', fill: '#e5e6e7', ink: '#0b0c0c' },
];
export const SOURCE = Object.fromEntries(GENERATION_SOURCES.map((s) => [s.key, s]));

// One state's sources in one period, largest first, with their share of its total. rooftop false leaves small-scale
// solar out of both, as EIA's own state totals do. "Other" is a mix of small sources, so it never leads.
export function mixOf(row, keys, rooftop = true) {
  const small = rooftop ? 0 : row[keys.length];
  const gwh = Object.fromEntries(keys.map((k, i) => [k, row[i] - (k === 'solar' ? small : 0)]));
  const total = keys.reduce((a, k) => a + gwh[k], 0);
  const ranked = keys.filter((k) => k !== 'other').map((key) => ({ key, share: (gwh[key] / total) * 100 })).sort((a, b) => b.share - a.share);
  return { gwh, total, ranked, top: ranked[0] };
}
// How many of the 50 states each source leads; DC is on the map but is not a state.
export function countLeads(states, keys, i, rooftop = true) {
  const n = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const s of states) if (s.code !== 'DC') n[mixOf(s.rows[i], keys, rooftop).top.key] += 1;
  return n;
}
export const whole = (v) => (v > 0 && v < 0.5 ? '<1%' : `${Math.round(v)}%`);
export const terawatt = (gwh) => { const v = gwh / 1000; return v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'); };
export const spanLabel = (p, through) => (p === 'latest' ? `12 months to ${monthLabel(`${through}-01`)}` : String(p));

// States too small to hold a label get a box beside the map.
const SIDE = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
// Label positions where the middle of the outline is not the middle of the land.
const NUDGE = { FL: [14, -4], LA: [-19, -6], MI: [14, 26], ID: [2, 22], HI: [-46, 0], WV: [-5, 3], MD: [0, 0], KY: [6, 2], VA: [6, 2], TX: [6, 0], CA: [-8, 0], NY: [4, -4], AK: [0, -12] };
const SOLAR = [['all', 'With rooftop panels'], ['utility', 'Large plants only']];

export function SourceMap({ states, keys, periods, through, href }) {
  const last = periods.length - 1;
  const [at, setAt] = useState(last);
  const [solar, setSolar] = useState('all');
  const [hover, setHover] = useState(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);
  // ?year= and ?solar= are read once after hydration and kept in step after, so a shared link opens the same map.
  const ready = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), i = periods.indexOf(Number(q.get('year')));
    if (i >= 0) setAt(i);
    if (q.get('solar') === 'utility') setSolar('utility');
  }, []);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    const q = new URLSearchParams(window.location.search);
    if (at === last) q.delete('year'); else q.set('year', periods[at]);
    if (solar === 'all') q.delete('solar'); else q.set('solar', solar);
    const s = q.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${s ? `?${s}` : ''}${window.location.hash}`);
  }, [at, solar]);
  useEffect(() => {
    if (!playing) return undefined;
    timer.current = setInterval(() => setAt((i) => Math.min(i + 1, last)), 450);
    return () => clearInterval(timer.current);
  }, [playing]);
  useEffect(() => { if (at === last) setPlaying(false); }, [at]);

  const rooftop = solar === 'all';
  const rows = useMemo(() => states.map((s) => ({ ...s, mix: mixOf(s.rows[at], keys, rooftop) })), [states, at, rooftop]);
  const by = Object.fromEntries(rows.map((s) => [s.code, s]));
  const listed = [...rows].sort((a, b) => GENERATION_SOURCES.indexOf(SOURCE[a.mix.top.key]) - GENERATION_SOURCES.indexOf(SOURCE[b.mix.top.key]) || b.mix.top.share - a.mix.top.share);
  const counts = countLeads(states, keys, at, rooftop);
  const when = spanLabel(periods[at], through);
  const shown = GENERATION_SOURCES.filter((s) => counts[s.key] > 0);
  const hovered = hover && by[hover];
  // On touch screens the first tap on a state shows its mix and the second opens its page.
  const tapped = useRef(null);
  const onTap = (code) => (e) => {
    if (!window.matchMedia('(hover: none)').matches || tapped.current === code) return;
    e.preventDefault(); tapped.current = code; setHover(code);
  };
  // The card sits beside the state, on the side with more room, so it never covers the state it describes.
  const beside = (code) => {
    const i = SIDE.indexOf(code), x = i < 0 ? PATHS[code].x : 958, y = i < 0 ? PATHS[code].y : 150 + i * 38;
    const side = x < 500 ? { left: `${((x + 40 + 55) / 1090) * 100}%` } : { right: `${((1050 - x + (i < 0 ? 55 : 8)) / 1090) * 100}%` };
    return { ...side, top: `${(Math.min(Math.max(y - 90, 0), 440) / 620) * 100}%` };
  };
  const events = (code) => ({ onClick: onTap(code), onMouseEnter: () => setHover(code), onMouseLeave: () => setHover(null), onFocus: () => setHover(code), onBlur: () => setHover(null) });
  const says = (s) => `${s.name}: ${SOURCE[s.mix.top.key].name.toLowerCase()}, ${whole(s.mix.top.share)}`;
  return <div className="explorer genmap">
    <div className="chart-filters"><FilterSelect label="Solar" value={solar} options={SOLAR} onChange={setSolar} /></div>
    <ul className="genmap__key" aria-label={`States led by each source, ${when}`}>
      {shown.map((s) => <li key={s.key}><i style={{ background: s.fill }} />{s.name} <b>{counts[s.key]}</b></li>)}
    </ul>
    <div className="explorer__map">
      <svg viewBox="-40 0 1090 620" role="img" aria-label={`Map of the largest source of electricity in each state, ${when}. ${shown.map((s) => `${s.name}: ${counts[s.key]} states`).join(', ')}.`}>
        {rows.map((s) => <a key={s.code} href={href(s)} aria-label={says(s)} {...events(s.code)}>
          <path d={PATHS[s.code].d} className={`explorer__state${hover === s.code ? ' is-hover' : ''}`} style={{ fill: SOURCE[s.mix.top.key].fill }} />
        </a>)}
        {rows.filter((s) => !SIDE.includes(s.code)).map((s) => {
          const g = PATHS[s.code], [dx, dy] = NUDGE[s.code] ?? [0, 0];
          return <text key={s.code} x={g.x + dx} y={g.y + dy + 6} textAnchor="middle" className="genmap__label" style={{ fill: s.code === 'HI' ? '#0b0c0c' : SOURCE[s.mix.top.key].ink }}>{whole(s.mix.top.share)}</text>;
        })}
        {SIDE.map((code, i) => {
          const s = by[code], src = SOURCE[s.mix.top.key], y = 150 + i * 38;
          return <a key={code} className="explorer__sidebox" href={href(s)} aria-label={says(s)} {...events(code)}>
            <rect x={958} y={y} width={88} height={32} className={`explorer__state${hover === code ? ' is-hover' : ''}`} style={{ fill: src.fill }} />
            <text x={1002} y={y + 22} textAnchor="middle" className="genmap__label" style={{ fill: src.ink }}><tspan>{code}</tspan><tspan dx="6">{whole(s.mix.top.share)}</tspan></text>
          </a>;
        })}
      </svg>
      {hovered && <div className="explorer__card genmap__card" style={beside(hovered.code)} role="status">
        <strong>{hovered.name}</strong>
        {hovered.mix.ranked.filter((r) => r.share >= 0.5).slice(0, 4).map((r) => <span key={r.key}><i style={{ background: SOURCE[r.key].fill }} />{SOURCE[r.key].name}<b>{whole(r.share)}</b></span>)}
        <em>{terawatt(hovered.mix.total)} TWh, {when}</em>
      </div>}
    </div>
    <div className="explorer__time">
      <button type="button" className="explorer__play" onClick={() => { if (at === last) setAt(0); setPlaying((p) => !p); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
      <span className="dk-hint">{periods[0]}</span>
      <input type="range" min={0} max={last} value={at} onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }} aria-label="Year" aria-valuetext={when} />
      <strong className="genmap__when">{when}</strong>
    </div>
    {/* Phones: the outlines are too small for labels, so every state's source and share follow in a list. */}
    <div className="genmap__list"><ShowMore total={listed.length} initial={10} noun="rows">{(n) => <ol className="tilemap__list explorer__list">
      {listed.slice(0, n).map((s) => <li key={s.code}>
        <span className="tilemap__swatch" style={{ background: SOURCE[s.mix.top.key].fill }} aria-hidden="true" />
        <a href={href(s)}>{s.name}</a>
        <span className="tilemap__list-value">{SOURCE[s.mix.top.key].name} {whole(s.mix.top.share)}</span>
      </li>)}
    </ol>}</ShowMore></div>
  </div>;
}

export function LeaderTable({ states, keys, periods, through }) {
  const last = periods.length - 1;
  const rows = [...states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ ...s, now: mixOf(s.rows[last], keys), then: mixOf(s.rows[0], keys) }));
  const text = (r) => `${SOURCE[r.key].name} ${whole(r.share)}`;
  return <ShowMore total={rows.length} initial={15} noun="rows">{(n) => <DataTable rows={rows.slice(0, n)} rowKey={(s) => s.code} columns={[
    { key: 'name', header: 'State', render: (s) => s.name },
    { key: 'first', header: 'Largest', render: (s) => text(s.now.ranked[0]) },
    { key: 'second', header: 'Second', render: (s) => text(s.now.ranked[1]) },
    { key: 'then', header: `Largest in ${periods[0]}`, hideBelow: 'sm', render: (s) => text(s.then.ranked[0]) },
    { key: 'total', header: 'TWh', align: 'right', hideBelow: 'sm', render: (s) => terawatt(s.now.total) },
  ]} />}</ShowMore>;
}

// One column a year, 50 states high, split by the source that leads. The last column is the latest 12 months.
export function LeaderCounts({ states, keys, periods, through }) {
  const [box, measured] = useWidth(900);
  const width = Math.max(measured, 300); // a hidden tab measures 0
  const narrow = width < 640, H = narrow ? 340 : 420, top = 10, bottom = 30, right = narrow ? 104 : 138, left = 30;
  const years = periods.map((p, i) => ({ p, n: countLeads(states, keys, i) }));
  const step = (width - left - right) / years.length, y = (v) => top + ((50 - v) / 50) * (H - top - bottom);
  // Coal at the bottom, on the axis, since its fall is the story; then the rest in key order.
  const order = ['coal', 'gas', 'wind', 'hydro', 'nuclear', 'solar', 'oil', 'biomass'];
  const stack = (n) => { let at = 0; return order.map((key) => { const from = at; at += n[key]; return { key, from, to: at }; }).filter((b) => b.to > b.from); };
  // End labels sit at the middle of their band, pushed apart where bands are thin.
  const ends = stack(years.at(-1).n).map((b) => ({ ...b, y: y((b.from + b.to) / 2) }));
  const gap = 18;
  for (let i = ends.length - 1; i >= 0; i--) { const min = i === ends.length - 1 ? top + 6 : ends[i + 1].y + gap; ends[i].y = Math.max(ends[i].y, min); }
  return <div ref={box} className="gencounts">
    <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`Number of states led by each source, ${periods[0]} and ${spanLabel('latest', through)}: ${order.filter((k) => years[0].n[k] || years.at(-1).n[k]).map((k) => `${SOURCE[k].name} ${years[0].n[k]} and ${years.at(-1).n[k]}`).join(', ')}.`}>
      {[0, 10, 20, 30, 40, 50].map((v) => <text key={v} x={left - 8} y={y(v) + 5} textAnchor="end" className="gencounts__tick">{v}</text>)}
      {years.map(({ p, n }, i) => <g key={p}>
        {stack(n).map((b) => <rect key={b.key} x={left + i * step} y={y(b.to)} width={step - 1.5} height={y(b.from) - y(b.to)} fill={SOURCE[b.key].fill} stroke="#fff" strokeWidth={0.75}><title>{`${spanLabel(p, through)}: ${SOURCE[b.key].name} ${b.to - b.from}`}</title></rect>)}
        {(typeof p === 'number' && p % (narrow ? 10 : 5) === 0) && <text x={left + i * step + step / 2} y={H - 8} textAnchor="middle" className="gencounts__tick">{p}</text>}
      </g>)}
      {ends.map((b) => <text key={b.key} x={width - right + 6} y={b.y + 5} className="gencounts__end"><tspan className="gencounts__n">{b.to - b.from}</tspan><tspan dx="6">{narrow && b.key === 'gas' ? 'Gas' : SOURCE[b.key].name}</tspan></text>)}
    </svg>
  </div>;
}

const SORTS = [['total', 'Most electricity'], ['name', 'State name'], ...GENERATION_SOURCES.filter((s) => s.key !== 'other').map((s) => [s.key, `Share of ${s.name.toLowerCase()}`])];
const MIX_ORDER = ['coal', 'gas', 'oil', 'nuclear', 'hydro', 'wind', 'solar', 'biomass', 'other'];
export function StateMix({ states, us, keys }) {
  const [sort, setSort] = useState('total');
  const toRow = (name, row) => {
    const m = mixOf(row, keys);
    // Negative "other" (storage uses more than it returns) cannot be drawn and is under 3% of any state; labels keep
    // the share of the true total, so they match the map.
    return { name, m, total: terawatt(m.total), parts: MIX_ORDER.map((k) => ({ label: SOURCE[k].name, value: Math.max(m.gwh[k], 0), share: (m.gwh[k] / m.total) * 100, colour: SOURCE[k].fill, ink: SOURCE[k].ink })) };
  };
  const share = (r) => r.m.gwh[sort] / r.m.total;
  const rows = states.map((s) => toRow(s.name, s.rows.at(-1))).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'total' ? b.m.total - a.m.total : share(b) - share(a)));
  return <div className="genmix">
    <div className="chart-filters"><FilterSelect label="Sort by" value={sort} options={SORTS} onChange={setSort} /></div>
    <ShowMore total={rows.length} initial={15} noun="rows">{(n) => <SplitBars
      groups={[{ rows: [toRow('United States', us.at(-1))] }, { rows: rows.slice(0, n) }]}
      keys={MIX_ORDER.map((k) => ({ label: SOURCE[k].name, colour: SOURCE[k].fill }))} head="TWh" inside={(p) => whole(p.share)} />}</ShowMore>
  </div>;
}
