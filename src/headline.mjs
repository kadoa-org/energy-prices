// The one sentence, title and description each price page leads with: the current price, its date and its place. The page
// and its search listing read them from here, so they always agree, and scripts/checkData.mjs checks them.
import { cents, dateLabel, eur, fixed, halfLabel, money, monthLabel } from './model.mjs';

// Search results cut titles at about 60 characters and descriptions at about 155, so each text is written in versions
// from full to short and the first that fits is used.
export const fit = (max, ...options) => {
  const text = options.find((t) => t && t.length <= max);
  if (!text) throw new Error(`No version fits ${max} characters: ${options.at(-1)}`);
  return text;
};
const yearChange = (v) => {
  if (v === null || v === undefined) return '';
  const size = fixed(Math.abs(v), Math.abs(v) < 10 ? 1 : 0);
  return Number(size) === 0 ? 'unchanged on a year earlier' : `${v > 0 ? 'up' : 'down'} ${size}% on a year earlier`;
};

// EIA's region names carry a district code (PADD 1A) that no reader uses.
export const areaName = (location) => (location.slug ? location.name.replace(/\s*\(PADD [^)]*\)/, '') : 'US');
export const inArea = (location) => {
  if (!location.slug) return 'in the US';
  const name = areaName(location);
  if (location.type !== 'padd' || name === 'New England') return `in ${name}`;
  return name === 'Rocky Mountain' ? 'in the Rocky Mountain region' : `in the ${name}`;
};
// EIA dates a retail survey by its Monday and a crude oil week by its last day.
export const weekText = (fuel, date) => `${fuel.spot ? 'week to' : 'week of'} ${dateLabel(date)}`;

const SUBJECT = { gasoline: 'Regular gas', diesel: 'Diesel', 'heating-oil': 'Heating oil', propane: 'Propane' };
export function fuelSentence({ fuel, location, lines }) {
  const s = lines[0].summary, change = yearChange(s.yearChange);
  const price = fuel.spot
    ? lines.map((l, i) => `${l.grade.split(',')[0]}${i ? '' : ' crude oil averaged'} ${money(l.summary.value)}${i ? '' : ' a barrel'}`).join(' and ')
    : `${SUBJECT[fuel.slug]} averaged ${money(s.value)} ${fuel.unit} ${inArea(location)}`;
  return `${price} in the ${weekText(fuel, s.date)}${change && (fuel.spot ? `. ${lines[0].grade.split(',')[0]} was ${change}` : `, ${change}`)}.`;
}
// The line under a fuel page's title. It stands on its own when quoted, so it names the place and the week; the figures
// below give the changes.
export function fuelLead({ fuel, location, lines }) {
  const { value, date } = lines[0].summary;
  const subject = fuel.spot ? `${lines[0].grade.split(',')[0]} crude oil` : SUBJECT[fuel.slug];
  return `${subject} averaged ${money(value)} ${fuel.unit}${fuel.spot ? '' : ` ${inArea(location)}`} in the ${weekText(fuel, date)}.`;
}
export const againstUS = (value, us) => {
  const gap = Math.round((value / us - 1) * 100);
  return gap === 0 ? 'About the same here' : `${Math.abs(gap)}% ${gap > 0 ? 'higher' : 'lower'} here`;
};
// The overview's sentence: both road fuels, which EIA dates alike.
export const homeSentence = (h) => `Regular gas averaged ${money(h.gasoline.value)} and diesel ${money(h.diesel.value)} a gallon in the US in the week of ${dateLabel(h.gasoline.date)}.`;
export function fuelTitle({ fuel, location, lines }) {
  const s = lines[0].summary, price = money(s.value), day = dateLabel(s.date);
  if (fuel.spot) return fit(60, `Crude Oil Prices: ${lines.map((l) => `${l.grade.split(',')[0]} ${money(l.summary.value)}`).join(', ')}, ${day}`);
  // Heating fuels are surveyed state by state, road fuels in only a few states.
  if (!location.slug) return fit(60, `US ${fuel.seo} Prices${fuel.seasonal ? ' by State' : ''}: ${price} a Gallon, ${day}`);
  const head = `${fuel.seo} Prices ${inArea(location)}: ${price}`;
  return fit(60, `${head} a Gallon, ${day}`, `${head}, ${day}`, head);
}
export function fuelDescription(page) {
  const { fuel, location, locations, usSummary } = page, first = fuelSentence(page);
  if (fuel.spot) return fit(155, `${first} Weekly EIA spot prices with charts and CSV.`, first);
  if (!location.slug) {
    const count = (type) => locations.filter((l) => l.type === type).length, states = count('state'), cities = count('city');
    return fit(155, states > 1 && `${first} Find prices near you: ${states} states${cities ? ` and ${cities} cities` : ''}, weekly from EIA.`, `${first} Prices by region, weekly from EIA.`, first);
  }
  return fit(155, `${first} US average ${money(usSummary.value)}. Weekly EIA prices, chart and CSV.`, `${first} US average ${money(usSummary.value)}.`, first);
}

