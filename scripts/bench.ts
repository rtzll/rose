import { chromium, webkit } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { launchSilent, silentPage } from './silent-browser.ts';

declare global {
  interface Window {
    advance: FrameRequestCallback;
    clock: number;
    run(n: number, gesture?: (i: number) => void): number[];
  }
}

const files = process.argv.slice(2);
if (!files.length) files.push('dist/index.html');
const rounds = Number(process.env.ROUNDS || 3);
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await launchSilent(engine);
console.log(engine.name(), browser.version());
type Scores = Record<string, number[]>;
const scores = new Map<string, Scores>();
try {
  for (let cycle = 0; cycle < rounds; cycle++) {
    for (const file of cycle % 2 ? [...files].reverse() : files) {
      const page = await silentPage(browser, { viewport: { width: 1200, height: 880 } });
      const totals: Scores = scores.get(file) ?? {};
      scores.set(file, totals);
      page.on('pageerror', (err) => {
        throw err;
      });
      if (process.env.LIVE) {
        await page.goto(pathToFileURL(resolve(file)).href);
        await page.waitForFunction(() => typeof grid !== 'undefined' && grid?.[0] >= 6.4);
        const intervals = await page.evaluate(async () => {
          const stamps: number[] = [];
          for (let i = 0; i <= 90; i++) {
            stamps.push(await new Promise<number>(requestAnimationFrame));
          }
          return stamps.slice(1).map((t, i) => t - stamps[i]);
        });
        (totals.cadence ??= []).push(...intervals);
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
        const surface = document.querySelector<HTMLCanvasElement>('#halo')?.getContext('2d');
        if (!surface) throw Error('Missing halo canvas');
        window.run = (n, gesture) => {
          const times = [];
          for (let i = 0; i < n; i++) {
            const start = performance.now();
            if (gesture) gesture(i);
            window.advance((window.clock += 1000 / 60));
            // Resolve deferred Canvas work before stopping the timer.
            surface.getImageData(223, 110, 1, 1);
            times.push(performance.now() - start);
          }
          return times;
        };
      });
      const test = (n: number) => page.evaluate((n) => window.run(n), n);
      const shot = async (label: string) => {
        if (!process.env.SHOTS || cycle) return;
        const dir = resolve(process.env.SHOTS, String(files.indexOf(file)));
        mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: resolve(dir, label + '.png') });
      };
      await test(18);
      await shot('bud');
      // Skip quickly to full bloom, then warm up at 60 simulation steps/s.
      await page.evaluate(() => {
        for (let i = 0; i < 64; i++) window.advance((window.clock += 50));
      });
      await test(48);
      await shot('bloom');
      const bloom = await test(90);
      await page.mouse.move(800, 250);
      await test(19); // Include the 180 ms dwell and 100 ms fade in the screenshot.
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
        for (let i = 0; i < 68; i++) window.advance((window.clock += 50));
      });
      await shot('regrowth');
      const samples = { bloom, burst };
      if (process.env.INTERACTIONS) {
        const extra = await page.evaluate(() => {
          // Finish regrowth before sweeping the pointer across the flower.
          for (let i = 0; i < 32; i++) window.advance((window.clock += 50));
          const brush = window.run(72, (i) => {
            const phase = (i * Math.PI) / 24;
            input(2, 600 - 232 * Math.cos(phase), 250 + 45 * Math.sin(phase), window.clock);
          });
          input(5);
          for (let i = 0; i < 16; i++) window.advance((window.clock += 50));
          // Follow the same diagonal as the demo and ease back without plucking.
          input(1, 800, 250, window.clock);
          const held = s[12];
          if (!held || held > 30) throw Error('Missed pull target');
          const pull = window.run(60, (i) => {
            const t = 0.5 - 0.5 * Math.cos(((i + 1) * Math.PI) / 30);
            input(2, 800 + 82 * t, 250 - 36 * t, window.clock);
          });
          if (s[12] !== held || !s[10]) throw Error('Lost petal during pull');
          input(4);
          input(5);
          for (let i = 0; i < 16; i++) window.advance((window.clock += 50));
          // Space picks the closest visible petal to the center when the pointer is away.
          const rapid = window.run(90, (i) => {
            if (i < 56 && i % 8 === 0) input(10);
          });
          if (grid[8] !== 7) throw Error('Expected seven simultaneous bursts');
          return { brush, pull, rapid };
        });
        Object.assign(samples, extra);
      }
      for (const [scene, times] of Object.entries(samples)) (totals[scene] ??= []).push(...times);
      await page.close();
      console.log('Round', cycle + 1, file);
    }
  }
  for (const [index, tests] of scores) {
    for (const [name, times] of Object.entries(tests)) {
      times.sort((a, b) => a - b);
      const pct = (p: number) => times[Math.ceil(times.length * p) - 1].toFixed(2);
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
