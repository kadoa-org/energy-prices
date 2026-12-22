import { cents, money } from './model.mjs';
// Prices in the unit people read them in: electricity in cents a kilowatt-hour, everything else in dollars.
export const priceText = (v, unit) => (/kWh/.test(unit) ? cents(v == null ? v : v * 100) : money(v));
