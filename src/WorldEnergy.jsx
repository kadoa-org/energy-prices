import React, { useEffect, useMemo, useRef, useState } from 'react';
import { layout } from './streamLayout.mjs';

// World useful energy by source since 1880 as a ranked stream running down the card: each year's sources sit side by
// side around a fixed centre, smallest on the left, so the stream's width is the total and sources re-sort as they
// overtake one another (see streamLayout.mjs). The scenario years sit on a grey band. Drawn as SVG at the card's width.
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
  { key: 'p2x', name: 'Green hydrogen', fill: '#d4489a' },
];
const BY_KEY = Object.fromEntries(SOURCES.map((s) => [s.key, s]));
// Faded sources all turn one light grey: fading by opacity would leave black oil a mid grey that reads as gas.
const INK = '#0b0c0c', MUTED = '#6b7276', GRID = 'rgba(0,0,0,0.07)', BAND = '#f3f2f1', FADED = '#e3e3e3', FADED_TEXT = '#9a9fa3';
// Labels in priority order: inside the layer when it fits, else (wide screens only) outside the stream with a leader.
const LABELS = [
  { key: 'solar', year: 2054 }, { key: 'wind', year: 2054 }, { key: 'p2x', year: 2058 },
  { key: 'gas', year: 2012 }, { key: 'oil', year: 2012 }, { key: 'coal', year: 2012 },
  { key: 'coal', year: 1925, side: 'right' }, { key: 'biomass', year: 1905, side: 'left' },
  { key: 'renewables', year: 1985, side: 'left' }, { key: 'nuclear', year: 1998, side: 'left' },
];
const STEP = 0.25; // streamLayout's sampling step, in years
const twh = (v) => Math.round(v).toLocaleString('en-US');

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

