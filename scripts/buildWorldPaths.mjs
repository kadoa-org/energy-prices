// Writes src/worldPaths.json: one SVG path per country from Natural Earth's 1:110m boundaries (public domain), already in
// the Equal Earth projection so the map needs none at runtime. Rerun only when the boundaries change.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { geoEqualEarth, geoPath } from 'd3-geo';

const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson';
const res = await fetch(SOURCE, { headers: { 'user-agent': 'Kadoa datasets research bot' } });
if (!res.ok) throw new Error(`Natural Earth HTTP ${res.status}`);
const features = (await res.json()).features.filter((f) => f.properties.NAME !== 'Antarctica');
const polygons = (f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]);
// Natural Earth draws Crimea with the state that controls it; the map follows the UN General Assembly and shows it in Ukraine.
const by = (code) => features.find((f) => f.properties.ISO_A2_EH === code);
const isCrimea = (p) => p[0].every(([x, y]) => x > 32 && x < 37 && y > 44 && y < 46.5);
const russia = polygons(by('RU')), crimea = russia.filter(isCrimea);
if (crimea.length !== 1) throw new Error('Crimea is no longer its own polygon');
by('UA').geometry = { type: 'MultiPolygon', coordinates: [...polygons(by('UA')), ...crimea] };
by('RU').geometry = { type: 'MultiPolygon', coordinates: russia.filter((p) => !isCrimea(p)) };

const projection = geoEqualEarth().fitWidth(1000, { type: 'FeatureCollection', features });
const path = geoPath(projection).digits(1);
// The projection flattens the Arctic, so without a margin Greenland looks cut off.
const MARGIN = 10;
const [[, top], [, bottom]] = path.bounds({ type: 'FeatureCollection', features });
const countries = features.map((f) => { const [x, y] = path.centroid(f); return { code: f.properties.ISO_A2_EH, name: f.properties.NAME_LONG, d: path(f), x: Math.round(x), y: Math.round(y) }; });
writeFileSync(join(resolve(import.meta.dirname, '..'), 'src/worldPaths.json'), JSON.stringify({ top: Math.floor(top - MARGIN), height: Math.ceil(bottom - top + 2 * MARGIN), countries }));
console.log('Wrote src/worldPaths.json', countries.length, 'countries');
