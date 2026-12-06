// Stream layout: each year's sources stacked side by side around a fixed centre in one fixed order, so every source
// keeps its lane for the whole period and the stream's width is the total.
//   layout(rows, keys) -> { layers: [{ key, points: [{ t, x0, x1 }] }] }
// keys give the order from the left. rows are yearly { year, [key]: value }; there is one point per row. x0 and x1 are
// in data units relative to the centre.
export function layout(rows, keys) {
  const layers = keys.map((key) => ({ key, points: [] }));
  for (const row of rows) {
    let x = -keys.reduce((s, k) => s + row[k], 0) / 2;
    for (const layer of layers) {
      layer.points.push({ t: row.year, x0: x, x1: x + row[layer.key] });
      x += row[layer.key];
    }
  }
  return { layers };
}
