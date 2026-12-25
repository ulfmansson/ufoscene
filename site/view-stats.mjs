#!/usr/bin/env node
// Page views on ufoscene.net: per page and per day. Each page fetches /stats/view/<page> once
// when it opens (site/src/views.js), the CloudFront function logs one line per ping
// (`ufo-view <page>`) to CloudWatch Logs (us-east-1), and this script counts them with Logs
// Insights queries. No IP address or visitor ID is logged, so these are views, not visitors. The
// wind page's lines also have country and approximate city (`ufo-view wind SE Stockholm`).
//
//   cd site && AWS_PROFILE=<your-profile> node view-stats.mjs prod [--days 30]
//   cd site && AWS_PROFILE=<your-profile> node view-stats.mjs --log-group <name> [--days 30]
//
// <stack> reads the log group from the stack output playStatsLogGroup; stats-query.mjs says
// where the state of the stack is looked for (UFO_PULUMI_BACKEND, ~/.pulumi-ufoscene, the Pulumi CLI).
// --days: how far back (default 30). --json: the numbers as JSON instead of tables.
// Needs the AWS CLI; the profile needs logs:StartQuery and logs:GetQueryResults in us-east-1.

import { parseArgs, query } from './stats-query.mjs';

const { logGroup, days, asJson } = parseArgs(
  process.argv.slice(2),
  'usage: AWS_PROFILE=<your-profile> node view-stats.mjs <stack> | --log-group <name>  [--days 30] [--json]',
);

const views = ["filter @message like 'ufo-view '", "parse @message /ufo-view (?<page>[a-z0-9-]+)/", 'filter ispresent(page)'];
const [byPage, byDay, byCity] = await Promise.all([
  query(logGroup, days, [...views, 'stats count(*) as n by page'].join(' | ')),
  query(logGroup, days, [...views, 'stats count(*) as n by bin(1d) as day', 'sort day asc'].join(' | ')),
  query(logGroup, days, [views[0], 'parse @message /ufo-view wind (?<country>[A-Z]{2}|-) (?<city>.+)/', 'filter ispresent(country)', 'stats count(*) as n by country, city'].join(' | ')),
]);

const pages = byPage.map((f) => ({ page: f.page, views: Number(f.n) })).sort((a, b) => b.views - a.views || a.page.localeCompare(b.page));
const daily = byDay.map((f) => ({ day: String(f.day).slice(0, 10), views: Number(f.n) }));
const windCities = byCity.map((f) => ({ country: f.country, city: f.city.trim(), views: Number(f.n) })).sort((a, b) => b.views - a.views || a.city.localeCompare(b.city));
const total = pages.reduce((n, r) => n + r.views, 0);

if (asJson) {
  console.log(JSON.stringify({ days, logGroup, total, pages, daily, windCities }, null, 2));
  process.exit(0);
}

console.log(`ufoscene.net page views, last ${days} days: ${total}\n`);
if (!total) process.exit(0);
const w = Math.max(...pages.map((r) => r.page.length), 4);
console.log(`  ${'Page'.padEnd(w)}  ${'Views'.padStart(6)}`);
for (const r of pages) console.log(`  ${r.page.padEnd(w)}  ${String(r.views).padStart(6)}`);

const most = Math.max(...daily.map((r) => r.views));
console.log(`\n  ${'Day'.padEnd(10)}  ${'Views'.padStart(6)}`);
for (const r of daily) console.log(`  ${r.day}  ${String(r.views).padStart(6)}  ${'█'.repeat(Math.max(1, Math.round((r.views / most) * 40)))}`);

if (windCities.length) {
  console.log('\n  /wind by city (approximate; - is unknown)');
  for (const r of windCities) console.log(`  ${String(r.views).padStart(6)}  ${r.city}, ${r.country}`);
}
