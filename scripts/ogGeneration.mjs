// Renders public/data/og-largest-electricity-source-by-state.png (1200x630), the insight's map cut down for a link
// preview, from the page's own data. Uses the installed Google Chrome (CHROME_PATH overrides), as ogMap.mjs does.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { GENERATION_SOURCES, SOURCE, countLeads, mixOf, spanLabel } from '../src/GenerationMap.jsx';
import PATHS from '../src/usStatePaths.json';

const root = resolve(import.meta.dirname, '..'), slug = 'largest-electricity-source-by-state';
const { generation: g } = JSON.parse(readFileSync(join(root, `public/data/insights/${slug}.json`), 'utf8'));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}; set CHROME_PATH to render the preview`);
const last = g.periods.length - 1, now = countLeads(g.states, g.keys, last);
const paths = g.states.map((s) => `<path d="${PATHS[s.code].d}" fill="${SOURCE[mixOf(s.rows[last], g.keys).top.key].fill}"/>`).join('');
const key = GENERATION_SOURCES.filter((s) => now[s.key]).sort((a, b) => now[b.key] - now[a.key]).map((s) => `<li><i style="background:${s.fill}"></i>${s.name}<b>${now[s.key]}</b></li>`).join('');
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=block"><style>
body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:40px 56px;font-family:"Atkinson Hyperlegible",Arial,sans-serif;color:#0b0c0c;background:#fff;position:relative}
h1{font-size:48px;line-height:1.1;margin:0 0 18px}ul{list-style:none;margin:0;padding:0;width:330px}
li{display:flex;align-items:center;gap:14px;font-size:36px;line-height:54px}li b{margin-left:auto}i{width:28px;height:28px}
svg{position:absolute;right:40px;top:116px;width:750px}path{stroke:#fff;stroke-width:1.5}
p{position:absolute;left:56px;bottom:26px;margin:0;font-size:23px;color:#505a5f}
</style></head><body><h1>Most produced type of electricity in each state</h1><ul>${key}</ul><svg viewBox="0 0 975 610">${paths}</svg>
<p>Number of states led, ${spanLabel('latest', g.study.through)}. Source: EIA · kadoa.com/energy-prices</p></body></html>`;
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
