import React, { useEffect, useRef, useState } from 'react';
import { FilterSelect, ShowMore } from './Figures';
import { SOURCE, whole } from './GenerationMap';
import { LABELS, SMALL } from './PowerMap';
import SplitBars from './SplitBars';
import { ValueRanking } from './StaplesChart';
import { BASE, eur, halfLabel, monthLabel, dateLabel } from './model.mjs';

export const europeUrl = (slug) => `${BASE}/europe${slug ? `/${slug}` : ''}`;

// What the map of Europe can show. `digits` is how a figure is printed on the map and in the key.
export const MEASURES = {
  electricity: { label: 'Home electricity', unit: 'a kWh', digits: 2, says: (d) => `Household electricity price a kWh, all taxes included, ${halfLabel(d).toLowerCase()}.` },
  gas: { label: 'Home natural gas', unit: 'a kWh', digits: 3, says: (d) => `Household natural gas price a kWh, all taxes included, ${halfLabel(d).toLowerCase()}.` },
  petrol: { label: 'Petrol', unit: 'a litre', digits: 2, says: (d) => `Euro-super 95 a litre at the pump, taxes included, week of ${dateLabel(d)}.` },
  diesel: { label: 'Diesel', unit: 'a litre', digits: 2, says: (d) => `Diesel a litre at the pump, taxes included, week of ${dateLabel(d)}.` },
  wholesale: { label: 'Wholesale electricity', unit: 'a MWh', digits: 0, says: (d) => `Average day-ahead price a megawatt-hour, ${monthLabel(d)}.` },
  renewables: { label: 'Renewable electricity', percent: true, digits: 0, says: () => 'Share of electricity generation from wind, solar, hydro, bioenergy and other renewables, latest 12 months.' },
};
export const show = (key, v) => (v == null ? '–' : MEASURES[key].percent ? whole(v) : eur(v, MEASURES[key].digits));

// Five bands with about as many countries in each, their edges rounded to the figures printed, so a label and its
// colour never disagree.
// The colours of the five steps, for maps drawn outside the page (styles.css has the same).
export const STEPS = ['#dcd6ec', '#b8add8', '#8f80bd', '#6a51a3', '#3f1f78'];
const CLASSES = ['tile--p1', 'tile--p2', 'tile--p3', 'tile--p4', 'tile--p5'];
export function bandsOf(values, digits) {
  const sorted = [...values].sort((a, b) => a - b), f = 10 ** digits;
  const edges = [...new Set([0.2, 0.4, 0.6, 0.8].map((q) => Math.round(sorted[Math.floor(q * sorted.length)] * f) / f))];
  return [...edges, Infinity].map((to, i) => ({ from: edges[i - 1] ?? null, to, cls: CLASSES[i] }));
}
const bandFor = (bands, v, digits) => bands.find((b) => Math.round(v * 10 ** digits) / 10 ** digits < b.to);

// The measure is shared by the map and its ranking and lives in the address (?show=gas), so a view can be linked.
export function useMeasure(available) {
  const [measure, setMeasure] = useState(available[0]);
  useEffect(() => { const q = new URLSearchParams(window.location.search).get('show'); if (available.includes(q)) setMeasure(q); }, []);
  const choose = (value) => {
    setMeasure(value);
    const q = new URLSearchParams(window.location.search);
    if (value === available[0]) q.delete('show'); else q.set('show', value);
    window.history.replaceState(null, '', `${window.location.pathname}${q.size ? `?${q}` : ''}${window.location.hash}`);
  };
  return [measure, choose];
}
export const MeasureSelect = ({ available, value, onChange }) => <div className="chart-filters"><FilterSelect label="Show" value={value} options={available.map((k) => [k, MEASURES[k].label])} onChange={onChange} /></div>;

