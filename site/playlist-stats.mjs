#!/usr/bin/env node
// The top list of ufoscene.net playlists: how often each one was started with "Play in Spotify"
// or "Open in Spotify" in the panel (P). The page pings /stats/play/<id>/<play|open>, the
// CloudFront function logs one line per ping to CloudWatch Logs (us-east-1), and this script
// counts them with a Logs Insights query. Nothing about the visitor is logged.
//
//   cd site && AWS_PROFILE=<your-profile> node playlist-stats.mjs prod [--days 30]
//   cd site && AWS_PROFILE=<your-profile> node playlist-stats.mjs --log-group <name> [--days 30]
//
// <stack> reads the log group from `pulumi stack output playStatsLogGroup` in site/infra.
// --days: how far back (default 30). --json: the rows as JSON instead of a table.
// Needs the AWS CLI; the profile needs logs:StartQuery and logs:GetQueryResults in us-east-1.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = dirname(fileURLToPath(import.meta.url));
const REGION = 'us-east-1'; // CloudFront Functions always log here

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const usage = () => {
  console.error('usage: AWS_PROFILE=<your-profile> node playlist-stats.mjs <stack> | --log-group <name>  [--days 30] [--json]');
  process.exit(1);
};
if (args.includes('--help') || args.includes('-h')) usage();
const days = Number(opt('--days') ?? 30);
if (!(days > 0)) usage();
const asJson = args.includes('--json');
const stack = args.find((a, i) => !a.startsWith('-') && !['--days', '--log-group'].includes(args[i - 1]));

const run = (cmd, argv, cwd) => execFileSync(cmd, argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

let logGroup = opt('--log-group');
if (!logGroup) {
  if (!stack) usage();
  logGroup = run('pulumi', ['stack', 'output', 'playStatsLogGroup', '-s', stack], join(SITE, 'infra'));
  if (!logGroup) {
    console.error(`Stack ${stack} has no playStatsLogGroup output yet: deploy it first (./deploy.sh ${stack}).`);
    process.exit(1);
  }
}

const aws = (...argv) => JSON.parse(run('aws', [...argv, '--region', REGION, '--output', 'json']));

const end = Math.floor(Date.now() / 1000);
const start = end - Math.round(days * 86400);
const query = [
  "filter @message like 'ufo-play '",
  "parse @message /ufo-play (?<playlist>[a-z0-9-]+) (?<how>play|open)/",
  'filter ispresent(playlist)',
  'stats count(*) as n by playlist, how',
].join(' | ');

let queryId;
try {
  ({ queryId } = aws('logs', 'start-query', '--log-group-name', logGroup, '--start-time', String(start), '--end-time', String(end), '--query-string', query));
} catch {
  console.error(`\nCould not query ${logGroup} in ${REGION}. No play has been counted yet if the log group does not exist.`);
  process.exit(1);
}

let result;
for (;;) {
  result = aws('logs', 'get-query-results', '--query-id', queryId);
  if (!['Scheduled', 'Running'].includes(result.status)) break;
  await new Promise((ok) => setTimeout(ok, 1000));
}
if (result.status !== 'Complete') {
  console.error(`The query ended as ${result.status}.`);
  process.exit(1);
}

// one row per playlist: play + open, with the title from index.json
const index = JSON.parse(readFileSync(join(SITE, '..', 'web', 'playlists', 'index.json'), 'utf8'));
const rows = new Map(index.map((p) => [p.id, { id: p.id, title: p.title, play: 0, open: 0, total: 0 }]));
for (const fields of result.results) {
  const f = Object.fromEntries(fields.map((x) => [x.field, x.value]));
  const row = rows.get(f.playlist) ?? { id: f.playlist, title: `(${f.playlist}, not in index.json)`, play: 0, open: 0, total: 0 };
  row[f.how] += Number(f.n);
  row.total += Number(f.n);
  rows.set(f.playlist, row);
}
const top = [...rows.values()].sort((a, b) => b.total - a.total || b.play - a.play || a.title.localeCompare(b.title));

if (asJson) {
  console.log(JSON.stringify({ days, logGroup, playlists: top }, null, 2));
  process.exit(0);
}

const sum = top.reduce((n, r) => n + r.total, 0);
console.log(`ufoscene.net playlists, last ${days} days: ${sum} starts (Play in Spotify + Open in Spotify)\n`);
const w = Math.max(...top.map((r) => r.title.length), 8);
console.log(`  #  ${'Playlist'.padEnd(w)}  ${'Total'.padStart(5)}  ${'Play'.padStart(5)}  ${'Open'.padStart(5)}`);
top.forEach((r, i) => {
  const rank = r.total ? String(i + 1).padStart(3) : '  -';
  console.log(`${rank}  ${r.title.padEnd(w)}  ${String(r.total).padStart(5)}  ${String(r.play).padStart(5)}  ${String(r.open).padStart(5)}`);
});
