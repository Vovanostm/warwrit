// Runs only the tests that the current change can break, cheapest first.
//
//   pnpm test:changed                 uncommitted work, or the last commit when the tree is clean
//   pnpm test:changed --since REF     everything since REF
//   pnpm test:changed --list          name the tests and run nothing
//   pnpm test:changed --all           lift the limits on the number of files
//   pnpm test:changed --slot N        reuse and keep database slot N instead of a free one
//
// Stale package builds are refreshed first, because tests import `packages/*/dist`.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { values: options } = parseArgs({
  options: {
    since: { type: 'string' },
    slot: { type: 'string' },
    list: { type: 'boolean', default: false },
    all: { type: 'boolean', default: false },
  },
});
/** Steps from a changed file to a test. Further away nearly every test is related. */
const REACH = 2;
const DATABASE_FILES = 6;
const UNIT_FILES = 40;
/** Imported by every server test, so it says nothing about which one matters. */
const HUBS = new Set(['apps/server/src/app.ts']);
const PACKAGES = ['protocol', 'game-core', 'testkit'];

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
const run = (command, args, env) =>
  spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;

const untracked = git('ls-files', '--others', '--exclude-standard');
const dirty = git('status', '--porcelain').length > 0;
const since = options.since ?? (dirty ? 'HEAD' : 'HEAD~1');
const changed = [...new Set([...git('diff', '--name-only', '--no-renames', since), ...untracked])];

const isTest = (path) =>
  /^(apps|packages)\/.*\.(test|spec)\.tsx?$|^scripts\/(world-map|tests)\/[^/]*\.test\.ts$/u.test(
    path,
  );
const isDatabaseTest = (path) => path.includes('.integration.test.');
const sources = [...git('ls-files', '*.ts', '*.tsx'), ...untracked].filter(
  (path) => /^(apps|packages|scripts)\/.*\.tsx?$/u.test(path) && existsSync(path),
);
const text = new Map(sources.map((path) => [path, readFileSync(path, 'utf8')]));

/** Which file of a package declares each public name. */
const declared = Object.fromEntries(
  PACKAGES.map((name) => {
    const files = new Map();
    for (const [path, code] of text)
      if (path.startsWith(`packages/${name}/src/`) && !isTest(path))
        for (const [, id] of code.matchAll(
          /^export (?:async )?(?:const|let|function\*?|class|enum) (\w+)/gmu,
        ))
          files.set(id, path);
    return [name, files];
  }),
);

function resolveRelative(from, specifier) {
  const base = normalize(join(dirname(from), specifier)).replace(/\.js$/u, '');
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) => text.has(path));
}

