// Ranked stream layout: layers stacked side by side around a fixed centre, ordered smallest to largest from the left.
// The order is kept until a layer outgrows its right-hand neighbour by more than SWAP (relative) and MIN_GAP of the
// total, then every layer is re-sorted and slides to its new place over EASE years, so near ties do not flicker.
//   layout(rows, keys) -> { layers: [{ key, points: [{ t, x0, x1 }] }], swaps: [year] }
// x0 and x1 are in data units relative to the centre (x0 < 0 < x1 for the middle layer). rows are yearly
// { year, [key]: value }.
const SWAP = 0.12,
  MIN_GAP = 0.01,
  EASE = 5,
  STEP = 0.25;

const smooth = (u) => u * u * (3 - 2 * u);
const sorted = (row, keys) => [...keys].sort((a, b) => row[a] - row[b] || keys.indexOf(a) - keys.indexOf(b));

function needsSort(order, row, keys) {
  const total = keys.reduce((s, k) => s + row[k], 0);
  for (let i = 0; i + 1 < order.length; i++) {
    const a = row[order[i]],
      b = row[order[i + 1]];
    if (a > b * (1 + SWAP) && a - b > total * MIN_GAP) return true;
  }
  return false;
}

// Left edge of every layer for one order, relative to the centre.
function stack(order, row) {
  const total = order.reduce((s, k) => s + row[k], 0);
  let x = -total / 2;
  const left = {};
  for (const k of order) {
    left[k] = x;
    x += row[k];
  }
  return left;
}

export function layout(rows, keys) {
  // Orders in force: [{ from, order, prev }] where prev is the order being eased out of.
  const epochs = [{ from: rows[0].year, order: sorted(rows[0], keys), prev: null }];
  for (const row of rows) {
    const cur = epochs.at(-1);
    if (row.year < cur.from + EASE) continue;
    if (needsSort(cur.order, row, keys)) epochs.push({ from: row.year, order: sorted(row, keys), prev: cur.order });
  }
  const at = (t) => {
    const i = Math.min(rows.length - 2, Math.max(0, Math.floor(t - rows[0].year)));
    const a = rows[i],
      b = rows[i + 1],
      u = (t - a.year) / (b.year - a.year);
    return Object.fromEntries(keys.map((k) => [k, a[k] * (1 - u) + b[k] * u]));
  };
  const layers = keys.map((key) => ({ key, points: [] }));
  const end = rows.at(-1).year;
  for (let t = rows[0].year; t <= end + 1e-9; t += STEP) {
    const row = at(t);
    const epoch = epochs.findLast((e) => e.from <= t);
    const now = stack(epoch.order, row);
    const u = epoch.prev ? Math.min(1, (t - epoch.from) / EASE) : 1;
    const before = u < 1 ? stack(epoch.prev, row) : now;
    const s = smooth(u);
    for (const layer of layers) {
      const x0 = before[layer.key] * (1 - s) + now[layer.key] * s;
      layer.points.push({ t, x0, x1: x0 + row[layer.key] });
    }
  }
  return { layers, swaps: epochs.slice(1).map((e) => e.from) };
}
