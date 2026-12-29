import React, { useEffect, useMemo, useState } from 'react';
import { FilterSelect } from './Figures';
import { useWidth } from './WorldEnergy';
import { dateLabel, monthLabel } from './model.mjs';

// Day-ahead power prices in Europe, hour by hour: a map that plays through a day, or through the latest week, over a
// strip of bars with the average of the countries shown. Hours are Central European Time, so a frame is one moment.
//
// Every pair of band colours stays at least ΔE 16 apart under protanopia, deuteranopia and tritanopia. Below zero is the
// one blue, since a negative price is a different thing from a low one.
export const BANDS = [
  { to: 0, label: '<0', fill: '#0072B2', ink: '#fff' },
  { to: 50, label: '0', fill: '#fffbe3', ink: '#0b0c0c' },
  { to: 100, label: '50', fill: '#fde28a', ink: '#0b0c0c' },
  { to: 150, label: '100', fill: '#f9973a', ink: '#0b0c0c' },
  { to: 200, label: '150', fill: '#db4a2b', ink: '#fff' },
  { to: 300, label: '200', fill: '#9c1544', ink: '#fff' },
  { to: Infinity, label: '300+', fill: '#450a38', ink: '#fff' },
];
// The band is chosen from the price as printed, so a label and its colour never disagree.
const shownPrice = (v) => Math.round(v) || 0;
export const bandOf = (v) => BANDS.find((b) => shownPrice(v) < b.to);
export const euros = (v) => `${shownPrice(v) < 0 ? '−' : ''}€${Math.abs(shownPrice(v))}`;
export const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const addDay = (iso, n) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
export const meanOf = (values) => { const v = values.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

// Countries whose outline holds a price at this size; the rest show theirs in the card. The smaller ones drop their label
// on a phone. Positions move a label where the middle of the outline is not the middle of
// the land, and an outline in the country's own colour keeps a label readable where it runs over the coast.
export const LABELS = { FR: [-6, 0], ES: [0, 0], DE: [0, 4], PL: [0, 0], IT: [-34, -52], GB: [4, 26], SE: [-16, 60], NO: [-62, 118], FI: [6, 50], RO: [0, 0] };
export const SMALL = { PT: [0, 0], IE: [0, 0], AT: [14, 2], CZ: [0, 0], HU: [0, 0], BG: [0, 0], GR: [-30, -34], RS: [0, 0], LT: [0, 0], LV: [6, 0], EE: [4, 0], CH: [-2, 2], DK: [2, 4], SK: [0, 0], NL: [4, 0], BE: [0, 0] };

export default function PowerMap({ power }) {
  const { countries, months, thisYear, week, weekFrom, map } = power;
  const options = [[String(thisYear), `Average day in ${thisYear}`], ...[...months].reverse().map((m) => [m, `Average day in ${monthLabel(`${m}-01`)}`]), ['week', 'Latest 7 days, hour by hour']];
  const [period, setPeriod] = useState(String(thisYear));
  const [at, setAt] = useState(13);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(null);
  // ?period= opens the map on a month or on the latest week, and follows the choice, so a view can be linked.
  useEffect(() => { const q = new URLSearchParams(window.location.search).get('period'); if (options.some(([v]) => v === q)) setPeriod(q); }, []);
  const choose = (value) => {
    setPeriod(value); setPlaying(false); setAt(value === 'week' ? 0 : 13);
    const q = new URLSearchParams(window.location.search);
    if (value === String(thisYear)) q.delete('period'); else q.set('period', value);
    window.history.replaceState(null, '', `${window.location.pathname}${q.size ? `?${q}` : ''}${window.location.hash}`);
  };
  const isWeek = period === 'week';
  const rows = useMemo(() => countries.map((c) => ({ code: c.code, name: c.name, values: (isWeek ? c.week : period === String(thisYear) ? c.years[thisYear] : c.months[months.indexOf(period)]) ?? null })), [countries, period]);
  const frames = isWeek ? 168 : 24;
  const average = useMemo(() => Array.from({ length: frames }, (_, i) => meanOf(rows.map((r) => r.values?.[i]))), [rows, frames]);
  // An average day goes round until it is paused; the week plays once.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setAt((i) => (i + 1 < frames ? i + 1 : isWeek ? i : 0)), isWeek ? 220 : 550);
    return () => clearInterval(timer);
  }, [playing, frames, isWeek]);
  useEffect(() => { if (isWeek && at === frames - 1) setPlaying(false); }, [at, isWeek, frames]);

  const by = Object.fromEntries(rows.map((r) => [r.code, r]));
  const now = (code) => by[code]?.values?.[at] ?? null;
  const day = isWeek ? addDay(weekFrom, Math.floor(at / 24)) : null;
  const time = hourLabel(at % 24);
  const when = isWeek ? `${WEEKDAY[new Date(day).getUTCDay()]}, ${dateLabel(day)}` : options.find(([v]) => v === period)[1];
  const hovered = hover && by[hover]?.values && now(hover) != null ? by[hover] : null;
  const shape = hovered && map.shapes.find((s) => s.code === hover);
  const span = hovered && { low: Math.min(...hovered.values.filter((v) => v != null)), high: Math.max(...hovered.values.filter((v) => v != null)) };
  const place = shape && { ...(shape.x < map.width / 2 ? { left: `${Math.max(((shape.x + 90) / map.width) * 100, 2)}%` } : { right: `${((map.width - shape.x + 90) / map.width) * 100}%` }), top: `${Math.min(Math.max(((shape.y - 70) / map.height) * 100, 1), 80)}%` };
  const events = (code) => ({ onClick: () => setHover(code), onMouseEnter: () => setHover(code), onMouseLeave: () => setHover(null) });
  const drawn = [...map.shapes].sort((a, b) => (a.code === hover) - (b.code === hover));
  const label = ([code, [dx, dy]], small) => {
    const s = map.shapes.find((x) => x.code === code), v = now(code);
    return v != null && <text key={code} x={s.x + dx} y={s.y + dy + 6} className={`powermap__label${small ? ' powermap__label--small' : ''}`} style={{ fill: bandOf(v).ink, stroke: bandOf(v).fill }}>{euros(v).replace('€', '')}</text>;
  };
  // The strip starts at zero, or at the lowest average when that is below zero.
  const top = Math.max(...average), floor = Math.min(0, ...average), y = (v) => 60 - ((v - floor) / (top - floor)) * 56;
  return <div className={`explorer powermap${playing ? ' is-playing' : ''}`}>
    <div className="chart-filters"><FilterSelect label="Period" value={period} options={options} onChange={choose} /></div>
    <p className="powermap__now"><strong>{time}</strong><span>{when}. Average of the countries shown: {euros(average[at])}</span></p>
    <ul className="powermap__key" aria-label="Price in euros per megawatt-hour">{BANDS.map((b) => <li key={b.label}><i style={{ background: b.fill }} />{b.label}</li>)}</ul>
    <div className="explorer__map">
      <svg viewBox={`0 0 ${map.width} ${map.height}`} role="img" aria-label={`Map of wholesale electricity prices in ${rows.filter((r) => r.values?.[at] != null).length} European countries at ${time} Central European Time, ${when}. The average is ${euros(average[at])} per megawatt-hour.`}>
        <defs><pattern id="powermap-none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff" /><rect width="2" height="7" fill="#b1b4b6" /></pattern></defs>
        {drawn.map((s) => (by[s.code]
          ? <path key={s.code} d={s.d} className={`powermap__country${hovered && hover === s.code ? ' is-hover' : ''}`} style={{ fill: now(s.code) == null ? 'url(#powermap-none)' : bandOf(now(s.code)).fill }} {...events(s.code)} />
          : <path key={`${s.code}${s.name}`} d={s.d} className="powermap__land" />))}
        {Object.entries(LABELS).map((l) => label(l, false))}
        {Object.entries(SMALL).map((l) => label(l, true))}
      </svg>
      {hovered && <div className="explorer__card genmap__card powermap__card" style={place} role="status">
        <strong>{hovered.name}</strong>
        <span><i style={{ background: bandOf(now(hover)).fill }} />{time}<b>{euros(now(hover))}</b></span>
        <em>{isWeek ? 'This week' : 'Over the day'}: {euros(span.low)} to {euros(span.high)}</em>
      </div>}
    </div>
    <div className="explorer__time">
      <button type="button" className="explorer__play" onClick={() => { if (isWeek && at === frames - 1) setAt(0); setPlaying((p) => !p); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
      <div className="powermap__scrub">
        <svg viewBox={`0 0 ${frames} 64`} preserveAspectRatio="none" aria-hidden="true">{average.map((v, i) => <rect key={i} x={i + (isWeek ? 0 : 0.06)} width={isWeek ? 1 : 0.88} y={Math.min(y(v), y(0))} height={Math.max(Math.abs(y(v) - y(0)), 1)} fill={i === at ? '#0b0c0c' : '#b1b4b6'} />)}</svg>
        <input type="range" min={0} max={frames - 1} value={at} onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }} aria-label="Hour" aria-valuetext={`${time}, ${when}`} />
        <div className="powermap__ticks" aria-hidden="true">{(isWeek ? [weekFrom, addDay(weekFrom, 6)].map((d) => dateLabel(d)) : [0, 6, 12, 18, 23].map(hourLabel)).map((t) => <span key={t}>{t}</span>)}</div>
      </div>
    </div>
    <p className="worldtank__nodata"><i className="worldtank__none" />No price for this hour or period</p>
  </div>;
}