export const electricitySentence = (name, f) => `Homes in ${name} paid ${cents(f.price12)} a kWh on average over the 12 months to ${monthLabel(f.month)}, about ${money(f.bill12, 0)} a month.`;
export const stateTitle = (s) => fit(60, `Electricity Prices in ${s.name}: ${cents(s.price12)} per kWh, ${monthLabel(s.month)}`, `Electricity Prices in ${s.name}: ${cents(s.price12)} per kWh`);
export const stateDescription = (s, us) => fit(155, `${electricitySentence(s.name, s)} US average ${cents(us.price12)}. EIA data since 2001.`, `${electricitySentence(s.name, s)} US average ${cents(us.price12)}.`, electricitySentence(s.name, s));

const span = (u) => `${u.missing?.length ? `${12 - u.missing.length} of the ` : ''}12 months to ${monthLabel(u.month)}`;
export const utilitySentence = (u) => `${u.name} homes paid ${cents(u.price12)} a kWh on average over ${u.missing?.length ? '' : 'the '}${span(u)}, about ${money(u.bill12, 0)} a month.`;
// A month EIA left blank is named, never filled in.
export const missingNote = (u) => (u.missing?.length ? `EIA has no figure for ${u.missing.map(monthLabel).join(' and ')}, so the 12-month figures cover the other ${12 - u.missing.length} months.` : null);
const rates = (u) => (/\bElectric$/.test(u.name) ? 'Rates' : 'Electricity Rates');
export const utilityTitle = (u, st) => fit(60, `${u.name} ${rates(u)} in ${st.name}: ${cents(u.price12)} per kWh`, `${u.name} ${rates(u)}, ${st.code}: ${cents(u.price12)} per kWh`, `${u.name} Rates, ${st.code}: ${cents(u.price12)} per kWh`, `${u.name} Rates, ${st.code}`, `${u.name}, ${st.code}`);
export const utilityDescription = (u, st) => fit(155, `${utilitySentence(u)} ${st.name} average ${cents(st.price12)}.`, utilitySentence(u), `${u.name}: ${cents(u.price12)} a kWh, about ${money(u.bill12, 0)} a month, ${span(u)}.`);

// European countries: homes' electricity from Eurostat, per half year, and pump prices from the EU's weekly survey.
const inHalf = (iso) => `in the ${halfLabel(iso).toLowerCase()}`;
export const theCountry = (name) => (name === 'Netherlands' ? 'the Netherlands' : name);
export const countryTitle = (c) => fit(60, c.gas && c.petrol && `Energy Prices in ${theCountry(c.name)}: Electricity, Gas, Petrol, Diesel`, c.gas && c.petrol && `Energy Prices in ${theCountry(c.name)}: Electricity, Gas, Petrol`, c.petrol && `Energy Prices in ${theCountry(c.name)}: Electricity, Petrol, Diesel`, `Energy Prices in ${theCountry(c.name)}`);
export const countryDescription = (c, eu) => {
  const first = `Homes in ${theCountry(c.name)} paid ${eur(c.electricity.value)} a kWh for electricity ${inHalf(c.electricity.date)}, against ${eur(eu.electricity.value)} in the EU.`;
  return fit(155, c.gas && c.petrol && `${first} Gas, petrol and diesel prices too.`, c.petrol && `${first} Petrol and diesel too.`, first);
};
export const europeSentence = ({ eu, high, low }) => `Homes in the EU paid ${eur(eu.electricity.value)} a kWh for electricity on average ${inHalf(eu.electricity.date)}, from ${eur(low.value)} in ${theCountry(low.name)} to ${eur(high.value)} in ${theCountry(high.name)}.`;
