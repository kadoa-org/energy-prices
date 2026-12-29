// Writes src/europePaths.json: one SVG path per European country from Natural Earth's 1:50m boundaries (public domain),
// already projected and cut to the frame, so the map needs no projection at runtime. The data build copies it into the one page that draws it. Rerun only when the boundaries change.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { geoConicConformal, geoPath } from 'd3-geo';

const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const res = await fetch(SOURCE, { headers: { 'user-agent': 'Kadoa datasets research bot' } });
if (!res.ok) throw new Error(`Natural Earth HTTP ${res.status}`);
const features = (await res.json()).features;
const polygons = (f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]);
// Natural Earth draws Crimea with the state that controls it; the map follows the UN General Assembly and shows it in Ukraine.
const code = (f) => (f.properties.NAME === 'Kosovo' ? 'XK' : f.properties.ISO_A2_EH);
const by = (c) => features.find((f) => code(f) === c);
const isCrimea = (p) => p[0].every(([x, y]) => x > 32 && x < 37 && y > 44 && y < 46.5);
const crimea = polygons(by('RU')).filter(isCrimea);
if (crimea.length !== 1) throw new Error('Crimea is no longer its own polygon');
by('UA').geometry = { type: 'MultiPolygon', coordinates: [...polygons(by('UA')), ...crimea] };
by('RU').geometry = { type: 'MultiPolygon', coordinates: polygons(by('RU')).filter((p) => !isCrimea(p)) };

const WIDTH = 1000, HEIGHT = 960;
// The frame runs from Portugal to Moldova and from Crete to the North Cape.
const FRAME = { type: 'MultiPoint', coordinates: [[-10.2, 36.8], [-10.5, 52], [26, 71.2], [30.2, 46], [28.3, 35.6], [-9, 38.5]] };
const projection = geoConicConformal().rotate([-12, 0]).center([0, 53]).parallels([42, 62]).fitExtent([[14, 14], [WIDTH - 14, HEIGHT - 14]], FRAME).clipExtent([[0, 0], [WIDTH, HEIGHT]]);
const path = geoPath(projection).digits(0);
const near = (f) => polygons(f).filter((p) => p[0].some(([x, y]) => x > -26 && x < 62 && y > 27 && y < 82));
const countries = features.map((f) => ({ f, polys: near(f) })).filter(({ polys }) => polys.length).map(({ f, polys }) => {
  // The label point is the middle of the largest part, so islands do not pull it out to sea.
  const main = polys.map((c) => ({ type: 'Polygon', coordinates: c })).sort((a, b) => path.area(b) - path.area(a))[0];
  const [x, y] = path.centroid(main);
  // Islets too small to see are dropped; a microstate keeps its only part.
  const seen = polys.filter((c) => path.area({ type: 'Polygon', coordinates: c }) > 3);
  return { code: code(f), name: f.properties.NAME_LONG, d: path({ type: 'MultiPolygon', coordinates: seen.length ? seen : polys }), x: Math.round(x), y: Math.round(y) };
}).filter((c) => c.d);
writeFileSync(join(resolve(import.meta.dirname, '..'), 'src/europePaths.json'), JSON.stringify({ width: WIDTH, height: HEIGHT, countries }));
console.log('Wrote src/europePaths.json', countries.length, 'countries', countries.map((c) => c.code).join(' '));
