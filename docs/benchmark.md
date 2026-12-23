# Rose benchmarks

This compares the [previous release](https://github.com/rtzll/rose/tree/92cba40) with the interactive build that adds brushing, press feedback, recoil, elastic regrowth and delayed hover labels. Both run the same 224 × 180 character grid with 216 droplets per petal.

## Frame time

Mean milliseconds per frame, with the 95th percentile in parentheses. Lower is faster. Each sample count is per build.

| Browser | Scene | Frames | Previous | Current |
| --- | --- | ---: | ---: | ---: |
| Chromium | Full bloom | 180 | 7.14 (7.40) | 7.09 (7.50) |
| Chromium | Single pluck | 120 | 7.67 (8.20) | 7.89 (8.30) |
| Chromium | Brush | 144 | 7.24 (7.70) | 7.17 (7.60) |
| Chromium | Seven plucks | 180 | 11.54 (14.30) | 11.41 (14.10) |
| WebKit | Full bloom | 360 | 7.61 (9.00) | 7.50 (9.00) |
| WebKit | Single pluck | 240 | 8.69 (11.00) | 8.71 (11.00) |
| WebKit | Brush | 288 | 9.16 (10.00) | 9.01 (9.00) |
| WebKit | Seven plucks | 360 | 11.34 (13.00) | 11.53 (14.00) |

The [benchmark](../scripts/bench.mjs) advances a fixed clock, times each frame and reads a pixel from the glow canvas to flush deferred work. Drawing and simulation are included. Display presentation, CSS composition and audio are excluded. The readback itself can affect timings.

- **Full bloom** measures the open rose after warmup.
- **Single pluck** measures the first second after releasing a petal.
- **Brush** sweeps the pointer across the flower for 72 frames.
- **Seven plucks** triggers the Space action every eight frames, then watches the overlapping bursts through frame 90. The test verifies that seven petals are missing.

The table uses two Chromium rounds and four WebKit rounds, alternating build order. Tested on an Apple M1 Pro at 1200 × 880, device scale 1, seed `B10D`, using headless Chromium 161.0.8219.4 and WebKit 27.2. Treat small differences as run-to-run variation.

An initial two-round WebKit pass showed slower brushing (mean 10.47 to 12.19 ms, median 8 ms for both). The longer repeat above did not reproduce that slowdown. Its brushing median was 7 ms for both builds.

## Download size

| Bytes | Previous | Current |
| --- | ---: | ---: |
| Compiled Wasm | 51,447 | 53,950 |
| Complete HTML on disk | 46,184 | 46,465 |
| HTML with Zstandard | 29,309 | 29,624 |
| HTML with gzip | 28,691 | 28,832 |
| HTML with Brotli | 26,700 | 26,874 |

[The size script](../scripts/size.mjs) compresses complete production pages with Node 26.15.1’s default settings. These are local response body sizes, excluding HTTP headers. Cloudflare’s settings may produce slightly different numbers. Social cards and demo files are separate from the player.

The production build uses Zopfli to gzip the Wasm before Base64 encoding. The browser unpacks it once at startup. The standalone HTML works offline with native gzip streams. If gzip decoding is unavailable or fails on the hosted page, Rose also downloads `rose.wasm`. The [browser tests](../scripts/browser.mjs) check both fallback cases and verify that the normal path makes no Wasm request.

## Interaction checks

[Module tests](../test.mjs) check that lifting starts immediately, the label waits 180 ms, reaches half opacity at 230 ms and finishes at 280 ms. Moving to a different part restarts the delay. Pressing or leaving hides the label immediately. Reduced motion skips the fade, flinch and recoil.

The [demo recorder](../scripts/demo.mjs) checks each click against the visible part, verifies that rapid plucks trigger a flinch and waits for the replacement label on petal 31. It uses the same player and clock for the visuals and generated sound.

## Reproduce

Follow the [README](../README.md#test) to install the test dependencies. From a Git checkout with the previous release in its history, run these commands.

```sh
previous=$(mktemp -d)
git archive 92cba40 | tar -x -C "$previous"
(cd "$previous" && node pack.mjs --production)
node pack.mjs --production
old="$previous/dist/index.html"
node scripts/size.mjs "$old" dist/index.html
ROUNDS=2 INTERACTIONS=1 SHOTS="$previous/chromium" node scripts/bench.mjs "$old" dist/index.html
ENGINE=webkit ROUNDS=4 INTERACTIONS=1 SHOTS="$previous/webkit" node scripts/bench.mjs "$old" dist/index.html
```

Set `LIVE=1` instead of `INTERACTIONS` and `SHOTS` to measure animation callback intervals without readback. Omit the HTML paths to time only the current build.

[Earlier benchmarks](https://github.com/rtzll/rose/blob/92cba40/docs/benchmark.md) cover the first public release, startup time, the switch from Canvas glyphs to the Blood framebuffer and the original audio comparison.
