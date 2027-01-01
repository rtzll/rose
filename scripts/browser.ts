import { chromium, webkit, type Browser, type Page } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { launchSilent, silentPage } from './silent-browser.ts';

declare global {
  interface Window {
    splashes: number;
    label?: string;
    paintedDrops: number;
  }
}

const url = pathToFileURL(resolve('dist/index.html')).href;
const errors: string[] = [];
const site = new URL(process.env.SITE_URL || 'https://rose.christianrotzoll.com/').origin + '/';
assert.deepEqual(readFileSync('dist/rose.wasm'), readFileSync('rose.wasm'));

// Serve the actual build at a nested path without contacting a live site.
const modes = ['native', 'missing', 'unsupported'] as const;
async function checkLoader(browser: Browser, mode: (typeof modes)[number]) {
  const page = await silentPage(browser, { reducedMotion: 'reduce' });
  const requests: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((mode) => {
    if (mode === 'missing') Reflect.set(window, 'DecompressionStream', undefined);
    if (mode === 'unsupported')
      Reflect.set(
        window,
        'DecompressionStream',
        class {
          constructor() {
            throw new TypeError('Unsupported compression format');
          }
        },
      );
  }, mode);
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/demo/')
      return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' });
    if (path === '/demo/rose.wasm') {
      requests.push(path);
      return route.fulfill({ path: 'dist/rose.wasm', contentType: 'application/wasm' });
    }
    return route.abort();
  });
  await page.goto('https://rose.test/demo/?seed=FF35');
  await page.waitForFunction(() => typeof grid !== 'undefined' && grid?.[0] >= 7);
  assert.equal(await page.evaluate(() => seed), 0xff35);
  assert.deepEqual(requests, mode === 'native' ? [] : ['/demo/rose.wasm']);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => grid[8] === 1);
  await page.close();
}

for (const [file, height] of [
  ['og.png', 630],
  ['og-x.png', 600],
] as const) {
  const bytes = readFileSync('dist/' + file);
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), height);
  assert.ok(bytes.length < 5_000_000);
}

