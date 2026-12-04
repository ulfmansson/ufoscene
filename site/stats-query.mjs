// Shared by playlist-stats.mjs and view-stats.mjs: find the CloudFront function's log group
// (the stack output playStatsLogGroup, or --log-group) and run one Logs Insights query on it.
// CloudFront Functions always log in us-east-1. Needs the AWS CLI; the profile needs
// logs:StartQuery and logs:GetQueryResults there.

import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = dirname(fileURLToPath(import.meta.url));
const REGION = 'us-east-1';

const run = (cmd, argv, cwd) => execFileSync(cmd, argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const aws = (...argv) => JSON.parse(run('aws', [...argv, '--region', REGION, '--output', 'json']));

/**
 * The command line: `<stack> | --log-group <name>  [--days N] [--json]`.
 * Prints `usage` and exits when it does not fit. Returns { logGroup, days, asJson }.
 */
export function parseArgs(argv, usage) {
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const fail = () => {
    console.error(usage);
    process.exit(1);
  };
  if (argv.includes('--help') || argv.includes('-h')) fail();
  const days = Number(opt('--days') ?? 30);
  if (!(days > 0)) fail();
  const stack = argv.find((a, i) => !a.startsWith('-') && !['--days', '--log-group'].includes(argv[i - 1]));
  let logGroup = opt('--log-group');
  if (!logGroup) {
    if (!stack) fail();
    logGroup = run('pulumi', ['stack', 'output', 'playStatsLogGroup', '-s', stack], join(SITE, 'infra'));
    if (!logGroup) {
      console.error(`Stack ${stack} has no playStatsLogGroup output yet: deploy it first (./deploy.sh ${stack}).`);
      process.exit(1);
    }
  }
  return { logGroup, days, asJson: argv.includes('--json') };
}

/** Run a Logs Insights query over the last `days` days; rows come back as plain objects. */
export async function query(logGroup, days, queryString) {
  const end = Math.floor(Date.now() / 1000);
  const start = end - Math.round(days * 86400);
  let queryId;
  try {
    ({ queryId } = aws('logs', 'start-query', '--log-group-name', logGroup, '--start-time', String(start), '--end-time', String(end), '--query-string', queryString));
  } catch {
    console.error(`\nCould not query ${logGroup} in ${REGION}. Nothing has been counted yet if the log group does not exist.`);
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
  return result.results.map((fields) => Object.fromEntries(fields.map((x) => [x.field, x.value])));
}
