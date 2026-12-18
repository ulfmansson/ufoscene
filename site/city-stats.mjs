#!/usr/bin/env node
// Which cities are ufoscene.net/wind opened from? Counts the lines that the CloudFront function logs
// for the wind page (`ufo-view wind SE Stockholm`, see view-stats.mjs) per city and per country.
// CloudFront works the city out from the IP address, so it is approximate: mobile and VPN traffic
// often shows up somewhere else. No IP address or visitor ID is logged: these are views, not people.
//
//   cd site && AWS_PROFILE=<your-profile> node city-stats.mjs prod [--days 30] [--top 25] [--country SE]
//   cd site && AWS_PROFILE=<your-profile> node city-stats.mjs --log-group <name> [--days 30]
//
// --days: how far back (default 30). --top: how many cities to list (default 25, 0 is all).
// --country: one country only, as a two-letter code. --json: everything as JSON instead of tables.
// Needs the same access as view-stats.mjs.

import { parseArgs, query } from './stats-query.mjs';

const USAGE = 'usage: AWS_PROFILE=<your-profile> node city-stats.mjs <stack> | --log-group <name>  [--days 30] [--top 25] [--country SE] [--json]';
const argv = process.argv.slice(2);
const take = (name, fallback, ok) => { // this script's own options, taken out before parseArgs sees the rest
  const i = argv.indexOf(name);
  if (i < 0) return fallback;
  const [, value = ''] = argv.splice(i, 2);
  if (ok.test(value)) return value;
  console.error(USAGE);
  process.exit(1);
};
const top = Number(take('--top', '25', /^\d+$/));
const only = take('--country', '', /^[a-z]{2}$/i).toUpperCase();
const { logGroup, days, asJson } = parseArgs(argv, USAGE);

const [rows, [all]] = await Promise.all([
  query(logGroup, days, ["filter @message like 'ufo-view wind '", 'parse @message /ufo-view wind (?<country>[A-Z]{2}|-) (?<city>.+)/', 'filter ispresent(country)', 'stats count(*) as n, max(@timestamp) as last by country, city', 'limit 10000'].join(' | ')),
  query(logGroup, days, ['filter @message like /ufo-view wind(\\s|$)/', 'stats count(*) as n'].join(' | ')),
]);

const named = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' });
const countryName = (code) => (code === '-' ? 'Unknown' : named.of(code));
const time = (v) => (v ? new Date(Number.isFinite(Number(v)) ? Number(v) : `${v.replace(' ', 'T')}Z`) : null); // Logs Insights gives milliseconds, or a date in UTC
const day = (d) => (d ? d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' }) : '');

const cities = rows
  .map((r) => ({ city: r.city.trim() === '-' ? 'Unknown' : r.city.trim(), country: r.country, views: Number(r.n), last: time(r.last) }))
  .filter((r) => !only || r.country === only)
  .sort((a, b) => b.views - a.views || a.city.localeCompare(b.city, 'sv'));
const total = cities.reduce((n, r) => n + r.views, 0);
const noPlace = Number(all?.n ?? 0) - rows.reduce((n, r) => n + Number(r.n), 0); // logged before the city was added
const countries = Object.values(
  cities.reduce((o, r) => {
    const c = (o[r.country] ??= { country: r.country, name: countryName(r.country), views: 0, cities: 0 });
    c.views += r.views;
    if (r.city !== 'Unknown') c.cities++;
    return o;
  }, {}),
).sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));

if (asJson) {
  console.log(JSON.stringify({ days, logGroup, total, noPlace: Math.max(0, noPlace), cities, countries }, null, 2));
  process.exit(0);
}

const known = cities.filter((r) => r.city !== 'Unknown').length;
console.log(`ufoscene.net/wind, last ${days} days${only ? `, ${countryName(only)}` : ''}: ${total} views from ${known} ${known === 1 ? 'city' : 'cities'}`);
if (noPlace > 0 && !only) console.log(`Not counted here: ${noPlace} views from before the city was logged.`);
if (!total) process.exit(0);

const share = (n) => `${((n / total) * 100).toFixed(1)} %`.padStart(7);
const bar = (n, most) => '█'.repeat(Math.max(1, Math.round((n / most) * 30)));
const shown = top ? cities.slice(0, top) : cities;
const w = Math.max(4, ...shown.map((r) => r.city.length));
const cw = Math.max(7, ...countries.map((r) => r.name.length));
console.log(`\n  ${'City'.padEnd(w)}  ${'Country'.padEnd(cw)}  ${'Views'.padStart(6)}  ${'Share'.padStart(7)}  Last view`);
for (const r of shown) console.log(`  ${r.city.padEnd(w)}  ${countryName(r.country).padEnd(cw)}  ${String(r.views).padStart(6)}  ${share(r.views)}  ${day(r.last).padEnd(10)}  ${bar(r.views, cities[0].views)}`);
const rest = cities.slice(shown.length);
if (rest.length) console.log(`  … and ${rest.length} more with ${rest.reduce((n, r) => n + r.views, 0)} views (--top 0 lists all)`);

if (countries.length > 1) {
  console.log(`\n  ${'Country'.padEnd(cw)}  ${'Views'.padStart(6)}  ${'Share'.padStart(7)}  Cities`);
  for (const r of countries) console.log(`  ${r.name.padEnd(cw)}  ${String(r.views).padStart(6)}  ${share(r.views)}  ${String(r.cities).padStart(6)}`);
}