for (const engine of [chromium, webkit]) {
  const browser = await launchSilent(engine);
  try {
    for (const mode of modes) await checkLoader(browser, mode);
    console.log(engine.name(), 'passed embedded and fallback Wasm loading.');
    const page = await silentPage(browser, {
      viewport: { width: 1200, height: 880 },
      reducedMotion: 'reduce',
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => typeof grid !== 'undefined' && grid?.[0] >= 7);
    assert.equal(await page.evaluate(() => seed), 0xb10d);
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.getByText('Click a petal to pluck it').count(), 0);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), site);
    assert.equal(
      await page.locator('meta[property="og:image"]').getAttribute('content'),
      site + 'og.png',
    );
    assert.equal(
      await page.locator('meta[name="twitter:image"]').getAttribute('content'),
      site + 'og-x.png',
    );
    assert.equal(
      await page.locator('meta[name="twitter:card"]').getAttribute('content'),
      'summary_large_image',
    );
    // Drag from empty space across the bloom. Only its gentle idle sway is allowed.
    const checkOrientation = async () => {
      const offset = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return Math.abs(grid[2] - grid[4]);
      });
      assert.ok(offset < 0.02, 'Input rotated the bloom by ' + offset + ' radians');
    };
    await page.mouse.move(60, 260);
    await page.mouse.down();
    await page.mouse.move(960, 260, { steps: 6 });
    await page.mouse.up();
    await checkOrientation();
    assert.equal(await page.evaluate(() => grid[8] + grid[9]), 0);
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key);
      await checkOrientation();
    }
    await page.mouse.wheel(0, -180);
    await page.waitForFunction(() => s[2] > 1);
    await page.keyboard.press('0');
    await page.waitForFunction(() => s[2] === 1);
    // Fail before enabling sound if the browser did not install the mute guard.
    const muted = await page.evaluate(async () => {
      const probe = new AudioContext();
      const sink = probe.destination;
      await probe.close();
      return sink instanceof GainNode && sink.gain.value === 0;
    });
    assert.ok(muted, 'Expected a silent Web Audio destination');
    await page.click('#sound');
    await page.waitForFunction(() => audio?.state === 'running');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    const locate = (pg: Page, id: number) =>
      pg.evaluate((id) => {
        const points: [x: number, y: number, u: number][] = [];
        for (let i = BASE, k = 0; i < gridEnd; i += S, k++) {
          if (grid[i] > -950 && grid[i + 4] === id)
            points.push([
              s[5] + ((k % W) + 0.5) * s[3],
              s[6] + (Math.floor(k / W) + 0.5) * s[4],
              grid[i + 5],
            ]);
        }
        if (!points.length) throw Error('Missing target ' + id);
        points.sort((a, b) => a[2] - b[2]);
        return points[Math.floor(points.length * 0.68)];
      }, id);
    await page.evaluate(() => {
      window.splashes = 0;
      // oxlint-disable-next-line typescript/unbound-method -- apply forwards the actual source node.
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer === clips.get(0)) window.splashes++;
        return start.apply(this, args);
      };
      const paint = ui.fillText.bind(ui);
      ui.fillText = (label, ...args) => {
        if (/^(THORN|LEAF|PETAL)/.test(label)) window.label = label;
        paint(label, ...args);
      };
    });
    const parts = [
      [28, 'PETAL 31'],
      [33, 'LEAF 06'],
      [36, 'THORN 06'],
    ] as const;
    for (const [id] of parts) {
      const [x, y] = await locate(page, id);
      await page.mouse.move(x, y);
      await page.waitForFunction((id) => s[9] === id, id);
      await page.mouse.click(x, y);
      await page.waitForFunction((id) => grid[32 + 24 * id] >= 0, id);
      assert.equal(await page.evaluate(() => window.splashes), 1);
    }
    await page.mouse.move(10, 300);
    await page.waitForFunction(
      () => grid[8] + grid[9] === 0 && grid[13] === 31 && grid[14] === 6 && grid[15] === 6,
    );
    for (const [id, label] of parts) {
      const [x, y] = await locate(page, id);
      await page.mouse.move(x, y);
      await page.waitForFunction((expected) => window.label === expected, label);
    }
    await page.click('#sound');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
    const [mutedX, mutedY] = await locate(page, 28);
    await page.mouse.move(mutedX, mutedY);
    await page.mouse.down();
    await page.mouse.move(mutedX + 70, mutedY - 35, { steps: 4 });
    await page.mouse.up();
    await checkOrientation();
    await page.waitForFunction(() => grid[32 + 24 * 28] >= 0);
    assert.equal(await page.evaluate(() => window.splashes), 1);
    await page.close();
    const mobile = await silentPage(browser, {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      deviceScaleFactor: 2,
      reducedMotion: 'no-preference',
    });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto(url + '?seed=FF35');
    await mobile.waitForFunction(() => typeof grid !== 'undefined' && grid?.[0] >= 7);
    await mobile.evaluate(() => {
      const paint = ui.drawImage.bind(ui);
      window.paintedDrops = 0;
      ui.drawImage = (...args: [CanvasImageSource, ...number[]]) => {
        if (args[0] === atlas) window.paintedDrops++;
        Reflect.apply(paint, ui, args);
      };
    });
    const [px, py] = await locate(mobile, 28);
    await mobile.touchscreen.tap(px, py);
    await mobile.waitForFunction(() => window.paintedDrops >= drops);
    const [x, y] = await locate(mobile, 36);
    await mobile.touchscreen.tap(x - 4, y + 2);
    await mobile.waitForFunction(() => grid[32 + 24 * 36] >= 0);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      'passed social cards, audio, plucking, regrowth and touch splatter.',
    );
  } finally {
    await browser.close();
  }
}
