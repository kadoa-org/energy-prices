// Renders public/data/og-europe-power-prices-by-hour.png (1200x630), the insight's map at the cheapest and the dearest
// hour of the year's average day, from the page's own data. Uses the installed Google Chrome (CHROME_PATH overrides).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BANDS, bandOf, hourLabel, meanOf } from '../src/PowerMap.jsx';

const root = resolve(import.meta.dirname, '..'), slug = 'europe-power-prices-by-hour', file = join(root, `public/data/insights/${slug}.json`);
const page = JSON.parse(readFileSync(file, 'utf8'));
// Without data the page says so, and ogInsights.mjs gives it a card with its title.
if (!page.unavailable) {
  const e = page.power, CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}; set CHROME_PATH to render the preview`);
  const at = (h) => Object.fromEntries(e.countries.map((c) => [c.code, c.years[e.thisYear]?.[h]]));
  const day = Array.from({ length: 24 }, (_, h) => meanOf(Object.values(at(h))));
  const low = day.indexOf(Math.min(...day)), high = day.indexOf(Math.max(...day));
  const map = (h) => { const v = at(h); return `<figure><figcaption>${hourLabel(h)}</figcaption><svg viewBox="0 165 1000 775">${e.map.shapes.map((s) => `<path d="${s.d}" fill="${v[s.code] == null ? '#dfe2e4' : bandOf(v[s.code]).fill}"/>`).join('')}</svg></figure>`; };
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=block"><style>
body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:30px 48px;font-family:"Atkinson Hyperlegible",Arial,sans-serif;color:#0b0c0c;background:#fff;position:relative}
h1{font-size:46px;line-height:1.1;margin:0 0 16px}div{display:flex;gap:20px}figure{margin:0;flex:1;position:relative;height:420px;overflow:hidden;background:#eef2f4}svg{width:100%;height:100%}
figcaption{position:absolute;left:18px;top:10px;font-size:46px;font-weight:700}path{stroke:#6f777b;stroke-width:.8}
ul{display:flex;list-style:none;margin:12px 0 0;padding:0;font-size:22px}li{flex:1}i{display:block;height:16px;margin-bottom:2px;box-shadow:inset 0 0 0 1px rgba(11,12,12,.18)}
p{position:absolute;left:48px;bottom:16px;margin:0;font-size:21px;color:#505a5f}
</style></head><body><h1>Wholesale electricity prices in Europe by hour</h1><div>${map(low)}${map(high)}</div><ul>${BANDS.map((b) => `<li><i style="background:${b.fill}"></i>${b.label.replace('<', '&lt;')}</li>`).join('')}</ul>
<p>Euros per megawatt-hour, average day in ${e.thisYear}. Source: Ember, SMARD.de · kadoa.com/energy-prices</p></body></html>`;
  const dir = mkdtempSync(join(tmpdir(), 'energy-og-'));
  try {
    writeFileSync(join(dir, 'og.html'), html);
    const out = join(root, `public/data/og-${slug}.png`);
    const run = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1200,630', '--force-device-scale-factor=1', '--virtual-time-budget=5000', `--screenshot=${out}`, `file://${join(dir, 'og.html')}`], { stdio: 'pipe', timeout: 40000 });
    if (run.status !== 0 || !existsSync(out)) throw new Error(`Chrome could not render the preview: ${run.stderr?.toString().slice(0, 300)}`);
    console.log(`Wrote public/data/og-${slug}.png`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
