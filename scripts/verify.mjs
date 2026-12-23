// Runs every repository check and reports all failures at once.
// Independent static checks share one batch. Types and tests read build output, so they wait for it.
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logs = join(root, 'output', 'verify');
const batches = [
  ['format', 'lint', 'check:architecture', 'check:dead-code', 'check:patterns', 'validate:content'],
  ['build'],
  ['typecheck', 'test:unit'],
];
mkdirSync(logs, { recursive: true });

const run = (script) =>
  new Promise((resolve) => {
    const started = Date.now();
    const log = `${script.replaceAll(':', '-')}.log`;
    const stream = createWriteStream(join(logs, log));
    const child = spawn('pnpm', ['run', script], { cwd: root });
    child.stdout.pipe(stream, { end: false });
    child.stderr.pipe(stream, { end: false });
    const finish = (ok) => {
      stream.end();
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `${ok ? 'PASS' : 'FAIL'} ${script} ${seconds}s${ok ? '' : ` · output/verify/${log}`}`,
      );
      resolve(ok);
    };
    child.once('error', () => finish(false));
    child.once('close', (code) => finish(code === 0));
  });

let failed = 0;
for (const batch of batches) {
  const results = await Promise.all(batch.map(run));
  failed += results.filter((ok) => !ok).length;
}
if (failed > 0) {
  console.error(`${failed} check(s) failed.`);
  process.exitCode = 1;
}
