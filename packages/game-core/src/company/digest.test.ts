import { expect, it } from 'vitest';

import { sha256Hex } from './digest.js';

/** Expected values come from Node's own SHA-256 over the big-endian UTF-16 text. */
it.each([
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['a', '022a6979e6dab7aa5ae4c3e5e45f7e977112a7e63593820dbec1ec738a24f93c'],
  ['x'.repeat(27), '737635e0da51a4caa0bd35cee027c397cba8c3e1b24057e9014085f981cb3377'],
  ['x'.repeat(28), '7cb7707bb0d55a769fd8f2aebf9e503ee5229a95564dc6a4d738c5cdff84aaf5'],
  ['x'.repeat(31), '8ecef2f36dd819c3e1f8a3126eb9f23196d78f5637641d682dff014f60956781'],
  ['x'.repeat(32), '59a1c8d0f5444bbaf644c0525a0a222351b59a675aaa1e1243132ac89e619a2a'],
  ['x'.repeat(33), 'dbf3613113b20f05cc4a2a93bc2d15a4c188c1b903ea39f92a33992472528294'],
  ['x'.repeat(60), '3e52d36b7479acec1644b6a5e1d64992246862a28fa8d53f8f0e420f1cc0a89f'],
  ['Серое Поречье 🐺', 'd886d8bfad27819676963dcde0712e2f61de40d39f489fda7cc33c796c74f5a7'],
  ['journal '.repeat(20_000), 'ae520b8415077269f431503a9e5f00d0a840a65bfb31a2023fbd0e10e1b62115'],
])('matches SHA-256 across block boundaries and non-Latin text', (text, expected) => {
  expect(sha256Hex(text)).toBe(expected);
});
