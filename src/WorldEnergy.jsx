import React, { useEffect, useMemo, useRef, useState } from 'react';
import { layout } from './streamLayout.mjs';

// World useful energy by source as a stream running down the card: each year's sources sit side by side around a
// fixed centre in one fixed order (fossil fuels on the left, clean power on the right), so every source keeps its lane
// and the stream's width is the total (see streamLayout.mjs). Years after a cut-off can sit on a grey band (the
// scenario years). Drawn as SVG at the card's width.
//
// Interaction follows the usual streamgraph practice: pointing at the stream shows one tooltip with every source's
// value that year and fades the other sources, since bands share their edges and an outline would fall on the
// neighbours. The key is also a filter: pressing sources keeps them in full colour and fades the rest until cleared.
//
// Colours: fossil fuels differ in hue and lightness (brown coal, black oil, grey gas) and every pair stays at least
// ΔE 15 apart under protanopia, deuteranopia and tritanopia (Machado 2009). Key order groups fossil fuels first.
export const SOURCES = [
  { key: 'coal', name: 'Coal', fill: '#7a4e2d', dark: true },
  { key: 'oil', name: 'Oil', fill: '#262626', dark: true },
  { key: 'gas', name: 'Gas', fill: '#b5b5b5' },
  { key: 'biomass', name: 'Traditional biomass', fill: '#e8d39a' },
  { key: 'nuclear', name: 'Nuclear', fill: '#6a51a3', dark: true },
  { key: 'renewables', name: 'Hydro and other renewables', short: 'Hydro and other', fill: '#009E73', dark: true },
  { key: 'wind', name: 'Wind', fill: '#56B4E9' },
  { key: 'solar', name: 'Solar', fill: '#E69F00' },
];
export const FOSSIL = ['coal', 'oil', 'gas'];
const BY_KEY = Object.fromEntries(SOURCES.map((s) => [s.key, s]));
// Faded sources all turn one light grey: fading by opacity would leave black oil a mid grey that reads as gas.
const INK = '#0b0c0c', GRID = 'rgba(0,0,0,0.07)', BAND = 'rgba(0,0,0,0.05)', FADED = '#e3e3e3', FADED_TEXT = '#9a9fa3';
const twh = (v) => Math.round(v).toLocaleString('en-US');
// Counts up to ten in words, as running text writes them.
export const spell = (n) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);
export const pct = (v) => `${v < 0.1 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`;

export function useWidth(initial) {
  const box = useRef(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!box.current) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  return [box, width];
}

export const toRecords = (rows, keys) => rows.map(([year, ...v]) => ({ year, ...Object.fromEntries(keys.map((k, i) => [k, v[i]])) }));
export const total = (r, keys) => keys.reduce((s, k) => s + r[k], 0);

