import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchSilent, silentPage } from './silent-browser.ts';

declare global {
  interface Window {
    renderFrame: FrameRequestCallback;
  }
}

// Drive the shipped player one refresh at a time. No assets, remote fonts or
// network services are needed once the local browser has been installed.
export async function capture(width: number, height: number, deviceScaleFactor = 1) {
  const browser = await launchSilent(chromium);
  const page = await silentPage(browser, { viewport: { width, height }, deviceScaleFactor });
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.addInitScript(() => {
    window.requestAnimationFrame = (cb) => {
      window.renderFrame = cb;
      return 1;
    };
    let random = 583;
    Math.random = () => (random = (random * 16807) % 2147483647) / 2147483647;
  });
  await page.goto(pathToFileURL(resolve('dist/index.html')).href);
  await page.waitForFunction(() => window.renderFrame !== undefined, null, {
    polling: 25,
    timeout: 5000,
  });
  return { page, browser };
}
