// Fails on any npm package or Rust crate that can't be used under permissive terms.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PERMISSIVE = new Set([
  'MIT', 'MIT-0', 'Apache-2.0', 'Apache-2.0 WITH LLVM-exception', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'ISC',
  'Zlib', 'Unlicense', 'CC0-1.0', 'Unicode-3.0', 'BSL-1.0', 'BlueOak-1.0.0', 'Python-2.0', 'PSF-2.0',
]);
/** Allowed, but always listed: file-level copyleft, and attribution-only data. */
const REVIEW = new Set(['MPL-2.0', 'CC-BY-4.0']);

/** 0 permissive, 1 review, 2 blocked. OR takes the best choice, AND the worst. */
export function rate(expression) {
  const tokens = expression.replaceAll('/', ' OR ').match(/\(|\)|[^\s()]+/g) ?? [];
  let i = 0;
  const atom = () => {
    if (tokens[i] === '(') {
      i += 1;
      const value = or();
      i += 1;
      return value;
    }
    let id = tokens[i++];
    if (tokens[i] === 'WITH') id += ` WITH ${tokens[(i += 2) - 1]}`;
    return PERMISSIVE.has(id) ? 0 : REVIEW.has(id) ? 1 : 2;
  };
  const and = () => {
    let value = atom();
    while (tokens[i] === 'AND') { i += 1; value = Math.max(value, atom()); }
    return value;
  };
  const or = () => {
    let value = and();
    while (tokens[i] === 'OR') { i += 1; value = Math.min(value, and()); }
    return value;
  };
  const value = or();
  return i === tokens.length ? value : 2;
}

function npm() {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  return Object.entries(lock.packages)
    .filter(([path]) => path !== '')
    .map(([path, p]) => ({ name: `npm ${path.replace(/^.*node_modules\//, '')}@${p.version}`, license: p.license ?? 'UNKNOWN' }));
}

function cargo() {
  const json = execFileSync('cargo', ['metadata', '--format-version', '1', '--locked'], { maxBuffer: 1 << 28 });
  return JSON.parse(json).packages
    .filter((p) => p.source !== null)
    .map((p) => ({ name: `crate ${p.name}@${p.version}`, license: p.license ?? 'UNKNOWN' }));
}

// Node 22 may not know `import.meta.main`, and the scan would then pass without looking at anything.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const all = [...npm(), ...cargo()].map((p) => ({ ...p, rating: rate(p.license) }));
  const list = (rating) => all.filter((p) => p.rating === rating).map((p) => `  ${p.name}: ${p.license}`);
  console.log(`${all.length} packages scanned, ${list(0).length} permissive`);
  if (list(1).length) console.log(`Allowed, for your information:\n${list(1).join('\n')}`);
  if (list(2).length) {
    console.error(`Not allowed:\n${list(2).join('\n')}`);
    process.exit(1);
  }
}
