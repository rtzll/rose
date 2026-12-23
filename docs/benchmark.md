# Rose benchmarks

This compares the [previous release](https://github.com/rtzll/rose/tree/bfa26ec) with the build that synchronizes the heartbeat, adds elastic pulls and lets drops land on nearby petals. Both use a 224 × 180 character grid and start each burst with 216 droplets.

## Frame time

Mean milliseconds per frame, with the 95th percentile in parentheses. Lower is faster. Each sample count is per build.

| Browser | Scene | Frames | Previous | Current |
| --- | --- | ---: | ---: | ---: |
| Chromium | Full bloom | 180 | 6.92 (7.20) | 6.87 (7.10) |
| Chromium | Single pluck | 120 | 7.56 (7.90) | 7.65 (8.20) |
| Chromium | Brush | 144 | 6.99 (7.30) | 6.97 (7.20) |
| Chromium | Pull | 120 | 7.21 (7.50) | 7.19 (7.50) |
| Chromium | Seven plucks | 180 | 11.15 (13.70) | 11.15 (13.90) |
| WebKit | Full bloom | 180 | 7.89 (9.00) | 7.77 (10.00) |
| WebKit | Single pluck | 120 | 8.72 (10.00) | 8.95 (11.00) |
| WebKit | Brush | 144 | 9.38 (10.00) | 9.58 (10.00) |
| WebKit | Pull | 120 | 9.09 (10.00) | 9.43 (12.00) |
| WebKit | Seven plucks | 180 | 11.98 (15.00) | 11.51 (13.00) |

The [benchmark](../scripts/bench.mjs) advances a fixed clock, times each frame and reads a pixel from the glow canvas to flush deferred work. Drawing and simulation are included. Display presentation, CSS composition and audio are excluded. The readback itself can affect timings.

- **Full bloom** measures the open rose after warmup.
- **Single pluck** measures the first second after releasing a petal.
- **Brush** sweeps the pointer across the flower for 72 frames.
- **Pull** holds one petal and moves the pointer 82 pixels right and 36 pixels up, then back, over 60 frames. Cancelling the gesture keeps the petal attached.
- **Seven plucks** triggers the Space action every eight frames, then watches the overlapping bursts through frame 90. The test verifies that seven petals are missing.

The table uses two rounds in each browser, alternating build order. Tested on an Apple M1 Pro at 1200 × 880, device scale 1, seed `B10D`, using headless Chromium 161.0.8219.4 and WebKit 27.2. Treat small differences as run-to-run variation.

The pull took about the same time in Chromium. WebKit averaged 0.34 ms more per frame during the pull, with an 8 ms median for both builds. Seven rapid plucks were the most expensive scene in both browsers.

## Heartbeat timing

In a 60 Hz Chromium replay, the two trace peaks landed 17 and 217 ms after the heartbeat command. The corresponding audio sample peaks were at 22 and 224 ms. The bloom reached maximum contraction around 83 ms. Comparing frames with and without the light wave, the first visible cells brightened after 50–67 ms and the number of affected cells peaked after 167–183 ms. This measures the generated samples and frames, excluding physical audio and display latency.

## Download size

| Bytes | Previous | Current |
| --- | ---: | ---: |
| Compiled Wasm | 53,950 | 63,679 |
| Complete HTML on disk | 46,465 | 51,582 |
| HTML with Zstandard | 29,624 | 32,955 |
| HTML with gzip | 28,832 | 32,592 |
| HTML with Brotli | 26,874 | 30,582 |

[The size script](../scripts/size.mjs) compresses complete production pages with Node 26.15.1’s default settings. These are local response body sizes, excluding HTTP headers. Cloudflare’s settings may produce slightly different numbers. Social cards and demo files are separate from the player.

The production build uses Zopfli to gzip the Wasm before Base64 encoding. The browser unpacks it once at startup. The standalone HTML works offline with native gzip streams. If gzip decoding is unavailable or fails on the hosted page, Rose also downloads `rose.wasm`. The [browser tests](../scripts/browser.mjs) check both fallback cases and verify that the normal path makes no Wasm request.

## Interaction checks

[Module tests](../test.mjs) check that lifting starts immediately, the label waits 180 ms, reaches half opacity at 230 ms and finishes at 280 ms. Moving to a different part restarts the delay. Pressing or leaving hides the label immediately. They also check both heartbeat peaks at 59 and 102 BPM, elastic drag, stereo placement, droplet breakup, adhesion, regrowth notes and the separate leaf and thorn sounds. Reduced motion keeps the trace still while the audio clock runs.

The [demo recorder](../scripts/demo.mjs) checks the pull on petal 28 and verifies that the next seven petals burst from stationary clicks. It also checks the fold after rapid plucks, the replacement label on petal 31 and stereo separation in the rendered audio.

## Reproduce

Follow the [README](../README.md#test) to install the test dependencies. From a Git checkout with the previous release in its history, run these commands.

```sh
previous=$(mktemp -d)
git archive bfa26ec | tar -x -C "$previous"
(cd "$previous" && bun install --frozen-lockfile && node pack.mjs --production)
node pack.mjs --production
old="$previous/dist/index.html"
node scripts/size.mjs "$old" dist/index.html
ROUNDS=2 INTERACTIONS=1 SHOTS="$previous/chromium" node scripts/bench.mjs "$old" dist/index.html
ENGINE=webkit ROUNDS=2 INTERACTIONS=1 SHOTS="$previous/webkit" node scripts/bench.mjs "$old" dist/index.html
```

Set `LIVE=1` instead of `INTERACTIONS` and `SHOTS` to measure animation callback intervals without readback. Omit the HTML paths to time only the current build.

[Earlier benchmarks](https://github.com/rtzll/rose/blob/bfa26ec/docs/benchmark.md) cover the first round of interaction feedback, recoil and hover timing.
