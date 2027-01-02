// Renders the RTL and layout fixtures and checks where the text landed on the page.
// Quarto 2's failures block. Quarto 1 (QVE_QUARTO1) is reported for comparison, never blocking.
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { isSupported, MINIMUM } from './quarto-version.mjs';
import { env as toolEnv, programs } from './toolchain.mjs';

const exec = promisify(execFile);
const RIGHT = 'right';
const LEFT = 'left';

const FIXTURES = [
  {
    file: 'rtl/mixed-he-ar',
    fonts: ['NotoSerif', 'NotoSerifHebrew', 'NotoNaskhArabic'],
    text: ['נבנה לאורך זמן', 'Said 1978, p. 45'],
    gaps: ['שָׁלוֹם', 'الخطاب', 'العَرَبِيَّة'],
    // [a word, the margin that every line containing it must touch]
    lines: [
      ['השיח', RIGHT], ['טוען', RIGHT], ['كما', RIGHT], ['discusses', LEFT], ['מעורבת', RIGHT], ['محمد', RIGHT],
      ['פסקה', LEFT], ['forced', RIGHT], ['מוגדר', RIGHT], ['שלום', LEFT], ['Pantheon', LEFT], ['היסטוריה', RIGHT],
    ],
  },
  {
    file: 'rtl/pure-ar',
    fonts: ['NotoSerif', 'NotoNaskhArabic'],
    text: ['Said 1978, p. 45'],
    gaps: ['الخطاب', 'العَرَبِيَّة'],
    lines: [['كما', RIGHT], ['paragraph', LEFT], ['محمد', RIGHT], ['Pantheon', LEFT]],
  },
  {
    // What the editor writes for directions set by hand. tests/unit/override.test.ts checks that it still does.
    file: 'rtl/by-hand', fonts: ['NotoSerif', 'NotoSerifHebrew', 'NotoNaskhArabic'], text: [], gaps: [],
    lines: [['Forced', RIGHT], ['משמאל', LEFT], ['محمد', RIGHT], ['closing', LEFT], ['Aside', LEFT], ['Noted', RIGHT]],
    // Words of one line, from left to right. The phrases run against their paragraphs.
    orders: [['محمد', 'Cdraft', 'كما'], ['Latin', 'beta', 'שלום', 'alpha', 'closing']],
  },
  {
    file: 'layout/landscape', fonts: ['NotoSerif', 'NotoSerifHebrew'], text: [], gaps: [],
    lines: [['לאורך', RIGHT], ['לרוחב', RIGHT], ['inside', LEFT], ['again', LEFT]],
    pages: ['612 x 792', '792 x 612', '612 x 792'] },
];

const found = programs('quarto', 'pandoc', 'typst', 'poppler');
const poppler = (name) => join(dirname(found.poppler), name);
const FONTS = resolve('src-tauri/resources/fonts');

