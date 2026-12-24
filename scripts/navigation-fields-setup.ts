import { createHash } from 'node:crypto';
import { globSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    navigationFields: string;
  }
}

const root = fileURLToPath(new URL('..', import.meta.url));
const cache = join(root, 'node_modules/.cache/warwrit-navigation');
const DAY_MS = 86_400_000;

/** Names the exact build of the rules, so another build can never read its maps. */
function build(): string {
  const hash = createHash('sha256').update(process.version);
  for (const path of globSync('packages/game-core/dist/**/*.js', { cwd: root }).sort())
    hash.update(path).update(readFileSync(join(root, path)));
  return hash.digest('hex').slice(0, 32);
}

/**
 * CI and coverage compile every map anew in a folder of their own. Local runs keep the maps of
 * one build of game-core, because compiling took most of a short run.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  if (process.env['CI'] || project.config.coverage.enabled) {
    const folder = await mkdtemp(join(tmpdir(), 'warwrit-navigation-'));
    project.provide('navigationFields', folder);
    return () => rm(folder, { recursive: true, force: true });
  }
  const name = build();
  const folder = join(cache, name);
  mkdirSync(folder, { recursive: true });
  utimesSync(folder, new Date(), new Date());
  for (const old of globSync('*', { cwd: cache }))
    if (old !== name && Date.now() - statSync(join(cache, old)).mtimeMs > DAY_MS)
      rmSync(join(cache, old), { recursive: true, force: true });
  project.provide('navigationFields', folder);
  // A build that changed during the run may have written its maps under the old name.
  return async () => {
    if (build() !== name) await rm(folder, { recursive: true, force: true });
  };
}