// rows: [year, ...keys] a year. labels: [{ key, year, side? }] in priority order, drawn inside the band when it fits,
// else (wide screens only, when side is given) outside the stream with a leader. band: { from, label, short } greys
// the years after from. kindOf(year) names a year in the tooltip ('Estimate', 'Scenario'). maxTotal fixes the
// stream's centre and axis when the rows change (the scenario chart), axisMax the axis length. centre puts the stream
// in the middle on wide screens too, for leader labels on both sides; otherwise it sits right with labels on the left.
export default function EnergyStream({ rows, keys, labels = [], band, kindOf = () => null, axisMax, maxTotal: fixedMax, px, tickStep = 20, centre = false, label }) {
  const [box, width] = useWidth(960);
  const [hover, setHover] = useState(null); // { year, key, px, py } while pointing at the chart
  const [focus, setFocus] = useState([]); // sources pressed in the key
  const [preview, setPreview] = useState(null); // source under the pointer in the key
  const narrow = width < 640;
  const records = useMemo(() => toRecords(rows, keys), [rows, keys]);
  const { layers } = useMemo(() => layout(records, keys), [records, keys]);
  const maxTotal = fixedMax ?? Math.max(...records.map((r) => total(r, keys)));
  const Y0 = records[0].year, Y1 = records.at(-1).year;
  const PX = narrow ? px.narrow : px.wide, TOP = 24;
  const k = (width - (narrow ? 8 : 40)) / axisMax;
  // On phones the stream is centred; on wide screens too when asked, else it sits right with room for labels on the left.
  const cx = narrow || centre ? width / 2 : width - 20 - (maxTotal / 2) * k;
  const y = (t) => TOP + (t - Y0) * PX, x = (v) => cx + v * k;
  const H = y(Y1) + (narrow ? 64 : 70);
  const at = (layer, year) => layer.points[year - Y0];
  const textW = (s) => s.length * (narrow ? 8.4 : 9.4);
  const ticks = []; for (let yr = Math.ceil(Y0 / tickStep) * tickStep; yr <= Y1; yr += tickStep) ticks.push(yr);
  const axY = y(Y1) + 18, ax0 = x(-maxTotal / 2), axStep = narrow ? 50000 : 25000;
  const axisTicks = []; for (let v = 0; v <= axisMax; v += axStep) if (ax0 + v * k <= width - 2) axisTicks.push(v);

  // Sources drawn in full colour: the pressed ones, else the one pointed at in the key or the chart.
  const lit = focus.length ? focus : preview ? [preview] : hover?.key ? [hover.key] : null;
  const on = (key) => !lit || lit.includes(key);
  const fill = (key) => (on(key) ? BY_KEY[key].fill : FADED);
  const toggle = (key) => setFocus((f) => (f.includes(key) ? f.filter((x0) => x0 !== key) : [...f, key]));

  function point(e) {
    const r = e.currentTarget.getBoundingClientRect(), px0 = e.clientX - r.left, py = e.clientY - r.top;
    const year = Math.round(Y0 + (py - TOP) / PX);
    if (year < Y0 || year > Y1) { setHover(null); return; }
    const v = (px0 - cx) / k;
    const hit = layers.find((l) => { const p = at(l, year); return p.x1 > p.x0 && v >= p.x0 && v <= p.x1; });
    setHover({ year, key: hit?.key ?? null, px: px0, py });
  }

  const drawn = [];
  for (const l of labels.filter((q) => q.year >= Y0 && q.year <= Y1)) {
    const meta = BY_KEY[l.key], layer = layers.find((g) => g.key === l.key), p = at(layer, l.year);
    const name = narrow && meta.short ? meta.short : meta.name;
    const w = (p.x1 - p.x0) * k, mid = x((p.x0 + p.x1) / 2), py = y(l.year);
    if (!l.side && w > textW(name) + 10) {
      drawn.push(<text key={`${l.key}${l.year}`} x={mid} y={py + 5} textAnchor="middle" className="stream__label" fill={!on(l.key) ? FADED_TEXT : meta.dark ? '#fff' : INK}>{name}</text>);
    } else if (l.side && !narrow) {
      const row = layers.map((g) => at(g, l.year)).filter((q) => q.x1 > q.x0);
      const edge = l.side === 'right' ? x(Math.max(...row.map((q) => q.x1))) + 12 : x(Math.min(...row.map((q) => q.x0))) - 12;
      drawn.push(<g key={`${l.key}${l.year}`}>
        <line x1={mid} x2={edge} y1={py} y2={py} stroke={on(l.key) ? INK : FADED_TEXT} />
        <text x={edge + (l.side === 'right' ? 6 : -6)} y={py + 5} textAnchor={l.side === 'right' ? 'start' : 'end'} className="stream__label stream__label--halo" fill={on(l.key) ? INK : FADED_TEXT}>{name}</text>
      </g>);
    }
  }

  // The band label sits at the band's top: on the right on wide screens, where the stream leaves room, and in the tick
  // column on phones, where the stream nearly fills the width; a tick label it would touch is left out (its gridline stays).
  const bandLabel = band && (narrow
    ? <text x={0} y={y(band.from) + 16} className="stream__axis-title stream__label--halo">{band.short}</text>
    : <text x={width - 6} y={y(band.from) + 22} textAnchor="end" className="stream__axis-title stream__label--halo">{band.label}</text>);
  const tickLabels = ticks.filter((yr) => !(band && narrow && yr > band.from && y(yr) - y(band.from) < 40));

  let tip = null;
  if (hover) {
    const r = records[hover.year - Y0], sum = total(r, keys), kind = kindOf(hover.year);
    const items = SOURCES.filter((s) => r[s.key] > 0).sort((a, b) => r[b.key] - r[a.key]);
    // The tooltip sizes to its content and is anchored on the side away from the pointer, so no width is guessed.
    const away = hover.px > width / 2;
    const place = narrow ? (away ? { left: 0 } : { right: 0 }) : away ? { right: width - hover.px + 16 } : { left: hover.px + 16 };
    const top = Math.max(0, Math.min(H - 60 - items.length * 24, hover.py - 40));
    tip = <div className="stream__tip" style={{ ...place, top, maxWidth: width }} aria-hidden="true">
      <div className="stream__tip-head"><b>{hover.year}</b>{kind && <span>{kind}</span>}</div>
      <table><tbody>
        {items.map((s) => <tr key={s.key} className={(hover.key === s.key || focus.includes(s.key)) ? 'is-on' : undefined}>
          <td><i style={{ background: s.fill }} />{narrow && s.short ? s.short : s.name}</td><td>{twh(r[s.key])}</td><td>{r[s.key] / sum < 0.001 ? '<0.1%' : pct(r[s.key] / sum)}</td>
        </tr>)}
        <tr className="stream__tip-total"><td>Total, TWh</td><td>{twh(sum)}</td><td /></tr>
      </tbody></table>
    </div>;
  }

  return <div ref={box} className="stream">
    <div className="stream__key">
      {SOURCES.map((s) => <button key={s.key} type="button" aria-pressed={focus.includes(s.key)} className={focus.length && !focus.includes(s.key) ? 'is-faded' : undefined}
        onClick={() => toggle(s.key)} onMouseEnter={() => setPreview(s.key)} onMouseLeave={() => setPreview(null)} onFocus={() => setPreview(s.key)} onBlur={() => setPreview(null)}>
        <span style={{ background: s.fill }} />{s.name}
      </button>)}
      {focus.length > 0 && <button type="button" className="stream__clear" onClick={() => setFocus([])}>Show all</button>}
    </div>
    <p className="stream__hint">{narrow ? 'Tap the chart for each year\'s figures. Tap sources to highlight them.' : 'Point at the chart for each year\'s figures. Click sources to highlight them.'}</p>
    <div className="stream__plot">
      <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={label}
        onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null); }}>
        {band && <rect x={0} y={y(band.from)} width={width} height={y(Y1) - y(band.from)} fill={BAND} />}
        {ticks.map((yr) => <line key={yr} x1={0} x2={width} y1={y(yr)} y2={y(yr)} stroke={GRID} />)}
        {layers.map((layer) => {
          if (!layer.points.some((p) => p.x1 > p.x0)) return null;
          const left = layer.points.map((p) => `${x(p.x0).toFixed(1)},${y(p.t).toFixed(1)}`);
          const right = layer.points.map((p) => `${x(p.x1).toFixed(1)},${y(p.t).toFixed(1)}`).reverse();
          return <path key={layer.key} d={`M${left.join('L')}L${right.join('L')}Z`} fill={fill(layer.key)} stroke="#fff" strokeWidth={narrow ? 0.8 : 1.1} strokeLinejoin="round" className="stream__layer" />;
        })}
        {drawn}
        {tickLabels.map((yr) => <text key={yr} x={0} y={y(yr) - 5} className="stream__tick stream__tick--halo">{yr}</text>)}
        {bandLabel}
        {hover && <line x1={0} x2={width} y1={y(hover.year)} y2={y(hover.year)} stroke={INK} strokeWidth={1} strokeDasharray="3 3" pointerEvents="none" />}
        <line x1={ax0} x2={Math.min(width - 1, ax0 + axisMax * k)} y1={axY} y2={axY} stroke="#b1b4b6" />
        {axisTicks.map((v) => <g key={v}>
          <line x1={ax0 + v * k} x2={ax0 + v * k} y1={axY} y2={axY + 5} stroke="#b1b4b6" />
          <text x={ax0 + v * k} y={axY + 22} textAnchor={v === 0 ? 'start' : 'middle'} className="stream__tick">{v.toLocaleString('en-US')}</text>
        </g>)}
        <text x={narrow ? 0 : ax0} y={axY + 46} className="stream__axis-title">{narrow ? 'TWh a year, stream width' : 'TWh a year, the width of the stream'}</text>
      </svg>
      {tip}
    </div>
  </div>;
}

