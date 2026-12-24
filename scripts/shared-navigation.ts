/**
 * `@warwrit/game-core` as the server sees it in tests: the same rules, with each map compiled once
 * per run. The server compiles its map on import and Vitest imports it anew for every file, which
 * took longer than the tests. Compiling is a pure function of the region. Tests that import
 * game-core themselves still get the real function (vitest.config.ts); production never loads this.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';

import * as core from '@warwrit/game-core';
import { inject } from 'vitest';
import type {} from './navigation-fields-setup.js';

export * from '@warwrit/game-core';

type Build = typeof core.buildNavigationField;

const fields = new Map<string, core.NavigationField>();

export function buildNavigationField(...input: Parameters<Build>): core.NavigationField {
  const [region] = input;
  const key = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  let field = fields.get(key);
  if (!field) {
    const path = join(inject('navigationFields'), key);
    if (existsSync(path)) field = deserialize(readFileSync(path)) as core.NavigationField;
    else {
      field = core.buildNavigationField(...input);
      // Files may run side by side, so a reader must never see half a map.
      const draft = `${path}.${randomUUID()}`;
      // A function cannot be stored. Without it game-core derives the same policy from the region.
      writeFileSync(draft, serialize({ ...field, exactSurfacePolicy: undefined }));
      renameSync(draft, path);
    }
    fields.set(key, field);
  }
  return Object.freeze({
    ...field,
    region,
    ...(field.exactGeometry ? { exactGeometry: { ...field.exactGeometry, region } } : {}),
  });
}
