import { createHash } from 'node:crypto';

import { expect, it } from 'vitest';

import { sha256Hex } from './digest.js';

it('matches SHA-256 across block boundaries and non-Latin text', () => {
  const reference = (text: string) =>
    createHash('sha256').update(Buffer.from(text, 'utf16le').swap16()).digest('hex');
  for (const text of [
    '',
    'a',
    ...[27, 28, 31, 32, 33, 60].map((length) => 'x'.repeat(length)),
    'Серое Поречье 🐺',
    'journal '.repeat(20_000),
  ])
    expect(sha256Hex(text)).toBe(reference(text));
});
