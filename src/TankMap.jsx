import React, { useState } from 'react';
import { FilterSelect } from './Figures';
import WORLD from './worldPaths.json';

// World map of what a full tank costs as a share of monthly pay, average or median. The bands are wide because pay
// outside the OECD and the EU is measured in different ways; the bands' colours stay ΔE 15 apart under protanopia,
// deuteranopia and tritanopia, and a country without data is hatched, so it is not read as a band.
export const BANDS = [
  { to: 2, label: 'Under 2%', fill: '#fff3cf' },
  { to: 5, label: '2 to 5%', fill: '#badd96' },
  { to: 10, label: '5 to 10%', fill: '#46b7a5' },
  { to: 20, label: '10 to 20%', fill: '#2075b6' },
  { to: 50, label: '20 to 50%', fill: '#50378e' },
  { to: Infinity, label: 'Over 50%', fill: '#180f36' },
];
export const bandOf = (share) => BANDS.find((b) => share < b.to);
// Above half a month's pay the figure depends mostly on how the pay was surveyed, so only the band is given.
export const worldShare = (v) => (v >= 50 ? 'Over 50%' : `${v.toFixed(1)}%`);
export const payBasis = (p) => `${p.basis === 'net' ? 'Take-home pay' : 'Pay before tax'}, ${p.year}`;

const PAY = [['average', 'Average'], ['median', 'Median']];
// The countries named in the key, under the band each falls in. Names on the map itself were unreadable at this width and
// hid the countries, so the map shows the pattern, the key the main figures, and the card any single country.
const NAMED = ['US', 'CA', 'AU', 'CH', 'SA', 'GB', 'JP', 'RU', 'DE', 'FR', 'CN', 'MX', 'ZA', 'IT', 'TR', 'BR', 'AR', 'TH', 'KE', 'VN', 'IN', 'ID', 'PH', 'EG', 'UA', 'NG', 'PK', 'BD'];
const SHORT = { US: 'US', GB: 'UK' };

export default function TankMap({ rows }) {
  const [hover, setHover] = useState(null);
  const [pay, setPay] = useState('average');
  const shown = rows.filter((r) => r[pay]);
  const by = Object.fromEntries(shown.map((r) => [r.code, r]));
  const row = hover && by[hover], shape = row && WORLD.countries.find((c) => c.code === hover);
  const place = shape && { ...(shape.x < 500 ? { left: `${(shape.x + 40) / 10}%` } : { right: `${(1040 - shape.x) / 10}%` }), top: `${Math.min(Math.max(((shape.y - WORLD.top - 60) / WORLD.height) * 100, 0), 68)}%` };
  const events = (code) => ({ onClick: () => setHover(code), onMouseEnter: () => setHover(code), onMouseLeave: () => setHover(null) });
  const drawn = [...WORLD.countries].sort((a, b) => (a.code === hover) - (b.code === hover));
  return <div className="explorer genmap worldtank">
    <div className="chart-filters"><FilterSelect label="Monthly pay" value={pay} options={PAY} onChange={setPay} /></div>
    <div className="explorer__map">
      <svg viewBox={`0 ${WORLD.top} 1000 ${WORLD.height}`} role="img" aria-label={`World map of the cost of a full tank as a share of ${pay} monthly pay, ${shown.length} countries. The figures are in the table.`}>
        <defs><pattern id="worldtank-none" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff" /><rect width="1.5" height="5" fill="#b1b4b6" /></pattern></defs>
        {drawn.map((c) => <path key={c.name} d={c.d} className={`worldtank__country${row && hover === c.code ? ' is-hover' : ''}`} style={{ fill: by[c.code] ? bandOf(by[c.code][pay].share).fill : 'url(#worldtank-none)' }} {...(by[c.code] ? events(c.code) : {})} />)}
      </svg>
      {row && <div className="explorer__card genmap__card" style={place} role="status">
        <strong>{row.name}</strong>
        <span><i style={{ background: bandOf(row[pay].share).fill }} />Share of {pay} pay<b>{worldShare(row[pay].share)}</b></span>
        <em>{payBasis(row[pay])}</em>
      </div>}
    </div>
    <div className="worldtank__key" role="group" aria-label={`Full tank as a share of ${pay} monthly pay`}>
      {BANDS.map((b) => <section key={b.label} style={{ borderTopColor: b.fill }}>
        <strong>{b.label}</strong>
        <ul>{NAMED.filter((c) => by[c] && bandOf(by[c][pay].share) === b).sort((x, y) => by[x][pay].share - by[y][pay].share).map((c) => <li key={c} className={hover === c ? 'is-hover' : ''} {...events(c)}>{SHORT[c] ?? by[c].name}{b.to < Infinity && <b>{worldShare(by[c][pay].share)}</b>}</li>)}</ul>
      </section>)}
    </div>
    <p className="worldtank__nodata"><i className="worldtank__none" />No data</p>
  </div>;
}