export function EuropeMap({ countries, map, measure, date }) {
  const spec = MEASURES[measure], rows = countries.filter((c) => c[measure] != null).sort((a, b) => b[measure] - a[measure]);
  const by = Object.fromEntries(rows.map((c) => [c.code, c])), bands = bandsOf(rows.map((c) => c[measure]), spec.digits);
  const [hover, setHover] = useState(null);
  // On touch screens the first tap on a country shows its figure and the second opens its page.
  const tapped = useRef(null);
  const onTap = (code) => (e) => { if (!window.matchMedia('(hover: none)').matches || tapped.current === code) return; e.preventDefault(); tapped.current = code; setHover(code); };
  const events = (code) => ({ onClick: onTap(code), onMouseEnter: () => setHover(code), onMouseLeave: () => setHover(null), onFocus: () => setHover(code), onBlur: () => setHover(null) });
  const bandText = (b) => (b.from == null ? `Under ${show(measure, b.to)}` : b.to === Infinity ? `${show(measure, b.from)} or more` : `${show(measure, b.from)} to ${show(measure, b.to)}`);
  const cls = (c) => bandFor(bands, c[measure], spec.digits).cls;
  const at = by[hover], shape = at && map.shapes.find((s) => s.code === hover);
  const place = shape && { ...(shape.x < map.width / 2 ? { left: `${((shape.x + 70) / map.width) * 100}%` } : { right: `${((map.width - shape.x + 70) / map.width) * 100}%` }), top: `${Math.min(Math.max(((shape.y - 50) / map.height) * 100, 1), 85)}%`, bottom: 'auto' };
  const label = ([code, [dx, dy]], small) => {
    const s = map.shapes.find((x) => x.code === code), c = by[code];
    return c && <text key={code} x={s.x + dx} y={s.y + dy + 6} className={`europemap__label ${cls(c)}${small ? ' europemap__label--small' : ''}`}>{show(measure, c[measure]).replace(/[€%]/, '')}</text>;
  };
  return <div className="explorer europemap">
    <p className="dk-hint table-intro">{spec.says(date)}</p>
    <ul className="tilemap__legend" aria-hidden="true">{bands.map((b) => <li key={b.cls}><span className={`tilemap__swatch ${b.cls}`} />{bandText(b)}</li>)}</ul>
    <div className="explorer__map">
      <svg viewBox={`0 0 ${map.width} ${map.height}`} role="img" aria-label={`Map of Europe. ${spec.says(date)} Highest: ${rows[0].name}, ${show(measure, rows[0][measure])}. Lowest: ${rows.at(-1).name}, ${show(measure, rows.at(-1)[measure])}.`}>
        {map.shapes.filter((s) => !by[s.code]).map((s) => <path key={`${s.code}${s.name}`} d={s.d} className="powermap__land" />)}
        {[...rows].sort((a, b) => (a.code === hover) - (b.code === hover)).map((c) => {
          const s = map.shapes.find((x) => x.code === c.code); // Malta is too small for this map; the ranking has it.
          const path = s && <path d={s.d} className={`explorer__state ${cls(c)}${hover === c.code ? ' is-hover' : ''}`} />;
          return path && (c.slug ? <a key={c.code} href={europeUrl(c.slug)} aria-label={`${c.name}: ${show(measure, c[measure])}`} {...events(c.code)}>{path}</a> : <g key={c.code} {...events(c.code)}>{path}</g>);
        })}
        {Object.entries(LABELS).map((l) => label(l, false))}{Object.entries(SMALL).map((l) => label(l, true))}
      </svg>
      {at && <div className="explorer__card powermap__card" style={place} role="status"><strong>{at.name}</strong><span>{show(measure, at[measure])}{spec.unit ? ` ${spec.unit}` : ''}</span></div>}
    </div>
    {map.shapes.some((s) => s.code && !by[s.code]) && <p className="europemap__none"><i />No figure</p>}
  </div>;
}

export function EuropeRanking({ countries, measure, average, date }) {
  const rows = countries.filter((c) => c[measure] != null).sort((a, b) => b[measure] - a[measure]);
  return <><p className="dk-hint table-intro">{MEASURES[measure].says(date)}</p><ShowMore total={rows.length} initial={15} noun="countries">{(n) => <ValueRanking rows={rows.slice(0, n).map((c) => ({ name: c.name, value: c[measure], href: c.slug ? europeUrl(c.slug) : undefined }))} average={average} averageLabel="EU average" format={(v) => show(measure, v)} />}</ShowMore></>;
}

// Where a country's electricity comes from: a bar for each full year and one for the latest twelve months.
const MIX = [
  ['coal', 'Coal', 'coal'], ['gas', 'Natural gas', 'gas'], ['fossil', 'Other fossil', 'oil'], ['nuclear', 'Nuclear', 'nuclear'], ['hydro', 'Hydro', 'hydro'],
  ['wind', 'Wind', 'wind'], ['solar', 'Solar', 'solar'], ['bio', 'Bioenergy', 'biomass'], ['other', 'Other renewables', 'other'],
];
const twh = (v) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'));
export function mixRows({ keys, latest, years, through }) {
  const row = (name, values) => { const total = values.reduce((a, v) => a + v, 0); return { name, sum: total, total: twh(total), parts: MIX.map(([k, label, colour]) => ({ key: k, label, value: values[keys.indexOf(k)], share: (values[keys.indexOf(k)] / total) * 100, colour: SOURCE[colour].fill, ink: SOURCE[colour].ink })) }; };
  return [row(`Year to ${monthLabel(`${through}-01`).replace(/^(\w{3})\w*/, '$1')}`, latest), ...[...years].reverse().map(([y, v]) => row(String(y), v))];
}
export function CountryMix({ mix }) {
  const rows = mixRows(mix), used = MIX.filter(([k]) => rows.some((r) => r.parts.find((p) => p.key === k).share >= 0.5));
  return <div className="countrymix"><SplitBars rows={rows} keys={used.map(([, label, colour]) => ({ label, colour: SOURCE[colour].fill }))} head="TWh" inside={(p) => whole(p.share)} /></div>;
}
export const MIX_SOURCES = MIX.map(([key, label]) => ({ key, label }));
