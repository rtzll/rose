import { chromium, webkit } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) files.push('dist/index.html');
const rounds = Number(process.env.ROUNDS || 3);
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
console.log(engine.name(), browser.version());
const scores = new Map();
try {
  for (let cycle = 0; cycle < rounds; cycle++) {
    for (const file of cycle % 2 ? [...files].reverse() : files) {
      const page = await browser.newPage({ viewport: { width: 1200, height: 880 } });
      page.on('pageerror', (err) => {
        throw err;
      });
      if (process.env.LIVE) {
        await page.goto(pathToFileURL(resolve(file)).href);
        await page.waitForFunction(() => typeof grid !== 'undefined' && grid?.[0] >= 6.4);
        const intervals = await page.evaluate(async () => {
          const stamps = [];
          for (let i = 0; i <= 90; i++) {
            stamps.push(await new Promise(requestAnimationFrame));
          }
          return stamps.slice(1).map((t, i) => t - stamps[i]);
        });
        if (!scores.has(file)) scores.set(file, { cadence: [] });
        scores.get(file).cadence.push(...intervals);
        await page.close();
        console.log('Round', cycle + 1, file);
        continue;
      }
      await page.addInitScript(() => {
        window.requestAnimationFrame = (cb) => {
          window.advance = cb;
          return 1;
        };
        let seed = 583;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      });
      await page.goto(pathToFileURL(resolve(file)).href);
      await page.waitForFunction(() => window.advance !== undefined, null, { polling: 20 });
      await page.evaluate(() => {
        window.clock = performance.now() + 100;
        const surface = document.querySelector('#halo').getContext('2d');
        window.run = (n) => {
          const times = [];
          for (let i = 0; i < n; i++) {
            const start = performance.now();
            advance((clock += 1000 / 60));
            // Resolve deferred Canvas work before stopping the timer.
            surface.getImageData(223, 110, 1, 1);
            times.push(performance.now() - start);
          }
          return times;
        };
      });
      const test = (n) => page.evaluate((n) => run(n), n);
      const shot = async (label) => {
        if (!process.env.SHOTS || cycle) return;
        const dir = resolve(process.env.SHOTS, String(files.indexOf(file)));
        mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: resolve(dir, label + '.png') });
      };
      await test(18);
      await shot('bud');
      // Skip quickly to full bloom, then warm up at 60 simulation steps/s.
      await page.evaluate(() => {
        for (let i = 0; i < 64; i++) advance((clock += 50));
      });
      await test(48);
      await shot('bloom');
      const bloom = await test(90);
      await page.mouse.move(800, 250);
      await test(12);
      await shot('hover');
      await page.mouse.down();
      await page.mouse.move(828, 234, { steps: 3 });
      await test(6);
      await page.waitForTimeout(110);
      await page.mouse.up();
      await page.mouse.move(950, 410);
      const burst = await test(12);
      await shot('spray');
      burst.push(...(await test(48)));
      if (!(await page.evaluate(() => grid[8] === 1))) throw Error('Missed petal');
      await page.evaluate(() => {
        for (let i = 0; i < 68; i++) advance((clock += 50));
      });
      await shot('regrowth');
      const name = file;
      if (!scores.has(name)) scores.set(name, { bloom: [], burst: [] });
      scores.get(name).bloom.push(...bloom);
      scores.get(name).burst.push(...burst);
      await page.close();
      console.log('Round', cycle + 1, file);
    }
  }
  for (const [index, tests] of scores) {
    for (const [name, times] of Object.entries(tests)) {
      times.sort((a, b) => a - b);
      const pct = (p) => times[Math.ceil(times.length * p) - 1].toFixed(2);
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      console.log(
        index,
        name,
        times.length,
        'frames, ms mean',
        mean.toFixed(2),
        'p50',
        pct(0.5),
        'p95',
        pct(0.95),
      );
    }
  }
} finally {
  await browser.close();
}