async function render(binary, base, out, fixture, isQuarto2) {
  const [dir, name] = fixture.file.split('/');
  const cwd = join(out, name);
  rmSync(cwd, { recursive: true, force: true });
  mkdirSync(cwd, { recursive: true });
  cpSync(join('fixtures', dir), cwd, { recursive: true });
  cpSync('src-tauri/resources/filters', cwd, { recursive: true });
  const qmd = join(cwd, `${name}.qmd`);
  const [, yaml, body] = readFileSync(qmd, 'utf8').match(/^---\n(.*?\n)---\n(.*)$/s);
  // pre-quarto: later on, Quarto 2 has already turned citations into plain text.
  const filters = yaml.includes('\nfilters:\n') ? '' : 'filters:\n';
  writeFileSync(qmd, `---\n${yaml}${filters}  - path: rtl.lua\n    at: pre-quarto\n---\n${body}`);
  // Quarto 2 gives Typst a --font-path of its own, which makes Typst ignore TYPST_FONT_PATHS. Its `font-paths` takes a
  // leading slash to mean the project, so the path has to be relative.
  const env = isQuarto2 ? base : { ...base, TYPST_FONT_PATHS: FONTS };
  const fontArgs = isQuarto2 ? ['-M', `font-paths:${relative(cwd, FONTS).replaceAll(sep, '/')}`] : [];
  const problems = [];
  const notes = [];
  let log;
  try {
    const { stdout, stderr } = await exec(binary, ['render', `${name}.qmd`, '--to', 'typst', ...fontArgs], { cwd, env, timeout: 50_000 });
    log = stdout + stderr;
  } catch (error) {
    return { problems: [`render failed: ${`${error.stderr || error.message}`.trim().slice(-300)}`], notes };
  }
  if (/warn/i.test(log)) problems.push(`warning: ${log.match(/.*warn.*/i)[0].trim()}`);

  const pdf = join(cwd, `${name}.pdf`);
  const [fonts, info, bbox, plain] = (await Promise.all([
    exec(poppler('pdffonts'), [pdf]), exec(poppler('pdfinfo'), ['-l', '99', pdf]),
    exec(poppler('pdftotext'), ['-bbox', pdf, '-']), exec(poppler('pdftotext'), [pdf, '-']),
  ])).map((r) => r.stdout);

  for (const font of fixture.fonts) {
    if (!new RegExp(`\\+${font}(-Regular)?\\s`).test(fonts)) problems.push(`font ${font} is not in the PDF`);
  }
  // Extraction adds bidi controls and may use presentation forms; compare the characters.
  const clean = (s) => s.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  // -bbox gives RTL words in visual order.
  const logical = (s) => {
    const letters = clean(s).replace(/&\w+;/g, '').replace(/[^\p{L}\p{M}\p{N}]/gu, '');
    return /[\u0590-\u08ff]/.test(letters) ? [...letters].reverse().join('') : letters;
  };
  // PDF-11.AC2 (M2b) needs these to extract cleanly. See docs/verification/m0.md.
  const gaps = fixture.gaps.filter((text) => !clean(plain).includes(clean(text)));
  if (gaps.length) notes.push(`known gap for M2b, text does not extract: ${gaps.join(', ')}`);
  for (const text of fixture.text) if (!clean(plain).includes(clean(text))) problems.push(`text not found: ${text}`);
  if (fixture.pages) {
    const sizes = [...info.matchAll(/^Page.*size:\s+(\S+ x \S+)/gm)].map((m) => m[1]);
    if (sizes.join() !== fixture.pages.join()) problems.push(`page sizes ${sizes.join()}`);
  }

  const words = bbox.split('<page ').slice(1).flatMap((page, number) => {
    const width = Number(/width="([\d.]+)"/.exec(page)[1]);
    return [...page.matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)<\/word>/g)]
      .map(([, x0, y0, x1, y1, text]) => ({ number, width, x0: +x0, x1: +x1, y: (+y0 + +y1) / 2, text: logical(text) }));
  });
  const MARGIN = 90;
  for (const [word, side] of fixture.lines) {
    const hits = words.filter((w) => w.text === word);
    if (hits.length === 0) problems.push(`word not found: ${word}`);
    for (const hit of hits) {
      const line = words.filter((w) => w.number === hit.number && Math.abs(w.y - hit.y) < 6);
      const gap = side === LEFT ? Math.min(...line.map((w) => w.x0)) - MARGIN : hit.width - MARGIN - Math.max(...line.map((w) => w.x1));
      // Code blocks are inset by 8pt.
      if (Math.abs(gap) > 10) problems.push(`line with ${word} is ${gap.toFixed(0)}pt from the ${side} margin`);
    }
  }
  for (const order of fixture.orders ?? []) {
    const xs = order.map((word) => words.find((w) => w.text === word)?.x0);
    if (xs.some((x, i) => x === undefined || (i > 0 && x <= xs[i - 1]))) problems.push(`not in this order from the left: ${order.join(' ')} (${xs.join()})`);
  }
  return { problems, notes };
}

async function lane(label, binary, base, blocking) {
  const { stdout } = await exec(binary, ['--version']);
  if (blocking && !isSupported(stdout)) {
    console.log(`${label}: ${binary} is ${stdout.trim()}, but ${MINIMUM} or later is required. Set QVE_QUARTO.`);
    return false;
  }
  const results = await Promise.all(FIXTURES.map((f) => render(binary, base, join('.verify', label), f, blocking)));
  console.log(`${label}: ${stdout.trim()}${blocking ? '' : ' (non-blocking)'}`);
  results.forEach(({ problems, notes }, i) => {
    console.log(`  ${problems.length ? 'FAIL' : 'ok  '} ${FIXTURES[i].file}`);
    [...problems, ...notes].forEach((p) => console.log(`       ${p}`));
  });
  return !blocking || results.every((r) => r.problems.length === 0);
}

const lanes = [lane('quarto', found.quarto, toolEnv, true)];
if (process.env.QVE_QUARTO1) {
  lanes.push(lane('quarto1', process.env.QVE_QUARTO1, process.env, false).catch((e) => {
    console.log(`quarto1: could not run: ${e.message}`);
    return true;
  }));
} else console.log('quarto1: skipped (QVE_QUARTO1 is not set)');
if (!(await Promise.all(lanes)).every(Boolean)) process.exit(1);
