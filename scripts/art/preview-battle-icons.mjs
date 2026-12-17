// Run from the repository root. Uses the real queue, CSS and portrait catalogue without a game session.
import { strict as assert } from 'node:assert';
import { mkdir, readFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const output = 'output/playwright/battle-icons';
const mark = argv.includes('--mark');
const preview = await readFile(new URL('./battle-icons.html', import.meta.url), 'utf8');

const server = await createServer({
  plugins: [
    {
      name: 'battle-preview',
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          if (!['/preview.html', '/preview.html?crowd'].includes(req.url)) return next();
          res.setHeader('content-type', 'text/html');
          res.end(await vite.transformIndexHtml('/preview.html', preview));
        });
      },
    },
  ],
  root: 'apps/web',
  configFile: false,
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 0, hmr: false },
  cacheDir: '../../output/battle-icons-vite',
});
let browser;
try {
  await mkdir(output, { recursive: true });
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', headless: !mark });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const suffix of ['', '?crowd']) {
    await page.goto(server.resolvedUrls.local[0] + 'preview.html' + suffix);
    const cards = page.locator('.initiative-unit:visible');
    await cards.first().waitFor({ timeout: 10000 });
    await page.locator('svg image').evaluateAll((nodes) =>
      Promise.all(
        nodes.map((node) => {
          const img = new globalThis.Image();
          img.src = node.href.baseVal;
          return img.decode();
        }),
      ),
    );
    if (!suffix) {
      const directions = page.locator('#directions');
      await directions.screenshot({ path: output + '/directions.png' });
      const mismatches = await directions.locator('section').evaluateAll((pairs) =>
        pairs
          .filter((pair) => {
            const [ally, foe] = pair.querySelectorAll('image');
            return (
              ally.href.baseVal !== foe.href.baseVal ||
              ally.hasAttribute('transform') === foe.hasAttribute('transform')
            );
          })
          .map((pair) => pair.textContent),
      );
      assert.deepEqual(
        mismatches,
        [],
        'Portrait pair must use the same drawing in opposite directions',
      );
      await page.locator('#sheet').screenshot({ path: output + '/sheet.png' });
      const stances = page.locator('#stances');
      await stances.screenshot({ path: output + '/stances.png' });
      const contacts = await stances.locator('image').evaluateAll(async (nodes) => {
        const canvas = globalThis.document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const result = [];
        for (const node of nodes) {
          const img = new globalThis.Image();
          img.src = node.href.baseVal;
          await img.decode();
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          ctx.drawImage(img, 0, 0);
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          let last = data.length - 1;
          while (last >= 0 && data[last] < 64) last -= 4;
          if (last < 0) throw new Error('Empty stance ' + node.dataset.id);
          const bottom = Math.floor(last / 4 / canvas.width) + 1;
          const offset =
            node.y.baseVal.value + (bottom / canvas.height) * node.height.baseVal.value;
          result.push({ id: node.dataset.id, offset });
        }
        return result;
      });
      assert.equal(contacts.length, await page.locator('#sheet button').count());
      assert.deepEqual(
        contacts.filter(({ offset }) => Math.abs(offset) > 2),
        [],
        'Check the lower sole against the pivot at 255 px body height',
      );
      if (mark) {
        console.log(
          'Select a fighter. Mark crown, eye and chin. Copy the displayed tuple to fighter-portraits.ts. Close the window to finish.',
        );
        await page.waitForEvent('close', { timeout: 0 });
        break;
      }
      const source = page.locator('dialog img');
      await page.locator('#sheet button').first().press('Enter');
      await source.evaluate((node) => node.decode());
      const image = await source.boundingBox();
      const x = Math.round(image.width * 0.56);
      await source.click({ position: { x, y: 25 } });
      await source.click({ position: { x, y: 75 } });
      await source.click({ position: { x, y: 120 } });
      assert.match(
        await page.locator('dialog output').innerText(),
        /^W01: \[\d+, \d+, \d+, \d+\],$/,
      );
      await page.locator('dialog').screenshot({ path: output + '/mark.png' });
      await page.keyboard.press('Escape');
    }

    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page
        .locator('.battle-top-band')
        .screenshot({ path: output + '/' + width + (suffix ? '-crowd' : '') + '.png' });
      const overflows = await cards.evaluateAll((buttons) =>
        buttons.flatMap((button) => {
          const box = button.getBoundingClientRect();
          const portrait = button.querySelector('.battle-portrait').getBoundingClientRect();
          if (
            box.width !== box.height ||
            portrait.width !== box.width - 4 ||
            portrait.height !== box.height - 4 ||
            portrait.x !== box.x + 2 ||
            portrait.y !== box.y + 2
          ) {
            return [button.dataset.unitId + ' portrait frame mismatch'];
          }
          return [...button.querySelectorAll('.battle-effects > span, .battle-field-key')]
            .filter((child) => {
              const rect = child.getBoundingClientRect();
              return (
                rect.left < box.left ||
                rect.top < box.top ||
                rect.right > box.right ||
                rect.bottom > box.bottom
              );
            })
            .map((child) => button.dataset.unitId + ' ' + child.className);
        }),
      );
      assert.deepEqual(overflows, [], 'Icon overflow at ' + width);
    }
    if (suffix) {
      await cards.nth(4).hover();
      const tooltip = cards.nth(4).getByRole('tooltip');
      assert.equal(await tooltip.locator('.battle-unit-states > span:visible').count(), 4);
      assert.equal(await cards.nth(4).locator('.battle-effects > span:visible').count(), 2);
      await tooltip.screenshot({ path: output + '/effects.png' });
      await page.mouse.move(0, 0);
      await cards.nth(3).focus();
      await page.keyboard.press('Tab');
      assert.ok(await tooltip.isVisible());
    }
    const checkQueue = async () => {
      const wrong = await cards.evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const portrait = button.querySelector('.battle-portrait');
            const reference = globalThis.document.querySelector(
              `#directions [data-art="${portrait.dataset.art}"]`,
            );
            const nativeLeft = reference.closest('section').dataset.native === 'LEFT';
            return (
              portrait.querySelector('image').hasAttribute('transform') !==
              (nativeLeft !== (button.dataset.side === 'opponent'))
            );
          })
          .map((button) => button.dataset.unitId),
      );
      assert.deepEqual(wrong, [], 'Wrong side in initiative');
    };
    await checkQueue();
    await cards.nth(3).hover();
    assert.ok(await cards.nth(3).getByRole('tooltip').isVisible());
    await cards.nth(3).click();
    assert.equal(await page.locator('body').getAttribute('data-selected'), '3');
    await page.locator('.battle-next-round-button').click();
    assert.equal(
      await cards.first().getAttribute('data-unit-id'),
      String((await cards.count()) - 1),
    );
    assert.equal(await page.locator('.initiative-unit[aria-current]:visible').count(), 0);
    await checkQueue();
    await page.locator('.battle-next-round-button').click();
    assert.equal(await page.locator('.initiative-unit[aria-current]:visible').count(), 1);
    await page.mouse.move(0, 0);
    await cards.nth((await cards.count()) - 2).focus();
    await page.keyboard.press('Tab');
    assert.ok(await cards.last().getByRole('tooltip').isVisible());
  }
  assert.deepEqual(errors, []);
  if (!mark) console.log('Verified battle icons in ' + output);
} finally {
  await browser?.close();
  await server.close();
}
