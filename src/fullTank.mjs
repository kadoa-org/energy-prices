// What a full tank costs as a share of a month's take-home pay, for the US and every EU country.
export const TANK_LITERS = 60;
export const LITERS_PER_GALLON = 3.785411784;
export const TANK_GALLONS = TANK_LITERS / LITERS_PER_GALLON;

// The latest `count` weeks that every series has a price for, so all countries are averaged over the same Mondays.
export function sharedWeeks(lists, count = 4) {
  const [first, ...others] = lists.map((points) => new Set(points.map(([date]) => date)));
  return [...first].filter((date) => others.every((o) => o.has(date))).sort().slice(-count);
}

// One fuel: `prices` maps a country code to its weekly points, per gallon for the US and per liter elsewhere; `pay`
// maps the same codes to monthly take-home pay in the currency of the price.
export function tankCosts(prices, pay, count = 4) {
  const weeks = sharedWeeks(Object.values(prices), count);
  if (weeks.length < count) return null;
  const on = new Set(weeks);
  const costs = Object.fromEntries(Object.entries(prices).map(([code, points]) => {
    if (!(pay[code] > 0)) throw new Error(`No take-home pay for ${code}`);
    const price = points.filter(([date]) => on.has(date)).reduce((a, [, v]) => a + v, 0) / count;
    const tank = price * (code === 'US' ? TANK_GALLONS : TANK_LITERS);
    return [code, { tank, share: (tank / pay[code]) * 100 }];
  }));
  return { from: weeks[0], to: weeks.at(-1), costs };
}
