import { capture } from './capture.ts';

for (const [file, height] of [
  ['og.png', 630],
  ['og-x.png', 600],
] as const) {
  const { page, browser } = await capture(1200, height);
  try {
    await page.evaluate(() => {
      document.querySelectorAll('footer,#hud').forEach((e) => e.remove());
      stage.style.background =
        'radial-gradient(ellipse at 74% 40%,#21040a 0%,#090104 40%,#030102 68%)';
      wasm.rose_init(ptr, count, seed, 8.35);
      wasm.rose_step(ptr, count, 0, 0, 0, 0);
      draw();
      const c = 3.96;
      for (const canvas of [plant, halo]) {
        canvas.style.width = W * c + 'px';
        canvas.style.height = H * c * 1.275 + 'px';
        canvas.style.left = 844 - 112.5 * c + 'px';
        canvas.style.top = innerHeight / 2 - 56 * c * 1.275 + 'px';
      }
      plant.style.filter = 'brightness(1.23)';
      halo.style.filter = 'blur(6px) saturate(1.75) brightness(2.4)';
      const text = document.createElement('div');
      text.style.cssText =
        'position:fixed;left:77px;top:50%;transform:translateY(-50%);color:#fff1e9;';
      text.innerHTML = `
        <div style="font:18px Menlo,monospace;letter-spacing:2px;color:#ff5160;display:flex;align-items:center;gap:15px">
        <svg style="width:91px;height:34px;stroke-width:2.2" viewBox="0 0 94 34">
        <path d="M1 18h16l5-4 5 4h9l5 8L47 2l7 30 5-14h7q8-11 15 0h12"/></svg>59 BPM</div>
        <div style="margin:33px 0 0 -7px;font:173px/0.84 'Baskerville','Times New Roman',serif;letter-spacing:-7px">Blood<br><i style="font-size:190px">Rose</i></div>
`;
      document.body.append(text);
    });
    await page.screenshot({ path: 'public/' + file });
  } finally {
    await browser.close();
  }
}