export default function EnergyStream({ rows, keys, study }) {
  const [box, width] = useWidth(960);
  const [hover, setHover] = useState(null); // { year, key, px, py } while pointing at the chart
  const [focus, setFocus] = useState([]); // sources pressed in the key
  const [preview, setPreview] = useState(null); // source under the pointer in the key
  const narrow = width < 640;
  const records = useMemo(() => toRecords(rows, keys), [rows, keys]);
  const { layers } = useMemo(() => layout(records, keys), [records, keys]);
  const total = (r) => keys.reduce((s, k) => s + r[k], 0);
  const maxTotal = Math.max(...records.map(total));
  const Y0 = records[0].year, Y1 = records.at(-1).year;
  const PX = narrow ? 4 : 5, TOP = 24, axisMax = 125000;
  const k = (width - (narrow ? 8 : 40)) / axisMax;
  // Leave room on the left for leader labels; on phones the stream is centred.
  const cx = narrow ? width / 2 : width - 20 - (maxTotal / 2) * k;
  const y = (t) => TOP + (t - Y0) * PX, x = (v) => cx + v * k;
  const H = y(Y1) + (narrow ? 64 : 70);
  const at = (layer, year) => layer.points[Math.round((year - Y0) / STEP)];
  const textW = (s) => s.length * (narrow ? 8.4 : 9.4);
  const ticks = []; for (let yr = Y0; yr <= Y1; yr += 20) ticks.push(yr);
  const axY = y(Y1) + 18, ax0 = x(-maxTotal / 2), axStep = narrow ? 50000 : 25000;
  const axisTicks = []; for (let v = 0; v <= axisMax; v += axStep) if (ax0 + v * k <= width - 2) axisTicks.push(v);
  const s0 = study.lastActual + 0.5;
  const last = records.find((r) => r.year === study.lastActual), end = records.at(-1);
  const label = `World useful energy by source from ${Y0} to ${Y1}. In ${study.lastActual} the world used ${twh(total(last))} TWh, ${(last.solar / total(last) * 100).toFixed(1)}% from solar. In the fast-transition scenario the total reaches ${twh(total(end))} TWh in ${Y1}, ${Math.round(end.solar / total(end) * 100)}% from solar. The table tab lists every value.`;

  // Sources drawn in full colour: the pressed ones, else the one pointed at in the key or the chart.
  const lit = focus.length ? focus : preview ? [preview] : hover?.key ? [hover.key] : null;
  const on = (key) => !lit || lit.includes(key);
  const fill = (key) => (on(key) ? BY_KEY[key].fill : FADED);
  const toggle = (key) => setFocus((f) => (f.includes(key) ? f.filter((x0) => x0 !== key) : [...f, key]));

  function point(e) {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const year = Math.round(Y0 + (py - TOP) / PX);
    if (year < Y0 || year > Y1) { setHover(null); return; }
    const v = (px - cx) / k;
    const hit = layers.find((l) => { const p = at(l, year); return p.x1 > p.x0 && v >= p.x0 && v <= p.x1; });
    setHover({ year, key: hit?.key ?? null, px, py });
  }

  const labels = [];
  for (const l of LABELS) {
    const meta = BY_KEY[l.key], layer = layers.find((g) => g.key === l.key), p = at(layer, l.year);
    const name = narrow && meta.short ? meta.short : meta.name;
    const w = (p.x1 - p.x0) * k, mid = x((p.x0 + p.x1) / 2), py = y(l.year);
    if (!l.side && w > textW(name) + 10) {
      labels.push(<text key={`${l.key}${l.year}`} x={mid} y={py + 5} textAnchor="middle" className="stream__label" fill={!on(l.key) ? FADED_TEXT : meta.dark ? '#fff' : INK}>{name}</text>);
    } else if (l.side && !narrow) {
      const row = layers.map((g) => at(g, l.year)).filter((q) => q.x1 > q.x0);
      const edge = l.side === 'right' ? x(Math.max(...row.map((q) => q.x1))) + 12 : x(Math.min(...row.map((q) => q.x0))) - 12;
      labels.push(<g key={`${l.key}${l.year}`}>
        <line x1={mid} x2={edge} y1={py} y2={py} stroke={on(l.key) ? INK : FADED_TEXT} />
        <text x={edge + (l.side === 'right' ? 6 : -6)} y={py + 5} textAnchor={l.side === 'right' ? 'start' : 'end'} className="stream__label stream__label--halo" fill={on(l.key) ? INK : FADED_TEXT}>{name}</text>
      </g>);
    }
  }

  let tip = null;
  if (hover) {
    const r = records[hover.year - Y0], sum = total(r);
    const items = SOURCES.filter((s) => r[s.key] > 0).sort((a, b) => r[b.key] - r[a.key]);
    // The tooltip sizes to its content and is anchored on the side away from the pointer, so no width is guessed.
    const away = hover.px > width / 2;
    const place = narrow ? (away ? { left: 0 } : { right: 0 }) : away ? { right: width - hover.px + 16 } : { left: hover.px + 16 };
    const top = Math.max(0, Math.min(H - 60 - items.length * 24, hover.py - 40));
    tip = <div className="stream__tip" style={{ ...place, top, maxWidth: width }} aria-hidden="true">
      <div className="stream__tip-head"><b>{hover.year}</b>{hover.year > study.lastActual && <span>Scenario</span>}</div>
      <table><tbody>
        {items.map((s) => <tr key={s.key} className={(hover.key === s.key || focus.includes(s.key)) ? 'is-on' : undefined}>
          <td><i style={{ background: s.fill }} />{narrow && s.short ? s.short : s.name}</td><td>{twh(r[s.key])}</td><td>{r[s.key] / sum < 0.001 ? '<0.1' : (r[s.key] / sum * 100).toFixed(r[s.key] / sum < 0.1 ? 1 : 0)}%</td>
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
        <rect x={0} y={y(s0)} width={width} height={y(Y1) - y(s0)} fill={BAND} />
        {ticks.map((yr) => <line key={yr} x1={0} x2={width} y1={y(yr)} y2={y(yr)} stroke={GRID} />)}
        {layers.map((layer) => {
          if (!layer.points.some((p) => p.x1 > p.x0)) return null;
          const left = layer.points.map((p) => `${x(p.x0).toFixed(1)},${y(p.t).toFixed(1)}`);
          const right = layer.points.map((p) => `${x(p.x1).toFixed(1)},${y(p.t).toFixed(1)}`).reverse();
          return <path key={layer.key} d={`M${left.join('L')}L${right.join('L')}Z`} fill={fill(layer.key)} stroke="#fff" strokeWidth={narrow ? 0.8 : 1.1} strokeLinejoin="round" className="stream__layer" />;
        })}
        {labels}
        {ticks.map((yr) => <text key={yr} x={0} y={y(yr) - 5} className="stream__tick stream__tick--halo">{yr}</text>)}
        <text x={6} y={y(s0) + 22} className="stream__axis-title stream__label--halo">{narrow ? 'Scenario' : 'Fast-transition scenario'}</text>
        {hover && <g pointerEvents="none">
          <line x1={0} x2={width} y1={y(hover.year)} y2={y(hover.year)} stroke={INK} strokeWidth={1} strokeDasharray="3 3" />
        </g>}
        <line x1={ax0} x2={Math.min(width - 1, ax0 + axisMax * k)} y1={axY} y2={axY} stroke="#b1b4b6" />
        {axisTicks.map((v) => <g key={v}>
          <line x1={ax0 + v * k} x2={ax0 + v * k} y1={axY} y2={axY + 5} stroke="#b1b4b6" />
          <text x={ax0 + v * k} y={axY + 22} textAnchor={v === 0 ? 'start' : 'middle'} className="stream__tick">{v.toLocaleString('en-US')}</text>
        </g>)}
        <text x={ax0} y={axY + 46} className="stream__axis-title">TWh a year, the width of the stream</text>
      </svg>
      {tip}
    </div>
  </div>;
}

// Solar and wind output against the scenario path, one small panel each: the actual line solid, the path dashed.
export function PathCompare({ path }) {
  const [box, width] = useWidth(960);
  const narrow = width < 640;
  const panels = [
    { name: 'Solar', fill: '#b36b00', actual: 1, plan: 2 },
    { name: 'Wind', fill: '#1f78b4', actual: 3, plan: 4 },
  ];
  const pw = narrow ? width : (width - 40) / 2, H = 260, P = { l: 0, r: 132, t: 48, b: 28 };
  const max = Math.ceil(Math.max(...path.flatMap((r) => [r[2], r[4], r[1], r[3]])) / 1000) * 1000;
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const x = (i) => P.l + 20 + (i / (path.length - 1)) * (pw - P.l - P.r - 28);
  const ticks = []; for (let v = 0; v <= max; v += 1000) ticks.push(v);
  const line = (col) => path.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[col]).toFixed(1)}`).join('');
  const lastRow = path.at(-1);
  return <div ref={box} className="path-compare">
    {panels.map((p) => {
      const a = lastRow[p.actual], b = lastRow[p.plan], apart = Math.abs(y(a) - y(b)) < 36;
      const ay = y(a) + (apart && a < b ? 18 : apart ? -10 : 5), by = y(b) + (apart && a < b ? -10 : apart ? 18 : 5);
      return <svg key={p.name} width={pw} height={H} viewBox={`0 0 ${pw} ${H}`} role="img" aria-label={`${p.name}: ${twh(a)} TWh in ${lastRow[0]}, against ${twh(b)} TWh on the fast-transition path, ${Math.round((a / b) * 100)}% of it.`}>
        <text x={0} y={16} className="path-compare__title">{p.name}</text>
        {ticks.map((v) => <g key={v}>
          <line x1={0} x2={pw - P.r + 8} y1={y(v)} y2={y(v)} stroke={v ? GRID : 'rgba(0,0,0,0.4)'} />
          {v > 0 && <text x={0} y={y(v) - 4} className="stream__tick">{v.toLocaleString('en-US')}</text>}
        </g>)}
        {path.map((r, i) => <text key={r[0]} x={x(i)} y={H - 6} textAnchor="middle" className="stream__tick">{narrow && i % 2 ? '' : r[0]}</text>)}
        <path d={line(p.plan)} fill="none" stroke={MUTED} strokeWidth={2} strokeDasharray="5 4" />
        <path d={line(p.actual)} fill="none" stroke={p.fill} strokeWidth={3} />
        {path.map((r, i) => <circle key={r[0]} cx={x(i)} cy={y(r[p.actual])} r={3.5} fill={p.fill}><title>{`${r[0]}: ${twh(r[p.actual])} TWh, scenario ${twh(r[p.plan])} TWh`}</title></circle>)}
        <text x={x(path.length - 1) + 10} y={ay} className="path-compare__end" fill={p.fill}>Actual {twh(a)}</text>
        <text x={x(path.length - 1) + 10} y={by} className="path-compare__end" fill={MUTED}>Scenario {twh(b)}</text>
      </svg>;
    })}
  </div>;
}