/** Types vanish before a test runs; `pnpm typecheck` covers them. */
function* importsOf(path, code) {
  for (const [, clause, specifier] of code.matchAll(
    /^(?:import|export)\s+((?!type\b)[^'";]*?)\s*(?:from\s*)?['"]([^'"]+)['"]/gmu,
  )) {
    if (specifier.startsWith('.')) yield resolveRelative(path, specifier);
    const files = declared[/^@warwrit\/([\w-]+)$/u.exec(specifier)?.[1]];
    if (!files) continue;
    const space = /\*\s+as\s+(\w+)/u.exec(clause)?.[1];
    const names = space
      ? [...code.matchAll(new RegExp(`\\b${space}\\.(\\w+)`, 'gu'))].map(([, id]) => id)
      : [...clause.matchAll(/(type\s+)?(\w+)(?:\s+as\s+\w+)?/gu)]
          .filter(([, onlyType]) => !onlyType)
          .map(([, , id]) => id);
    for (const id of names) yield files.get(id);
  }
}

const importers = new Map();
for (const [path, code] of text)
  for (const target of importsOf(path, code))
    if (target) importers.set(target, (importers.get(target) ?? new Set()).add(path));

/** Distance from the change to each test. */
const distance = new Map(changed.map((path) => [path, 0]));
const queue = [...changed];
for (const path of queue) {
  const step = distance.get(path);
  if (step >= REACH || HUBS.has(path)) continue;
  for (const next of importers.get(path) ?? [])
    if (!distance.has(next)) {
      distance.set(next, step + 1);
      queue.push(next);
    }
}
/** Database tests reach the server through its routes, so a neighbour counts as an importer. */
const folders = new Set(
  changed.filter((path) => /^apps\/server\/src\/.+\//u.test(path)).map((path) => dirname(path)),
);
for (const path of text.keys())
  if (isDatabaseTest(path) && !distance.has(path) && folders.has(dirname(path)))
    distance.set(path, REACH);

/** `hostile-loot-store.ts` and `hostile-loot.integration.test.ts` share two leading words. */
const words = (path) => basename(path).split(/[-.]/u);
const kinship = (path) =>
  Math.max(
    0,
    ...changed
      .filter((other) => /\.tsx?$/u.test(other))
      .map((other) => {
        const own = words(path);
        const same = words(other).findIndex((word, index) => word !== own[index]);
        return same < 0 ? own.length : same;
      }),
  );
const rank = (path) => [distance.get(path) === 0 ? 0 : 1, -kinship(path), distance.get(path)];
const selected = [...distance.keys()]
  .filter((path) => isTest(path) && text.has(path))
  .map((path) => ({ path, order: [...rank(path), text.get(path).length] }))
  .sort((a, b) => a.order.reduce((found, value, index) => found || value - b.order[index], 0))
  .map(({ path }) => path);
/** The nearest tests first. Tests that changed themselves always run. */
function nearest(tests, limit) {
  const own = tests.filter((path) => distance.get(path) === 0).length;
  const kept = options.all ? tests : tests.slice(0, Math.max(limit, own));
  return { kept, left: tests.length - kept.length };
}
const units = nearest(
  selected.filter((path) => !isDatabaseTest(path)),
  UNIT_FILES,
);
const databases = nearest(selected.filter(isDatabaseTest), DATABASE_FILES);
const migrations = changed.some((path) =>
  /^apps\/server\/(migrations|src\/db)\/|^scripts\/(run-)?migration-smoke\.ts$/u.test(path),
);

const newest = (paths) => Math.max(0, ...paths.map((path) => statSync(path).mtimeMs));
const stale = PACKAGES.filter((name) => {
  const built = `packages/${name}/dist/index.js`;
  const files = sources.filter((path) => path.startsWith(`packages/${name}/src/`) && !isTest(path));
  return !existsSync(built) || newest(files) > statSync(built).mtimeMs;
});

console.log(`${changed.length} changed files since ${since}`);
if (stale.length) console.log(`stale builds: ${stale.join(', ')}`);
if (migrations) console.log('migration smoke');
for (const path of [...units.kept, ...databases.kept]) console.log(`  ${path}`);
if (units.left + databases.left > 0)
  console.log(`  --all adds ${units.left} unit and ${databases.left} database files`);
if (options.list) process.exit();

const steps = [];
const step = (name, action) => {
  const started = Date.now();
  const status = action();
  steps.push(status);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${status === 0 ? 'PASS' : 'FAIL'} ${name} ${seconds}s`);
  return status === 0;
};
for (const name of stale)
  if (!step(`build ${name}`, () => run('pnpm', ['--filter', `@warwrit/${name}`, 'build'])))
    process.exit(1);
if (units.kept.length)
  step('unit', () => run('pnpm', ['exec', 'vitest', 'run', '--maxWorkers=1', ...units.kept]));
if (databases.kept.length || migrations) {
  const taken = spawnSync('docker', ['ps', '--all', '--format', '{{.Names}}'], {
    encoding: 'utf8',
  }).stdout.split('\n');
  const slot =
    options.slot ??
    [9, 8, 7, 6, 5, 4, 3, 2, 1].find((number) => !taken.includes(`warwrit-test-db-${number}`));
  if (!slot) throw new Error('Every database slot is taken; name one of yours with --slot');
  const database = (...args) => run('bash', ['scripts/test-db.sh', String(slot), ...args]);
  try {
    if (migrations)
      step(
        'migration smoke',
        () =>
          database() ||
          run('pnpm', ['exec', 'tsx', 'scripts/run-migration-smoke.ts'], {
            DATABASE_URL: `postgres://warwrit:warwrit@127.0.0.1:5600${slot}/warwrit`,
          }),
      );
    if (databases.kept.length)
      step('database', () => database(...databases.kept, '--maxWorkers=1'));
  } finally {
    if (!options.slot) database('stop');
  }
}
if (!steps.length) console.log('No test is related to this change.');
process.exit(steps.every((status) => status === 0) ? 0 : 1);