// The average price at each hour of the day in one country, one line a year.
const LINE_YEARS = [{ back: 7, colour: '#8a9195', ink: '#505a5f' }, { back: 3, colour: '#28a197', ink: '#1b6f68' }, { back: 0, colour: '#154275', ink: '#154275' }];
// `only` fixes the country, for its own page.
export function HourLines({ power, only }) {
  const [code, setCode] = useState(only ?? 'ES');
  const [box, measured] = useWidth(900);
  const width = Math.max(measured, 300), narrow = width < 640, H = narrow ? 320 : 400, left = 46, right = 52, top = 16, bottom = 34;
  const country = power.countries.find((c) => c.code === code);
  const lines = LINE_YEARS.map((l) => ({ ...l, year: power.thisYear - l.back, values: country.years[power.thisYear - l.back] })).filter((l) => l.values);
  const all = lines.flatMap((l) => l.values), max = Math.ceil(Math.max(...all) / 50) * 50, min = Math.min(0, Math.floor(Math.min(...all) / 50) * 50);
  const x = (h) => left + (h / 23) * (width - left - right), y = (v) => top + ((max - v) / (max - min)) * (H - top - bottom);
  const ticks = Array.from({ length: (max - min) / 50 + 1 }, (_, i) => min + i * 50);
  const ends = lines.map((l) => ({ ...l, y: y(l.values[23]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 19);
  return <div ref={box} className="hourlines">
    {!only && <div className="chart-filters"><FilterSelect label="Country" value={code} options={power.countries.filter((c) => c.years[power.thisYear]).map((c) => [c.code, c.name])} onChange={setCode} /></div>}
    <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`Average wholesale electricity price in ${country.name} at each hour of the day. ${lines.map((l) => `${l.year}: from ${euros(Math.min(...l.values))} to ${euros(Math.max(...l.values))}`).join('. ')}.`}>
      {ticks.map((v) => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#0b0c0c' : '#dfe2e4'} /><text x={0} y={y(v) + 5}>{euros(v)}</text></g>)}
      {[0, 6, 12, 18, 23].map((h) => <text key={h} x={x(h)} y={H - 8} textAnchor="middle">{hourLabel(h)}</text>)}
      {lines.map((l) => <path key={l.year} d={l.values.map((v, h) => `${h ? 'L' : 'M'}${x(h).toFixed(1)} ${y(v).toFixed(1)}`).join('')} fill="none" stroke={l.colour} strokeWidth={l.back ? 2.5 : 3.5} strokeLinejoin="round" />)}
      {lines.map((l) => l.values.map((v, h) => <circle key={`${l.year}-${h}`} cx={x(h)} cy={y(v)} r={9} fill="transparent"><title>{`${l.year}, ${hourLabel(h)}: ${euros(v)}`}</title></circle>))}
      {ends.map((l) => <text key={l.year} x={width - right + 8} y={l.y + 5} className="hourlines__name" style={{ fill: l.ink }}>{l.year}</text>)}
    </svg>
  </div>;
}

// How many hours of a year each country's price was below zero.
export function BelowZero({ power, bars: Bars }) {
  const years = power.years.filter((y) => power.countries.some((c) => c.below[y] > 0)).reverse();
  const [year, setYear] = useState(String(power.thisYear));
  const rows = power.countries.filter((c) => c.below[year] > 0).map((c) => ({ name: c.name, value: c.below[year] })).sort((a, b) => b.value - a.value);
  const none = power.countries.filter((c) => c.below[year] === 0).length;
  return <>
    <div className="chart-filters"><FilterSelect label="Year" value={year} options={years.map((y) => [String(y), y === power.thisYear ? `${y}, to ${dateLabel(power.through)}` : String(y)])} onChange={setYear} /></div>
    <Bars rows={rows} colour="#0072B2" format={(v) => v.toLocaleString('en-US')} head="Hours" />
    {none > 0 && <p className="chart-note">{none} countries had no hour below zero.</p>}
  </>;
}
