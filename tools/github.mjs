// Runs GitHub's check on the commit that is checked out, waits for it, and shows only what failed.
// npm run github [-- --only linux|windows] [-- --desktop]
// `--desktop` runs only the real-window test. A whole run takes up to 10 minutes.
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseArgs, stripVTControlCharacters } from 'node:util';

const SHOWN_LINES = 40;

/** From the log of the steps that failed: each check that failed, with its output. Where none did, the end of that job's log. */
export function failures(log) {
  const jobs = new Map();
  for (const line of log.split('\n')) {
    const [job, , ...rest] = line.split('\t');
    if (!rest.length) continue;
    const text = stripVTControlCharacters(rest.join('\t')).replace(/^\uFEFF?\S+Z /, '').trimEnd();
    jobs.set(job, [...(jobs.get(job) ?? []), text]);
  }
  return [...jobs].flatMap(([job, lines]) => {
    const shown = [];
    let failed = false;
    for (const line of lines) {
      // What a check printed is indented, and follows its own line.
      if (!line.startsWith('      ') && line !== '') failed = line.startsWith('FAIL ');
      if (failed && line !== '') shown.push(line.startsWith('FAIL ') ? `${job}: ${line}` : line);
    }
    return shown.length ? shown : [`${job}: no check failed. Its log ends with:`, ...lines.slice(-SHOWN_LINES)];
  }).join('\n');
}

function main() {
  const { values } = parseArgs({ options: { only: { type: 'string', default: 'all' }, desktop: { type: 'boolean', default: false } } });
  const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  const refuse = (why) => {
    console.error(`No run started: ${why}`);
    process.exit(1);
  };
  if (!['all', 'linux', 'windows'].includes(values.only)) refuse('--only takes linux or windows.');
  const branch = run('git', 'branch', '--show-current');
  if (!branch) refuse('no branch is checked out.');
  const commit = run('git', 'rev-parse', 'HEAD');
  if (run('git', 'status', '--porcelain')) refuse('there are changes that are not committed.');
  if (run('git', 'ls-remote', 'origin', `refs/heads/${branch}`).split('\t')[0] !== commit) refuse('the last commit is not on GitHub. Push it first.');
  const going = JSON.parse(run('gh', 'run', 'list', '--workflow', 'verify.yml', '--branch', branch, '--limit', '20', '--json', 'status,url'))
    .find(({ status }) => status !== 'completed');
  if (going) refuse(`one is in progress, and a new one could cancel it: ${going.url}`);

  const url = run('gh', 'workflow', 'run', 'verify.yml', '--ref', branch, '-f', `system=${values.only}`, '-f', `desktop=${values.desktop}`).match(/https:\S+\/runs\/(\d+)/);
  if (!url) throw new Error('GitHub did not say which run it started. See `gh run list`.');
  console.log(`${url[0]}\n${commit.slice(0, 7)}, ${values.only}${values.desktop ? ', only the real-window test' : ''}`);
  spawnSync('gh', ['run', 'watch', url[1], '--interval', '15'], { stdio: 'ignore' });

  const { status, conclusion, jobs } = JSON.parse(run('gh', 'run', 'view', url[1], '--json', 'status,conclusion,jobs'));
  for (const job of jobs) console.log(`${job.name}: ${job.conclusion || job.status}`);
  if (conclusion === 'failure') console.log(failures(run('gh', 'run', 'view', url[1], '--log-failed')));
  console.log(conclusion === 'success' ? 'Everything passed.' : `FAILED: the run is ${conclusion || status}.`);
  process.exit(conclusion === 'success' ? 0 : 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
