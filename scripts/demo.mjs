import { capture } from './capture.mjs';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const fps = 30,
  seconds = 10;
const dir = mkdtempSync(join(tmpdir(), 'rose-film-'));
const ffmpeg = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
mkdirSync('docs', { recursive: true });
const { page, browser } = await capture(864, 1080, 1.25);
try {
  await page.evaluate(
    ({ fps, seconds }) => {
      // Schedule the player's notes, splatter and heartbeat against the film clock.
      const offline = new OfflineAudioContext(1, 48000 * seconds, 48000);
      let time = 0;
      window.AudioContext = class {
        get sampleRate() {
          return offline.sampleRate;
        }
        get currentTime() {
          return time;
        }
        get destination() {
          return offline.destination;
        }
        createBuffer(...args) {
          return offline.createBuffer(...args);
        }
        createBufferSource() {
          return offline.createBufferSource();
        }
        createGain() {
          return offline.createGain();
        }
        createDelay() {
          return offline.createDelay();
        }
        resume() {}
      };
      // Begin in full bloom. Run the normal clock silently before recording.
      previous = -3000;
      for (let i = 1; i <= 80; i++) window.renderFrame(-3000 + i * 50);
      toggle();
      document.querySelector('#sound').style.display = 'none';
      const paint = ui.fillText.bind(ui);
      let settled = 0;
      ui.fillText = (label, x, y) => {
        // Keep the real pulse and part numbers legible on a phone. Suppress
        // passing labels while the pointer is travelling between targets.
        const bpm = label.endsWith('BPM');
        if (!bpm && settled < 3) return;
        ui.font = (bpm ? '18px' : '16px') + ' Menlo,monospace';
        paint(label, x, y);
      };

      // Approach, arrive, press frame, part, and preferred point on its surface.
      // No pointer movement is sent between down and up, even during the burst.
      const marks = [
        [2, 18, 29, 39, 472, 744],
        [37, 51, 59, 33, 637, 681],
        [69, 85, 95, 28, 664, 343],
        [111, 118, 120, 23, 584, 210],
        [124, 129, 131, 26, 451, 103],
        [134, 139, 141, 29, 262, 146],
        [144, 148, 150, 24, 178, 318],
        [153, 157, 159, 27, 249, 475],
        [162, 166, 168, 30, 365, 577],
        [171, 175, 177, 25, 551, 481],
        [181, 194, null, 0, 798, 518],
        [248, 265, null, 28, 664, 343],
      ];
      let x = 227,
        y = 846,
        from,
        to,
        click,
        peak = 0,
        clicks = 0;
      function spot(id, tx, ty) {
        if (!id) return [tx, ty];
        let best,
          distance = Infinity;
        for (let i = BASE, k = 0; i < gridEnd; i += S, k++) {
          if (grid[i] <= -950 || grid[i + 4] !== id) continue;
          const px = s[5] + ((k % W) + 0.5) * s[3];
          const py = s[6] + (Math.floor(k / W) + 0.5) * s[4];
          const d = (tx - px) ** 2 + (ty - py) ** 2;
          if (d < distance) {
            distance = d;
            best = [px, py];
          }
        }
        if (!best) throw Error('Target missing: ' + id + ' at ' + time);
        return best;
      }

      function pointer(type) {
        stage['onpointer' + type]({
          type: 'pointer' + type,
          x,
          y,
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          timeStamp: 1000 + time * 1000,
        });
      }
      window.frame = (i) => {
        time = i / fps;
        for (const [start, arrive, press, id, tx, ty] of marks) {
          if (i === start) {
            from = [x, y];
            to = spot(id, tx, ty);
          }
          if (i >= start && i <= arrive) {
            if (i === arrive) to = spot(id, tx, ty);
            const u = (i - start) / (arrive - start);
            const t = u * u * (3 - 2 * u);
            const arc = Math.sin(Math.PI * t) * (arrive - start);
            x = from[0] + (to[0] - from[0]) * t + arc * 0.55;
            y = from[1] + (to[1] - from[1]) * t - arc * 1.3;
            settled = 0;
            pointer('move');
          }
          if (press === null) continue;
          if (i === press) {
            pointer('down');
            if (s[12] !== id) throw Error('Missed ' + id + ' at frame ' + i);
            click = { x, y, frame: i };
          }
          if (i === press + (id === 28 || id > 30 ? 3 : 2)) {
            if (x !== click.x || y !== click.y) throw Error('Unexpected drag');
            pointer('up');
            if (grid[32 + 24 * id] !== 0) throw Error('Missed release');
            clicks++;
            settled = 0;
          }
        }
        if (i === 290) input(5);
        window.renderFrame(1000 + ((i + 1) * 1000) / fps);
        settled++;
        peak = Math.max(peak, s[34]);
        if (i === 278 && (s[9] !== 28 || s[37] !== 31)) throw Error('Missing petal 31');
        // A brief recording-only ring marks the stationary click.
        if (click && i - click.frame < 9) {
          const t = (i - click.frame) / 9;
          ui.save();
          ui.beginPath();
          ui.arc(click.x, click.y, 8 + 22 * (1 - (1 - t) ** 2), 0, Math.PI * 2);
          ui.strokeStyle = '#fff0df';
          ui.globalAlpha = (1 - t) ** 1.5;
          ui.lineWidth = 2;
          ui.stroke();
          ui.restore();
        }
      };
      window.renderAudio = async () => {
        if (clicks !== 10 || peak < 100 || grid[13] !== 38 || grid[14] !== 6 || grid[15] !== 6)
          throw Error('Incomplete sequence');
        const samples = (await offline.startRendering()).getChannelData(0);
        const data = new Uint8Array(samples.buffer);
        let result = '';
        for (let k = 0; k < data.length; k += 16384)
          result += String.fromCharCode(...data.subarray(k, k + 16384));
        return btoa(result);
      };
    },
    { fps, seconds },
  );
  for (let i = 0; i < fps * seconds; i++) {
    await page.evaluate((i) => window.frame(i), i);
    await page.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png') });
    if (i % 90 === 0) console.log('Captured frame', i);
  }
  writeFileSync(
    join(dir, 'sound.raw'),
    Buffer.from(await page.evaluate(() => window.renderAudio()), 'base64'),
  );
  ffmpeg(
    '-framerate',
    String(fps),
    '-i',
    join(dir, '%04d.png'),
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '1',
    '-i',
    join(dir, 'sound.raw'),
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '15',
    '-pix_fmt',
    'yuv420p',
    '-af',
    'volume=2,afade=t=out:st=9.55:d=0.45',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    'docs/demo.mp4',
  );
  ffmpeg(
    '-i',
    'docs/demo.mp4',
    '-filter_complex',
    'fps=12,scale=560:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff:max_colors=192[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-loop',
    '0',
    'docs/demo.gif',
  );
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
