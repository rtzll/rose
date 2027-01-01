import type { Browser, BrowserContextOptions, BrowserType } from 'playwright';

export function launchSilent(engine: BrowserType) {
  return engine.launch({ args: engine.name() === 'chromium' ? ['--mute-audio'] : [] });
}

export async function silentPage(browser: Browser, options: BrowserContextOptions) {
  const page = await browser.newPage(options);
  await page.context().addInitScript(() => {
    // Keep real Web Audio scheduling and the player's volume controls. Only
    // the final hardware output is silent; OfflineAudioContext is untouched.
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        const sink = this.createGain();
        sink.gain.value = 0;
        sink.connect(this.destination);
        Object.defineProperty(this, 'destination', { value: sink });
      }
    };
  });
  return page;
}
