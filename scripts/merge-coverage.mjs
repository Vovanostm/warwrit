// Joins the coverage of parallel test jobs: node scripts/merge-coverage.mjs OUT IN...
import { readFileSync, writeFileSync } from 'node:fs';
import istanbul from 'istanbul-lib-coverage';

const [output, ...inputs] = process.argv.slice(2);
if (!output || inputs.length === 0) throw Error('Usage: merge-coverage OUT IN...');
const total = istanbul.createCoverageMap({});
for (const input of inputs) total.merge(JSON.parse(readFileSync(input, 'utf8')));
writeFileSync(output, `${JSON.stringify(total)}\n`);
console.log(`Merged ${inputs.length} coverage reports`);
