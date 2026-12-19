#!/usr/bin/env node
// The top list of ufoscene.net playlists: how often each one was started with "Play in Spotify"
// or "Open in Spotify" in the panel (P). The page pings /stats/play/<id>/<play|open>, the
// CloudFront function logs one line per ping to CloudWatch Logs (us-east-1), and this script
// counts them with a Logs Insights query. Nothing about the visitor is logged.
//
//   cd site && AWS_PROFILE=<your-profile> node playlist-stats.mjs prod [--days 30]
//   cd site && AWS_PROFILE=<your-profile> node playlist-stats.mjs --log-group <name> [--days 30]
//
// <stack> reads the log group from the stack output playStatsLogGroup; stats-query.mjs says
// where the state of the stack is looked for (UFO_PULUMI_BACKEND, ~/.pulumi-ufoscene, the Pulumi CLI).
// --days: how far back (default 30). --json: the rows as JSON instead of a table.
// Needs the AWS CLI; the profile needs logs:StartQuery and logs:GetQueryResults in us-east-1.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE, parseArgs, query } from './stats-query.mjs';

const { logGroup, days, asJson } = parseArgs(
  process.argv.slice(2),
  'usage: AWS_PROFILE=<your-profile> node playlist-stats.mjs <stack> | --log-group <name>  [--days 30] [--json]',
);

const found = await query(
  logGroup,
  days,
  [
    "filter @message like 'ufo-play '",
    "parse @message /ufo-play (?<playlist>[a-z0-9-]+) (?<how>play|open)/",
    'filter ispresent(playlist)',
    'stats count(*) as n by playlist, how',
  ].join(' | '),
);

// one row per playlist: play + open, with the title from index.json
const index = JSON.parse(readFileSync(join(SITE, '..', 'web', 'playlists', 'index.json'), 'utf8'));
const rows = new Map(index.map((p) => [p.id, { id: p.id, title: p.title, play: 0, open: 0, total: 0 }]));
for (const f of found) {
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