// History plus one scenario at a time: buttons pick the scenario and the scenario years slide to the new values.
const SCENARIO_FROM = 2000, TWEEN_MS = 450;
const SCENARIO_LABELS = [
  { key: 'solar', year: 2046 }, { key: 'wind', year: 2046 }, { key: 'renewables', year: 2046 }, { key: 'nuclear', year: 2046 },
  { key: 'gas', year: 2046 }, { key: 'oil', year: 2046 }, { key: 'coal', year: 2046 },
  { key: 'gas', year: 2012 }, { key: 'oil', year: 2012 }, { key: 'coal', year: 2012 },
];
// Scenarios come ordered from the most fossil fuel in the end year to the least (build.mjs), so one slider runs
// through them in that order.
export function ScenarioExplorer({ history, scenarios, keys, study, initial }) {
  const [id, setId] = useState(initial);
  const base = useMemo(() => history.filter((r) => r[0] >= SCENARIO_FROM), [history]);
  const target = useMemo(() => [...base, ...scenarios.find((s) => s.id === id).rows], [base, scenarios, id]);
  const [shown, setShown] = useState(target);
  const shownRef = useRef(shown);
  useEffect(() => {
    // Tween every value from what is on screen to the new scenario, so switching shows what changes.
    // Readers who ask for reduced motion get the new scenario at once.
    const ms = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TWEEN_MS;
    const from = shownRef.current, t0 = performance.now();
    let frame;
    const step = (now) => {
      const u = ms ? Math.min(1, (now - t0) / ms) : 1, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      const next = target.map((r, i) => r.map((v, j) => (j === 0 ? v : from[i][j] + (v - from[i][j]) * e)));
      shownRef.current = next;
      setShown(next);
      if (u < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  const at = scenarios.findIndex((s) => s.id === id), scenario = scenarios[at];
  const maxTotal = Math.max(...scenarios.flatMap((s) => s.rows.map(([, ...v]) => v.reduce((a, b) => a + b, 0))));
  const end = scenario.rows.at(-1), endRec = toRecords([end], keys)[0], endSum = total(endRec, keys);
  const fossil = FOSSIL.reduce((a, k) => a + endRec[k], 0) / endSum;
  return <div className="scenarios">
    <div className="scenarios__pick">
      <label htmlFor="scenario-range" className="scenarios__legend">Scenario</label>
      <div className="scenarios__row">
        <button type="button" className="scenarios__step" aria-label="Previous scenario, more fossil fuel" disabled={at === 0} onClick={() => setId(scenarios[at - 1].id)}>‹</button>
        <div className="scenarios__track">
          <input id="scenario-range" type="range" min={0} max={scenarios.length - 1} step={1} value={at}
            aria-valuetext={`${scenario.publisher} ${scenario.name}, ${at + 1} of ${scenarios.length}`} onChange={(e) => setId(scenarios[Number(e.target.value)].id)} />
          <div className="scenarios__ticks" aria-hidden="true">{scenarios.map((s, i) => <i key={s.id} className={i === at ? 'is-on' : undefined} />)}</div>
        </div>
        <button type="button" className="scenarios__step" aria-label="Next scenario, less fossil fuel" disabled={at === scenarios.length - 1} onClick={() => setId(scenarios[at + 1].id)}>›</button>
      </div>
      <div className="scenarios__ends" aria-hidden="true"><span>More fossil fuel</span><span>Less</span></div>
    </div>
    <p className="scenarios__note" aria-live="polite"><b className="scenarios__name">{scenario.publisher} {scenario.name}</b>{scenario.note} Fossil fuels supply {pct(fossil)} of useful energy in {end[0]}, solar {pct(endRec.solar / endSum)}.</p>
    <EnergyStream rows={shown} keys={keys} labels={SCENARIO_LABELS} axisMax={125000} maxTotal={maxTotal} px={{ narrow: 8, wide: 10 }} tickStep={10}
      band={{ from: study.estimateYear + 0.5, label: 'Scenario', short: 'Scenario' }}
      kindOf={(yr) => (yr > study.estimateYear ? `${scenario.publisher} ${scenario.name}` : yr === study.estimateYear ? 'Estimate' : null)}
      label={`World useful energy by source from ${SCENARIO_FROM} to ${end[0]} in the ${scenario.publisher} ${scenario.name} scenario: fossil fuels ${pct(fossil)} and solar ${pct(endRec.solar / endSum)} of ${twh(endSum)} TWh in ${end[0]}. The table lists every scenario.`} />
  </div>;
}
