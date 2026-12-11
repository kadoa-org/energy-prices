import React from 'react';
import { useWidth } from './WorldEnergy';

// Monthly change in US consumer prices with and without energy: a pair of columns per month, all prices in the
// site's blue and prices without energy in grey, so the gap between them is energy. A dashed rule marks the start of
// the war with Iran. The all-prices columns carry their values, which the grey ones would crowd; on a phone the
// values go. The table tab holds every value.
export const ALL = '#154275', LESS = '#b1b4b6';
const MUTED = '#6b7276', GRID = 'rgba(0,0,0,0.06)', AXIS = 'rgba(0,0,0,0.45)', INK = '#0b0c0c';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const signed = (v, d = 1) => {
  const t = Math.abs(v).toFixed(d);
  return `${Number(t) === 0 ? '' : v < 0 ? '−' : '+'}${t}%`;
};

export default function EnergyCpi({ rows, war = '2026-03' }) {
  const [box, width] = useWidth(1000);
  const narrow = width < 640;
  const H = narrow ? 330 : 410, P = { l: narrow ? 50 : 52, r: 4, t: 70, b: 30 };
  const YMIN = -0.6, YMAX = 1.0, step = narrow ? 0.4 : 0.2;
  const slot = (width - P.l - P.r) / rows.length, bw = Math.min(slot * 0.36, 30), gap = 2;
  const x = (i) => P.l + i * slot + slot / 2;
  const y = (v) => P.t + ((YMAX - v) / (YMAX - YMIN)) * (H - P.t - P.b);
  // Ticks run from a multiple of the step, so zero is always one of them.
  const ticks = []; for (let v = Math.ceil(YMIN / step - 1e-9) * step; v <= YMAX + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);
  const warX = x(rows.findIndex((r) => r.month === war)) - slot / 2;
  const name = (m) => MONTHS[Number(m.slice(5, 7)) - 1];
  const bar = (v, cx, fill, key, label) => {
    const y0 = y(Math.max(v, 0)), y1 = y(Math.min(v, 0));
    return <g key={key}>
      <rect x={cx - bw / 2} y={y0} width={bw} height={Math.max(y1 - y0, 1)} fill={fill}><title>{label}</title></rect>
      {!narrow && fill === ALL && <text x={cx} y={v < 0 ? y1 + 16 : y0 - 6} textAnchor="middle" className="energy-cpi__value" style={{ fill: ALL }}>{signed(v)}</text>}
    </g>;
  };
  const label = `Monthly change in US consumer prices in 2026. ${rows.map((r) => `${name(r.month)}: ${signed(r.all)} with energy, ${signed(r.less)} without`).join('; ')}.`;
  return <div ref={box} className="energy-cpi">
    <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={label}>
      {ticks.map((v) => <g key={v}><line x1={P.l} x2={width - P.r} y1={y(v)} y2={y(v)} stroke={v ? GRID : AXIS} /><text x={P.l - 6} y={y(v) + 5} textAnchor="end" className="energy-cpi__tick">{v ? signed(v) : '0%'}</text></g>)}
      {[[ALL, 'All prices'], [LESS, 'Without energy']].map(([fill, text], i) => <g key={text} transform={`translate(${i * (narrow ? 104 : 120)},8)`}><rect width={14} height={14} fill={fill} /><text x={20} y={12} className="energy-cpi__key">{text}</text></g>)}
      <line x1={warX} x2={warX} y1={P.t - 22} y2={H - P.b} stroke={INK} strokeDasharray="4 4" />
      <text x={warX + 6} y={P.t - 10} className="energy-cpi__note">{narrow ? 'War with Iran, 28 Feb' : 'War with Iran begins, 28 February'}</text>
      {rows.map((r, i) => <g key={r.month}>
        {bar(r.all, x(i) - bw / 2 - gap / 2, ALL, 'all', `${name(r.month)}: all prices ${signed(r.all, 2)}`)}
        {bar(r.less, x(i) + bw / 2 + gap / 2, LESS, 'less', `${name(r.month)}: without energy ${signed(r.less, 2)}`)}
        <text x={x(i)} y={H - 8} textAnchor="middle" className="energy-cpi__tick">{narrow && i % 2 ? '' : name(r.month)}</text>
      </g>)}
    </svg>
  </div>;
}
