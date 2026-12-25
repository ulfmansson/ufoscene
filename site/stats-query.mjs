// Shared by playlist-stats.mjs, view-stats.mjs and city-stats.mjs: find the CloudFront function's
// log group (the stack output playStatsLogGroup, or --log-group) and run one Logs Insights query
// on it. CloudFront Functions always log in us-east-1. Needs the AWS CLI; the profile needs
// logs:StartQuery and logs:GetQueryResults there.
//
// Where a stack's state is looked for: UFO_PULUMI_BACKEND if it is set; else ~/.pulumi-ufoscene
// if the stack is in it (where ufoscene-site's release.sh keeps the state of ufoscene.net); else
// the backend that the Pulumi CLI of this shell is logged in to. A state in a folder (file://)
// is read straight from the stack's file. That needs neither the Pulumi CLI nor the stack's
// passphrase, so it also works in a shell whose PULUMI_BACKEND_URL belongs to another project.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = dirname(fileURLToPath(import.meta.url));
const REGION = 'us-east-1';
const INFRA = join(SITE, 'infra');
const OUTPUT = 'playStatsLogGroup';
const OWN_STATE = 'file://~/.pulumi-ufoscene';

const run = (cmd, argv, options) => execFileSync(cmd, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }).trim();
const aws = (...argv) => JSON.parse(run('aws', [...argv, '--region', REGION, '--output', 'json']));

/** The stack's state file when `backend` is a folder (file://) that has the stack; else undefined. */
function stateFile(backend, stack) {
  if (!backend?.startsWith('file://')) return undefined;
  const path = backend.slice('file://'.length);
  const folder = /^~(\/|$)/.test(path) ? join(homedir(), path.slice(1)) : resolve(INFRA, path);
  const project = /^name:\s*(\S+)/m.exec(readFileSync(join(INFRA, 'Pulumi.yaml'), 'utf8'))?.[1] ?? '';
  const stacks = join(folder, '.pulumi', 'stacks');
  return [join(stacks, project, `${stack}.json`), join(stacks, `${stack}.json`)].find((file) => existsSync(file)); // per project, or the older layout
}

/** The log group in the stack's outputs, '' when the stack has none yet. Exits when the stack cannot be read. */
function stackLogGroup(stack) {
  const backend = process.env.UFO_PULUMI_BACKEND || (stateFile(OWN_STATE, stack) ? OWN_STATE : undefined);
  const file = stateFile(backend, stack);
  try {
    if (file) {
      const outputs = JSON.parse(readFileSync(file, 'utf8')).checkpoint.latest?.resources?.find((r) => r.type === 'pulumi:pulumi:Stack')?.outputs;
      return typeof outputs?.[OUTPUT] === 'string' ? outputs[OUTPUT] : '';
    }
    const env = backend ? { ...process.env, PULUMI_BACKEND_URL: backend } : process.env;
    return run('pulumi', ['stack', 'output', OUTPUT, '-s', stack], { cwd: INFRA, env });
  } catch (e) {
    const where = file ?? backend ?? `the Pulumi backend of this shell${process.env.PULUMI_BACKEND_URL ? ' (its PULUMI_BACKEND_URL)' : ''}`;
    console.error(`\nCould not read ${OUTPUT} of stack ${stack} from ${where}: ${e.message.split('\n')[0]}`);
    console.error('Set UFO_PULUMI_BACKEND to where the state of the stack is (for example file://~/.pulumi-ufoscene), or pass --log-group <name>.');
    process.exit(1);
  }
}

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
    logGroup = stackLogGroup(stack);
    if (!logGroup) {
      console.error(`Stack ${stack} has no ${OUTPUT} output yet: deploy it first (./deploy.sh ${stack}).`);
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
